import * as THREE from 'three';
import { SNAKE_SPECIES, SPECIES_BY_ID } from '../snakes/species.js';
import { PrehistoricSnake3D } from '../snakes/snakeModel.js';
import { PrehistoricWorld, WORLD_RADIUS, WATER_LEVEL } from '../world/prehistoricWorld.js';
import { PreyManager } from '../prey/preyManager.js';
import { InputManager } from '../controls/inputManager.js';
import { soundEngine } from '../audio/soundEngine.js';

export class PrehistoricSnakesGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.clock = new THREE.Clock();
    this.worldTime = 0;

    // Game state
    this.state = 'menu'; // 'menu' | 'playing' | 'ended'
    this.selectedSpeciesId = 'titanoboa';
    this.playMode = 'explorer'; // 'explorer' | 'apex'
    this.autoStrikeEnabled = true;
    this.cameraMode = 0; // 0 = action follow, 1 = ambush close, 2 = high tactical

    this.score = 0;
    this.preyCaught = 0;
    this.preyGoal = 8;
    this.ambushStreak = 0;
    this.stamina = 100;
    this.stillTimer = 0;
    this.lungeTimer = 0;
    this.lungeCooldown = 0;
    this.lungeDir = new THREE.Vector3();
    this.cameraShake = 0;
    this.camoChimePlayed = false;
    this.heartbeatTimer = 0;
    this.roundTime = 0;

    // Particles
    this.particles = [];

    this.initThree();
    this.world = new PrehistoricWorld(this.scene);
    this.preyManager = new PreyManager(this.scene, this.world);
    this.input = new InputManager(this.canvas, {
      onCamoToggle: (active) => this.handleCamoToggle(active),
      onCameraCycle: () => this.cycleCameraMode(),
      onCanvasTap: (cx, cy) => this.handleCanvasTap(cx, cy)
    });

    this.raycaster = new THREE.Raycaster();
    this.spawnPlayerSnake(this.selectedSpeciesId);

    this.initMenuUI();
    this.initHudUI();
    this.animate();
  }

  initThree() {
    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(
      54,
      window.innerWidth / window.innerHeight,
      0.2,
      260
    );
    this.camera.position.set(0, 7.5, 14);

    // Subtle fill light attached to camera so snake scales always pop crisply
    const camFill = new THREE.DirectionalLight(0xfff7e6, 0.55);
    camFill.position.set(2, 4, 5);
    this.camera.add(camFill);
    this.scene.add(this.camera);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  spawnPlayerSnake(speciesId) {
    if (this.snake) {
      this.scene.remove(this.snake.group);
      this.snake.dispose();
    }
    const species = SPECIES_BY_ID[speciesId] || SNAKE_SPECIES[0];
    this.snake = new PrehistoricSnake3D(
      species,
      (x, z) => this.world.getTerrainHeight(x, z)
    );
    const startY = this.world.getTerrainHeight(0, 0) + 0.35;
    this.snake.initTrail(new THREE.Vector3(0, startY, 0), 0.3);
    this.scene.add(this.snake.group);
  }

  initMenuUI() {
    const grid = document.getElementById('species-grid');
    const previewBar = document.getElementById('selected-preview-bar');

    const renderPreviewBar = (sp) => {
      if (!previewBar) return;
      previewBar.innerHTML = `<b>${sp.name}</b> (<i>${sp.scientificName}</i>) • ${sp.era} • ${sp.location} • <b>Max Size:</b> ~${sp.realLengthMeters}m — ${sp.shortDesc}`;
    };

    if (grid) {
      grid.innerHTML = '';
      SNAKE_SPECIES.forEach((sp) => {
        const card = document.createElement('button');
        card.className = `species-card ${sp.id === this.selectedSpeciesId ? 'selected' : ''}`;
        card.dataset.id = sp.id;
        card.innerHTML = `
          <div class="species-swatch" style="background:${sp.swatchGradient}"></div>
          <h3>${sp.name}</h3>
          <span class="species-sci">${sp.scientificName}</span>
          <div class="species-meta">${sp.era}<br>📏 ~${sp.realLengthMeters}m • ${sp.location}</div>
          <div class="species-trait">${sp.traitTitle}</div>
        `;
        card.addEventListener('click', () => {
          soundEngine.playClick();
          this.selectedSpeciesId = sp.id;
          grid.querySelectorAll('.species-card').forEach((c) => c.classList.remove('selected'));
          card.classList.add('selected');
          renderPreviewBar(sp);
          this.spawnPlayerSnake(sp.id);
        });
        grid.appendChild(card);
      });
      renderPreviewBar(SPECIES_BY_ID[this.selectedSpeciesId]);
    }

    // Playstyle chips
    document.querySelectorAll('.style-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        soundEngine.playClick();
        document.querySelectorAll('.style-chip').forEach((c) => c.classList.remove('selected'));
        chip.classList.add('selected');
        this.playMode = chip.dataset.mode;
        this.autoStrikeEnabled = this.playMode === 'explorer';
        this.syncModeButtons();
      });
    });

    // Field Guide modal
    const guideList = document.getElementById('guide-list');
    if (guideList) {
      guideList.innerHTML = SNAKE_SPECIES.map(
        (sp) => `
        <div class="guide-item">
          <h3>${sp.name} <small style="font-style:italic;color:#9de0a7">(${sp.scientificName})</small></h3>
          <div style="font-size:12px;color:#ffd166;font-weight:700">${sp.era} • ${sp.location} • Length: ~${sp.realLengthMeters} m • ${sp.traitTitle}</div>
          <p>${sp.fieldNotes}</p>
        </div>
      `
      ).join('');
    }

    const openGuide = () => {
      soundEngine.playClick();
      document.getElementById('guide-overlay')?.classList.remove('hidden');
    };
    document.getElementById('btn-field-guide')?.addEventListener('click', openGuide);
    document.getElementById('btn-guide-hud')?.addEventListener('click', openGuide);
    document.getElementById('btn-close-guide')?.addEventListener('click', () => {
      soundEngine.playClick();
      document.getElementById('guide-overlay')?.classList.add('hidden');
    });

    document.getElementById('btn-start-hunt')?.addEventListener('click', () => {
      soundEngine.unlock();
      soundEngine.playClick();
      this.startRound();
    });

    document.getElementById('btn-play-again')?.addEventListener('click', () => {
      soundEngine.playClick();
      this.startRound();
    });

    document.getElementById('btn-choose-snake')?.addEventListener('click', () => {
      soundEngine.playClick();
      this.returnToMenu();
    });
  }

  initHudUI() {
    document.getElementById('btn-mode-switch')?.addEventListener('click', () => {
      soundEngine.playClick();
      this.playMode = this.playMode === 'explorer' ? 'apex' : 'explorer';
      this.autoStrikeEnabled = this.playMode === 'explorer';
      this.preyGoal = this.playMode === 'explorer' ? 8 : 10;
      this.syncModeButtons();
      this.preyManager.spawnRoundPrey(this.playMode === 'explorer' ? 10 : 12, this.playMode === 'apex');
      this.showToast(
        this.playMode === 'explorer'
          ? '🌿 Explorer Mode (Auto-Camo & Relaxed)'
          : '🔥 Apex Predator Mode (Stealth & Megalania Rival!)',
        true
      );
    });

    document.getElementById('btn-autostrike')?.addEventListener('click', () => {
      soundEngine.playClick();
      this.autoStrikeEnabled = !this.autoStrikeEnabled;
      this.syncModeButtons();
      this.showToast(
        this.autoStrikeEnabled
          ? '⚡ Auto-Strike ON: Camouflage near prey to snap automatically!'
          : '🎯 Auto-Strike OFF: Tap STRIKE or Spacebar to lunge!'
      );
    });

    document.getElementById('btn-camera')?.addEventListener('click', () => {
      soundEngine.playClick();
      this.cycleCameraMode();
    });

    document.getElementById('btn-sound')?.addEventListener('click', (e) => {
      const muted = soundEngine.toggleMute();
      e.currentTarget.textContent = muted ? '🔇' : '🔊';
    });

    document.getElementById('btn-fullscreen')?.addEventListener('click', () => {
      soundEngine.playClick();
      const docEl = document.documentElement;
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        if (docEl.requestFullscreen) {
          docEl.requestFullscreen().catch(() => {});
        } else if (docEl.webkitRequestFullscreen) {
          docEl.webkitRequestFullscreen();
        } else {
          this.showToast('📱 Tip: On iPad Safari, tap Share → Add to Home Screen for full screen!');
        }
      } else {
        if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      }
    });

    document.getElementById('btn-menu')?.addEventListener('click', () => {
      soundEngine.playClick();
      this.returnToMenu();
    });
  }

  syncModeButtons() {
    const modeBtn = document.getElementById('btn-mode-switch');
    if (modeBtn) {
      modeBtn.textContent = this.playMode === 'explorer' ? '🌿 Explorer Mode' : '🔥 Apex Mode';
      modeBtn.classList.toggle('apex', this.playMode === 'apex');
    }
    const autoBtn = document.getElementById('btn-autostrike');
    if (autoBtn) {
      autoBtn.textContent = `⚡ Auto-Strike: ${this.autoStrikeEnabled ? 'ON' : 'OFF'}`;
      autoBtn.classList.toggle('off', !this.autoStrikeEnabled);
    }
  }

  cycleCameraMode() {
    this.cameraMode = (this.cameraMode + 1) % 3;
    const names = ['🎥 Action Follow', '🔍 Ambush Close-Up', '🦅 Overhead Basin'];
    this.showToast(names[this.cameraMode]);
  }

  handleCamoToggle(active) {
    const btn = document.getElementById('btn-camo');
    const lbl = document.getElementById('camo-btn-label');
    if (btn) btn.classList.toggle('active', active);
    if (lbl) lbl.textContent = active ? 'HIDDEN' : 'HIDE';
    if (active) {
      this.showToast('🌿 Blending into prehistoric terrain...');
    }
  }

  handleCanvasTap(clientX, clientY) {
    if (this.state !== 'playing') return;
    // Raycast against prey for direct iPad tap-to-strike!
    const ndc = new THREE.Vector2(
      (clientX / window.innerWidth) * 2 - 1,
      -(clientY / window.innerHeight) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const meshes = this.preyManager.preys
      .filter((p) => p.state !== 'caught')
      .map((p) => p.mesh);
    const hits = this.raycaster.intersectObjects(meshes, true);
    if (hits.length > 0) {
      this.input.strikeQueued = true;
    }
  }

  startRound() {
    this.state = 'playing';
    this.score = 0;
    this.preyCaught = 0;
    this.preyGoal = this.playMode === 'explorer' ? 8 : 10;
    this.ambushStreak = 0;
    this.stamina = 100;
    this.stillTimer = 0;
    this.lungeTimer = 0;
    this.lungeCooldown = 0;
    this.roundTime = 0;
    this.input.camoToggled = false;
    this.handleCamoToggle(false);

    this.spawnPlayerSnake(this.selectedSpeciesId);
    this.preyManager.spawnRoundPrey(
      this.playMode === 'explorer' ? 10 : 12,
      this.playMode === 'apex'
    );

    const sp = SPECIES_BY_ID[this.selectedSpeciesId];
    document.getElementById('hud-snake-name').textContent = sp.name;
    document.getElementById('hud-snake-era').textContent = `${sp.era} • ${sp.location}`;

    document.getElementById('menu-overlay').classList.add('hidden');
    document.getElementById('end-overlay').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');

    this.syncModeButtons();
    this.showToast(`🐍 ${sp.name} enters the basin! Hold still or tap HIDE to camouflage.`, true);
  }

  returnToMenu() {
    this.state = 'menu';
    this.preyManager.clear();
    this.spawnPlayerSnake(this.selectedSpeciesId);
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('end-overlay').classList.add('hidden');
    document.getElementById('menu-overlay').classList.remove('hidden');
  }

  endRound() {
    this.state = 'ended';
    soundEngine.playVictory();
    document.getElementById('hud').classList.add('hidden');
    const endOverlay = document.getElementById('end-overlay');
    endOverlay.classList.remove('hidden');

    const sp = SPECIES_BY_ID[this.selectedSpeciesId];
    const mins = Math.floor(this.roundTime / 60);
    const secs = Math.floor(this.roundTime % 60).toString().padStart(2, '0');
    const finalMeters = (sp.realLengthMeters * this.snake.lengthScale).toFixed(1);

    document.getElementById('end-title').textContent = `${sp.name} Rules the Basin!`;
    document.getElementById('end-desc').textContent = `You mastered prehistoric camouflage & ambush strikes in ${mins}:${secs}.`;
    document.getElementById('end-stats').innerHTML = `
      <div class="end-stat"><b>${this.score}</b><small>Ambush Score</small></div>
      <div class="end-stat"><b>${this.preyCaught} / ${this.preyGoal}</b><small>Prey Caught</small></div>
      <div class="end-stat"><b>${finalMeters}m</b><small>Final Size</small></div>
    `;
  }

  showToast(msg, gold = false) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const div = document.createElement('div');
    div.className = `toast ${gold ? 'gold' : ''}`;
    div.textContent = msg;
    container.appendChild(div);
    setTimeout(() => div.remove(), 1950);
  }

  spawnParticles(pos, colorHex, count = 14) {
    const geo = new THREE.SphereGeometry(0.11, 6, 6);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat.clone());
      m.position.copy(pos);
      m.position.y += 0.25;
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 7.5,
          2.2 + Math.random() * 4.5,
          (Math.random() - 0.5) * 7.5
        ),
        life: 0.55 + Math.random() * 0.35
      });
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        pt.mesh.geometry.dispose();
        pt.mesh.material.dispose();
        this.particles.splice(i, 1);
      } else {
        pt.vel.y -= 11 * dt;
        pt.mesh.position.addScaledVector(pt.vel, dt);
        pt.mesh.material.opacity = Math.max(0, pt.life * 1.4);
      }
    }
  }

  attemptStrike(closestPrey, closestDist, isAuto = false) {
    if (this.lungeCooldown > 0 || this.snake.constrictTimer > 0) return;
    if (!isAuto && this.stamina < 12) {
      this.showToast('⚡ Recovering Strike Energy...');
      return;
    }

    const sp = this.snake.species;
    const strikeReach = sp.strikeRange + (this.snake.lengthScale - 1) * 1.6;
    this.lungeCooldown = 0.65;
    this.lungeTimer = 0.26;
    this.stamina = Math.max(0, this.stamina - (isAuto ? 10 : 24));

    // Aim toward closest prey if within generous magnetism reach
    if (closestPrey && closestDist <= strikeReach + 1.4) {
      const dx = closestPrey.pos.x - this.snake.headPos.x;
      const dz = closestPrey.pos.z - this.snake.headPos.z;
      this.snake.yaw = Math.atan2(dx, dz);
      this.lungeDir.set(dx, 0, dz).normalize();
    } else {
      this.lungeDir.set(Math.sin(this.snake.yaw), 0, Math.cos(this.snake.yaw));
    }

    this.snake.triggerStrike();

    // Check catch!
    if (closestPrey && closestDist <= strikeReach) {
      soundEngine.playStrike(true);
      this.cameraShake = 0.45;
      const wasCamouflaged = this.snake.camoFactor >= 0.55;
      const mult = wasCamouflaged ? (this.ambushStreak >= 2 ? 3 : 2) : 1;

      if (wasCamouflaged) {
        this.ambushStreak++;
      } else {
        this.ambushStreak = 0;
      }

      const earned = closestPrey.cfg.points * mult;
      this.score += earned;
      this.preyCaught++;
      this.stamina = Math.min(100, this.stamina + 35);

      // Snap head to prey & initiate 3D constriction wrap!
      this.snake.headPos.x = closestPrey.pos.x;
      this.snake.headPos.z = closestPrey.pos.z;
      this.snake.constrictTarget = closestPrey.pos.clone();
      this.snake.constrictTimer = 0.92;
      this.snake.addBolus(closestPrey.cfg.growth * 1.1);
      this.snake.grow(closestPrey.cfg.growth);

      const inWater = this.world.getTerrainHeight(closestPrey.pos.x, closestPrey.pos.z) < WATER_LEVEL + 0.1;
      this.spawnParticles(closestPrey.pos, inWater ? 0x9ae8dc : 0xd4b475, 18);

      this.preyManager.removePrey(closestPrey);
      this.showToast(
        wasCamouflaged
          ? `💥 ${mult}x CAMOUFLAGE AMBUSH! Caught ${closestPrey.cfg.shortName} (+${earned})`
          : `⚡ Caught ${closestPrey.cfg.shortName}! (+${earned})`,
        wasCamouflaged
      );

      // Respawn a replacement prey if hunt continues
      if (this.preyCaught < this.preyGoal) {
        setTimeout(() => {
          if (this.state === 'playing') {
            this.preyManager.spawnOne(closestPrey.typeKey);
          }
        }, 1600);
      } else {
        setTimeout(() => {
          if (this.state === 'playing') this.endRound();
        }, 1150);
      }
    } else {
      soundEngine.playStrike(false);
    }

    // Break camouflage after striking
    this.input.camoToggled = false;
    this.handleCamoToggle(false);
    this.stillTimer = 0;
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(0.05, this.clock.getDelta());
    this.worldTime += dt;

    this.world.update(this.worldTime);
    this.updateParticles(dt);

    if (this.state === 'menu') {
      this.updateMenuShowcase(dt);
    } else if (this.state === 'playing') {
      this.updateGameplay(dt);
    }

    this.renderer.render(this.scene, this.camera);
  }

  updateMenuShowcase(dt) {
    // Scenic slow figure-8 slither for the selected snake on the title screen!
    const angle = this.worldTime * 0.42;
    const x = Math.sin(angle) * 6.5;
    const z = Math.sin(angle * 2) * 3.2;
    const dx = Math.cos(angle) * 6.5 * 0.42;
    const dz = Math.cos(angle * 2) * 3.2 * 0.84;

    this.snake.headPos.set(x, this.world.getTerrainHeight(x, z) + 0.35, z);
    this.snake.yaw = Math.atan2(dx, dz);
    this.snake.speed = 3.2;
    const terrain = this.world.getTerrainInfo(x, z);
    this.snake.update(dt, this.worldTime, terrain.color, 0, true);

    const camX = x + Math.sin(this.worldTime * 0.25) * 6.5;
    const camZ = z + Math.cos(this.worldTime * 0.25) * 6.5;
    this.camera.position.lerp(new THREE.Vector3(camX, this.snake.headPos.y + 3.1, camZ), 0.08);
    this.camera.lookAt(x, this.snake.headPos.y + 0.3, z);
  }

  updateGameplay(dt) {
    this.roundTime += dt;
    const sp = this.snake.species;

    if (this.lungeCooldown > 0) this.lungeCooldown -= dt;
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 1.8);

    // Handle constriction coil phase
    if (this.snake.constrictTimer > 0) {
      this.snake.constrictTimer -= dt;
      if (this.snake.constrictTimer <= 0) {
        this.snake.constrictTarget = null;
      }
    }

    // Steering & Movement
    const { steer, throttle, sprint } = this.input.getSteeringInput();
    const terrain = this.world.getTerrainInfo(this.snake.headPos.x, this.snake.headPos.z);

    if (this.input.consumeScent()) {
      this.snake.triggerTongue();
      soundEngine.playTongueFlick();
    }

    let moveSpeed = 0;
    const isConstricting = this.snake.constrictTimer > 0;

    if (!isConstricting) {
      // Turn snake
      this.snake.yaw -= steer * sp.turnSpeed * dt;

      if (this.lungeTimer > 0) {
        this.lungeTimer -= dt;
        moveSpeed = sp.speed * 2.55;
        this.snake.headPos.x += this.lungeDir.x * moveSpeed * dt;
        this.snake.headPos.z += this.lungeDir.z * moveSpeed * dt;
      } else {
        const wantForward = throttle > 0.08 ? throttle : throttle < -0.08 ? throttle * 0.45 : 0;
        const speedMult =
          (terrain.inWater ? sp.swimBonus : 1.0) *
          (sprint && this.stamina > 8 ? 1.38 : 1.0) *
          (this.input.camoToggled ? 0.38 : 1.0); // Slow ambush stalk when HIDE is active

        moveSpeed = wantForward * sp.speed * speedMult;
        if (sprint && Math.abs(moveSpeed) > 1 && this.stamina > 0) {
          this.stamina = Math.max(0, this.stamina - 16 * dt);
        } else {
          this.stamina = Math.min(100, this.stamina + 14 * dt);
        }

        this.snake.headPos.x += Math.sin(this.snake.yaw) * moveSpeed * dt;
        this.snake.headPos.z += Math.cos(this.snake.yaw) * moveSpeed * dt;
      }
    }

    // Clamp to basin boundary
    const distCenter = Math.hypot(this.snake.headPos.x, this.snake.headPos.z);
    if (distCenter > WORLD_RADIUS - 2) {
      const scale = (WORLD_RADIUS - 2) / distCenter;
      this.snake.headPos.x *= scale;
      this.snake.headPos.z *= scale;
    }

    const isMoving = Math.abs(moveSpeed) > 0.6;
    if (isMoving && Math.abs(moveSpeed) > sp.speed * 0.65) {
      this.stillTimer = 0;
      if (this.playMode === 'apex' && this.input.camoToggled) {
        // Moving fast cancels active HIDE in Apex Mode
        this.input.camoToggled = false;
        this.handleCamoToggle(false);
      }
    } else {
      this.stillTimer += dt;
    }

    // Calculate target camouflage level (0..1)
    let targetCamo = 0;
    if (this.input.camoToggled) {
      targetCamo = isMoving ? 0.68 : 1.0;
    } else if (!isMoving && (this.stillTimer > 0.42 || terrain.coverBonus > 0.35)) {
      // Natural ambush stillness triggers camouflage automatically!
      targetCamo = this.playMode === 'explorer' ? 1.0 : Math.min(1.0, 0.62 + terrain.coverBonus * 0.45);
    } else if (terrain.coverBonus > 0.4 && Math.abs(moveSpeed) < sp.speed * 0.45) {
      targetCamo = terrain.coverBonus;
    }

    if (this.lungeTimer > 0 || isConstricting) {
      targetCamo = 0;
    }

    this.snake.speed = Math.abs(moveSpeed);
    this.snake.update(dt, this.worldTime, terrain.color, targetCamo, isMoving);

    // Sound chime once camouflaged
    if (this.snake.camoFactor > 0.78 && !this.camoChimePlayed) {
      this.camoChimePlayed = true;
      soundEngine.playCamoReady();
    } else if (this.snake.camoFactor < 0.35) {
      this.camoChimePlayed = false;
    }

    // Update Prey AI
    const { closestPrey, closestDist, rivalHit } = this.preyManager.update(
      dt,
      this.worldTime,
      this.snake.headPos,
      this.snake.camoFactor,
      sp.strikeRange,
      this.playMode === 'apex'
    );

    if (rivalHit) {
      this.cameraShake = 0.65;
      soundEngine.playHiss(0.5, 0.25);
      this.ambushStreak = 0;
      this.score = Math.max(0, this.score - 60);
      this.showToast('🦎 Megalania spotted you! Camouflage when it approaches! (-60)');
    }

    const inStrikeRange = Boolean(closestPrey && closestDist <= sp.strikeRange + 0.8);

    // Heartbeat tension when camouflaged & prey approaches!
    if (this.snake.camoFactor > 0.55 && closestPrey && closestDist < sp.strikeRange + 4) {
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        soundEngine.playHeartbeat();
        this.heartbeatTimer = Math.max(0.32, closestDist * 0.085);
      }
    }

    // Auto-Strike when camouflaged and prey walks right into close ambush bite range!
    if (
      this.autoStrikeEnabled &&
      this.snake.camoFactor >= 0.55 &&
      closestPrey &&
      closestPrey.state !== 'fleeing' &&
      closestDist <= sp.strikeRange * 0.76
    ) {
      this.attemptStrike(closestPrey, closestDist, true);
    }

    if (this.input.consumeStrike()) {
      this.attemptStrike(closestPrey, closestDist, false);
    }

    // Camera Follow + Ambush Zoom + Camera Shake
    this.updateCamera(closestPrey, closestDist);

    // Update HUD & Minimap
    this.updateHUD(closestPrey, closestDist, inStrikeRange, terrain);
  }

  updateCamera(closestPrey, closestDist) {
    const head = this.snake.headPos;
    const sp = this.snake.species;
    const isAmbushZoom = this.snake.camoFactor > 0.6 && closestPrey && closestDist < sp.strikeRange + 3.5;

    let backDist = 11.5 * Math.min(1.25, this.snake.lengthScale);
    let heightOffset = 6.2;

    if (this.cameraMode === 1 || isAmbushZoom) {
      backDist = 8.4;
      heightOffset = 4.2;
    } else if (this.cameraMode === 2) {
      backDist = 16.5;
      heightOffset = 14.5;
    }

    const desiredPos = new THREE.Vector3(
      head.x - Math.sin(this.snake.yaw) * backDist,
      head.y + heightOffset,
      head.z - Math.cos(this.snake.yaw) * backDist
    );

    if (this.cameraShake > 0) {
      desiredPos.x += (Math.random() - 0.5) * this.cameraShake * 0.9;
      desiredPos.y += (Math.random() - 0.5) * this.cameraShake * 0.6;
    }

    this.camera.position.lerp(desiredPos, 0.085);
    const lookTarget = new THREE.Vector3(
      head.x + Math.sin(this.snake.yaw) * 3.2,
      head.y + 0.55,
      head.z + Math.cos(this.snake.yaw) * 3.2
    );
    this.camera.lookAt(lookTarget);
  }

  updateHUD(closestPrey, closestDist, inStrikeRange, terrain) {
    const sp = this.snake.species;
    const camoPct = Math.round(this.snake.camoFactor * 100);

    document.getElementById('stat-prey').textContent = `🦴 Prey: ${this.preyCaught} / ${this.preyGoal}`;
    document.getElementById('stat-length').textContent = `📏 ${(sp.realLengthMeters * this.snake.lengthScale).toFixed(1)}m`;
    document.getElementById('stat-score').textContent = `⭐ ${this.score}`;

    document.getElementById('camo-bar').style.width = `${camoPct}%`;
    document.getElementById('camo-pct').textContent = `${camoPct}%`;
    document.getElementById('stamina-bar').style.width = `${Math.round(this.stamina)}%`;
    document.getElementById('stamina-pct').textContent = `${Math.round(this.stamina)}%`;

    const ambushHud = document.getElementById('ambush-hud');
    const camoDot = document.getElementById('camo-dot');
    const camoStatus = document.getElementById('camo-status-text');
    const strikeBtn = document.getElementById('btn-strike');
    const strikeSub = document.getElementById('strike-sub');

    const isHidden = camoPct >= 65;
    ambushHud?.classList.toggle('camouflaged', isHidden && !inStrikeRange);
    ambushHud?.classList.toggle('ambush-ready', inStrikeRange);
    camoDot?.classList.toggle('hidden-state', isHidden);

    if (camoStatus) {
      if (inStrikeRange && isHidden) {
        camoStatus.textContent = '⚡ PREY IN AMBUSH RANGE — STRIKE NOW!';
      } else if (isHidden) {
        camoStatus.textContent = terrain.coverBonus > 0.3 ? '🌿 Deep Cover Camouflage Active!' : '🦎 Camouflaged — Waiting for prey...';
      } else {
        camoStatus.textContent = 'Visible — Hold still or tap HIDE to camouflage';
      }
    }

    if (strikeBtn) {
      strikeBtn.classList.toggle('in-range', inStrikeRange);
    }
    if (strikeSub) {
      strikeSub.textContent = inStrikeRange
        ? `${closestPrey.cfg.shortName} (${closestDist.toFixed(1)}m)!`
        : 'Ambush Lunge';
    }

    // Scent Radar Arrow
    const scentText = document.getElementById('scent-text');
    const scentArrow = document.getElementById('scent-arrow');
    if (closestPrey && scentText && scentArrow) {
      const dx = closestPrey.pos.x - this.snake.headPos.x;
      const dz = closestPrey.pos.z - this.snake.headPos.z;
      const worldAngle = Math.atan2(dx, dz);
      const relAngle = worldAngle - this.snake.yaw;
      scentArrow.style.transform = `rotate(${(-relAngle * 180) / Math.PI - 90}deg)`;
      scentText.textContent =
        closestDist <= sp.scentRange
          ? `${closestPrey.cfg.shortName} • ${closestDist.toFixed(1)}m ${closestPrey.state === 'fleeing' ? '(Spotted!)' : ''}`
          : 'Flick tongue to sense distant prey...';
    }

    this.drawMinimap();
  }

  drawMinimap() {
    const canvas = document.getElementById('minimap');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const scale = W / (WORLD_RADIUS * 2);

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0b2217';
    ctx.fillRect(0, 0, W, H);

    // Draw river ribbon approximation (aligned so yaw=0/+Z is Up and -X is Right)
    ctx.strokeStyle = '#1f5e52';
    ctx.lineWidth = 10;
    ctx.beginPath();
    for (let z = -WORLD_RADIUS; z <= WORLD_RADIUS; z += 4) {
      const rx = Math.sin(z * 0.055) * 14 + Math.cos(z * 0.025) * 5;
      const mx = W / 2 - rx * scale;
      const mz = H / 2 - z * scale;
      if (z === -WORLD_RADIUS) ctx.moveTo(mx, mz);
      else ctx.lineTo(mx, mz);
    }
    ctx.stroke();

    // Prey dots
    for (const p of this.preyManager.preys) {
      if (p.state === 'caught') continue;
      const px = W / 2 - p.pos.x * scale;
      const pz = H / 2 - p.pos.z * scale;
      const d = Math.hypot(p.pos.x - this.snake.headPos.x, p.pos.z - this.snake.headPos.z);
      ctx.fillStyle = d <= this.snake.species.strikeRange ? '#ffd166' : '#80ed99';
      ctx.beginPath();
      ctx.arc(px, pz, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rival Megalania dot
    if (this.preyManager.rival) {
      const rx = W / 2 - this.preyManager.rival.pos.x * scale;
      const rz = H / 2 - this.preyManager.rival.pos.z * scale;
      ctx.fillStyle = '#ff4d3b';
      ctx.beginPath();
      ctx.arc(rx, rz, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player snake head arrow
    const sx = W / 2 - this.snake.headPos.x * scale;
    const sz = H / 2 - this.snake.headPos.z * scale;
    ctx.save();
    ctx.translate(sx, sz);
    ctx.rotate(-this.snake.yaw);
    ctx.fillStyle = this.snake.camoFactor > 0.6 ? '#74c69d' : '#fff3b0';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(-4.5, 4.5);
    ctx.lineTo(4.5, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
