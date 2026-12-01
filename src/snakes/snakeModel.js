import * as THREE from 'three';
import { createSnakeScaleTextures } from './scaleTexture.js';

const SEGMENTS = 44;
const RADIAL = 14;

export class PrehistoricSnake3D {
  constructor(species, getTerrainHeightFn) {
    this.species = species;
    this.getTerrainHeight = getTerrainHeightFn || (() => 0);

    this.group = new THREE.Group();
    this.lengthScale = 1.0;
    this.currentLength = species.gameLength;
    this.baseRadius = species.bodyRadius;

    // Movement & posture state
    this.headPos = new THREE.Vector3(0, 0.35, 0);
    this.yaw = 0;
    this.speed = 0;
    this.slitherPhase = 0;
    this.camoFactor = 0; // 0 = visible, 1 = fully camouflaged
    this.jawOpen = 0;
    this.tongueTimer = 0;
    this.tongueActive = false;
    this.strikeAnim = 0; // >0 during strike lunge
    this.constrictTarget = null;
    this.constrictTimer = 0;

    // Digestion boluses traveling down body
    this.boluses = [];

    // Path trail history for smooth follow-the-leader kinematics
    this.trail = [];
    this.initTrail(new THREE.Vector3(0, 0, 0), 0);

    // Textures & Material
    this.textures = createSnakeScaleTextures(species);
    this.baseTint = new THREE.Color('#ffffff');
    this.camoTint = new THREE.Color('#4a5c35');

    this.bodyMaterial = new THREE.MeshPhysicalMaterial({
      map: this.textures.map,
      bumpMap: this.textures.bumpMap,
      bumpScale: 0.045,
      roughnessMap: this.textures.roughnessMap,
      roughness: 0.42,
      metalness: 0.04,
      clearcoat: 0.32 + species.iridescence * 0.38,
      clearcoatRoughness: 0.25,
      iridescence: species.iridescence,
      iridescenceIOR: 1.42,
      iridescenceThicknessRange: [180, 520],
      transparent: true,
      opacity: 1.0
    });

    this.headMaterial = this.bodyMaterial.clone();
    // Use 1:1 non-pole-ringing scale repeat on sculpted head pieces
    this.headMap = this.textures.map.clone();
    this.headMap.repeat.set(1, 1);
    this.headMap.needsUpdate = true;
    this.headBump = this.textures.bumpMap.clone();
    this.headBump.repeat.set(1, 1);
    this.headBump.needsUpdate = true;
    this.headMaterial.map = this.headMap;
    this.headMaterial.bumpMap = this.headBump;
    this.bellyMaterial = new THREE.MeshStandardMaterial({
      color: species.colors.belly,
      roughness: 0.52,
      metalness: 0.02
    });

    this.buildBodyMesh();
    this.buildHeadMesh();
    this.buildCamoRing();
    this.updateGeometry(0.016);
  }

  initTrail(startPos, yaw) {
    this.trail = [];
    const totalPoints = 180;
    const step = (this.currentLength * 1.4) / totalPoints;
    const backX = -Math.sin(yaw);
    const backZ = -Math.cos(yaw);
    for (let i = 0; i < totalPoints; i++) {
      const p = new THREE.Vector3(
        startPos.x + backX * i * step,
        this.getTerrainHeight(startPos.x + backX * i * step, startPos.z + backZ * i * step),
        startPos.z + backZ * i * step
      );
      this.trail.push(p);
    }
    this.headPos.copy(startPos);
    this.yaw = yaw;
  }

  buildBodyMesh() {
    const vertCount = (SEGMENTS + 1) * (RADIAL + 1);
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices = [];

    for (let i = 0; i <= SEGMENTS; i++) {
      const v = i / SEGMENTS;
      for (let j = 0; j <= RADIAL; j++) {
        // Shift u by 0.5 so u=0/1 is dorsal top spine and u=0.5 is ventral belly
        const u = j / RADIAL;
        const idx = i * (RADIAL + 1) + j;
        uvs[idx * 2] = u;
        uvs[idx * 2 + 1] = v;
      }
    }

    for (let i = 0; i < SEGMENTS; i++) {
      for (let j = 0; j < RADIAL; j++) {
        const a = i * (RADIAL + 1) + j;
        const b = (i + 1) * (RADIAL + 1) + j;
        const c = (i + 1) * (RADIAL + 1) + (j + 1);
        const d = i * (RADIAL + 1) + (j + 1);
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geom.setIndex(indices);

    this.bodyGeom = geom;
    this.bodyMesh = new THREE.Mesh(geom, this.bodyMaterial);
    this.bodyMesh.castShadow = true;
    this.bodyMesh.receiveShadow = true;
    this.bodyMesh.frustumCulled = false;
    this.group.add(this.bodyMesh);
  }

  buildHeadMesh() {
    this.headGroup = new THREE.Group();
    const s = this.species.headScale * (this.baseRadius / 0.34);

    // Upper skull group
    this.upperHeadGroup = new THREE.Group();

    // Main cranium (broad rear jaw muscles + tapered snout; rotateX puts UV pole at snout/neck, not crown!)
    const skullGeo = new THREE.SphereGeometry(0.42 * s, 18, 14);
    skullGeo.rotateX(Math.PI / 2);
    skullGeo.scale(1.12, 0.58, 1.72);
    const skullMesh = new THREE.Mesh(skullGeo, this.headMaterial);
    skullMesh.position.set(0, 0.08 * s, 0.14 * s);
    skullMesh.castShadow = true;
    this.upperHeadGroup.add(skullMesh);

    // Rounded boid/madtsoiid snout bridge
    const snoutGeo = new THREE.SphereGeometry(0.28 * s, 14, 12);
    snoutGeo.rotateX(Math.PI / 2);
    snoutGeo.scale(0.95, 0.52, 1.55);
    const snoutMesh = new THREE.Mesh(snoutGeo, this.headMaterial);
    snoutMesh.position.set(0, 0.04 * s, 0.52 * s);
    snoutMesh.castShadow = true;
    this.upperHeadGroup.add(snoutMesh);

    // Supraorbital brow ridges (gives realistic predatory stare)
    const browGeo = new THREE.CapsuleGeometry(0.065 * s, 0.24 * s, 6, 8);
    browGeo.rotateX(Math.PI * 0.48);
    [-1, 1].forEach((side) => {
      const brow = new THREE.Mesh(browGeo, this.headMaterial);
      brow.position.set(side * 0.27 * s, 0.19 * s, 0.32 * s);
      brow.rotation.y = side * -0.22;
      this.upperHeadGroup.add(brow);
    });

    // Layered 3D Eyes with vertical slit pupils
    const corneaMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.05,
      transmission: 0.3,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.92
    });
    const irisMat = new THREE.MeshStandardMaterial({
      color: this.species.colors.eyeIris,
      roughness: 0.25,
      emissive: this.species.colors.eyeIris,
      emissiveIntensity: 0.18
    });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x050505 });

    [-1, 1].forEach((side) => {
      const eyeHolder = new THREE.Group();
      eyeHolder.position.set(side * 0.27 * s, 0.11 * s, 0.36 * s);
      eyeHolder.rotation.y = side * 0.36;

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.088 * s, 12, 10), irisMat);
      iris.scale.set(0.75, 1.0, 1.0);
      eyeHolder.add(iris);

      // Vertical elliptical predator pupil
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.062 * s, 10, 8), pupilMat);
      pupil.scale.set(0.32, 0.88, 0.78);
      pupil.position.x = side * 0.048 * s;
      eyeHolder.add(pupil);

      const cornea = new THREE.Mesh(new THREE.SphereGeometry(0.095 * s, 12, 10), corneaMat);
      cornea.scale.set(0.78, 1.02, 1.02);
      eyeHolder.add(cornea);

      this.upperHeadGroup.add(eyeHolder);
    });

    // Nostrils
    const nostrilMat = new THREE.MeshBasicMaterial({ color: 0x101010 });
    [-1, 1].forEach((side) => {
      const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.028 * s, 6, 6), nostrilMat);
      nostril.position.set(side * 0.12 * s, 0.1 * s, 0.84 * s);
      this.upperHeadGroup.add(nostril);
    });

    // Labial infrared heat pits (Eoconstrictor & boid detail)
    if (this.species.hasHeatPits) {
      const pitMat = new THREE.MeshBasicMaterial({ color: 0x1a0b09 });
      for (let p = 0; p < 4; p++) {
        [-1, 1].forEach((side) => {
          const pit = new THREE.Mesh(new THREE.SphereGeometry(0.022 * s, 6, 6), pitMat);
          pit.position.set(side * (0.18 + p * 0.024) * s, -0.02 * s, (0.74 - p * 0.1) * s);
          this.upperHeadGroup.add(pit);
        });
      }
    }

    // Inner mouth roof & recurved fangs (visible on strike!)
    const palateMat = new THREE.MeshStandardMaterial({ color: 0x8f3842, roughness: 0.4 });
    const palate = new THREE.Mesh(new THREE.SphereGeometry(0.24 * s, 10, 8), palateMat);
    palate.scale.set(0.85, 0.25, 1.4);
    palate.position.set(0, -0.04 * s, 0.44 * s);
    this.upperHeadGroup.add(palate);

    const fangMat = new THREE.MeshStandardMaterial({ color: 0xf9f5e6, roughness: 0.2 });
    [-1, 1].forEach((side) => {
      for (let f = 0; f < 3; f++) {
        const fang = new THREE.Mesh(new THREE.ConeGeometry(0.022 * s, 0.11 * s, 6), fangMat);
        fang.rotation.x = Math.PI * 0.82;
        fang.position.set(side * (0.13 + f * 0.03) * s, -0.08 * s, (0.68 - f * 0.13) * s);
        this.upperHeadGroup.add(fang);
      }
    });

    this.headGroup.add(this.upperHeadGroup);

    // Hinged Lower Jaw
    this.lowerJawGroup = new THREE.Group();
    this.lowerJawGroup.position.set(0, -0.05 * s, -0.05 * s);

    const jawGeo = new THREE.SphereGeometry(0.27 * s, 14, 10);
    jawGeo.scale(0.96, 0.35, 1.75);
    const jawMesh = new THREE.Mesh(jawGeo, this.bellyMaterial);
    jawMesh.position.set(0, -0.03 * s, 0.46 * s);
    this.lowerJawGroup.add(jawMesh);

    const innerJaw = new THREE.Mesh(
      new THREE.SphereGeometry(0.22 * s, 10, 8),
      palateMat
    );
    innerJaw.scale.set(0.82, 0.2, 1.45);
    innerJaw.position.set(0, 0.01 * s, 0.46 * s);
    this.lowerJawGroup.add(innerJaw);

    // Forked Tongue attached inside lower jaw
    this.tongueGroup = new THREE.Group();
    this.tongueGroup.position.set(0, 0.02 * s, 0.78 * s);
    const tongueMat = new THREE.MeshStandardMaterial({
      color: this.species.colors.tongue,
      roughness: 0.3
    });
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015 * s, 0.02 * s, 0.48 * s, 6),
      tongueMat
    );
    stem.rotation.x = Math.PI / 2;
    stem.position.z = 0.22 * s;
    this.tongueGroup.add(stem);

    [-1, 1].forEach((side) => {
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.012 * s, 0.16 * s, 5),
        tongueMat
      );
      tip.rotation.x = Math.PI / 2;
      tip.rotation.z = -side * 0.36;
      tip.position.set(side * 0.045 * s, 0, 0.49 * s);
      this.tongueGroup.add(tip);
    });
    this.tongueGroup.scale.set(1, 1, 0.01);
    this.lowerJawGroup.add(this.tongueGroup);

    this.headGroup.add(this.lowerJawGroup);
    this.group.add(this.headGroup);
  }

  buildCamoRing() {
    // Subtle ground indicator ring visible only when camouflaging
    const ringGeo = new THREE.RingGeometry(1.1, 1.28, 36);
    ringGeo.rotateX(-Math.PI / 2);
    this.camoRingMat = new THREE.MeshBasicMaterial({
      color: 0x7ef58c,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.camoRing = new THREE.Mesh(ringGeo, this.camoRingMat);
    this.group.add(this.camoRing);
  }

  triggerTongue() {
    this.tongueActive = true;
    this.tongueTimer = 0.55;
  }

  triggerStrike() {
    this.strikeAnim = 0.38;
    this.jawOpen = 1.0;
    this.triggerTongue();
  }

  addBolus(size = 0.42) {
    this.boluses.push({ progress: 0.04, size });
  }

  grow(amount = 0.35) {
    this.lengthScale = Math.min(1.65, this.lengthScale + amount * 0.06);
    this.currentLength = this.species.gameLength * this.lengthScale;
  }

  /**
   * Advances snake spine kinematics, camouflage blending, jaw/tongue animation, and updates 3D mesh vertices.
   */
  update(dt, worldTime, terrainColor, targetCamoFactor, isMoving) {
    // Smooth camouflage transition
    const camoLerp = Math.min(1, dt * (targetCamoFactor > this.camoFactor ? 3.2 * this.species.camoRate : 5.0));
    this.camoFactor += (targetCamoFactor - this.camoFactor) * camoLerp;

    // Update material blending toward terrain color beneath snake (without crushing to black!)
    if (terrainColor) {
      this.camoTint.copy(terrainColor);
      // Brighten tint before multiplying albedo map so 3D scales stay crisp and match ground brightness
      const liftedCamo = this.camoTint.clone().multiplyScalar(1.75);
      liftedCamo.r = Math.min(1.15, Math.max(0.42, liftedCamo.r));
      liftedCamo.g = Math.min(1.15, Math.max(0.42, liftedCamo.g));
      liftedCamo.b = Math.min(1.15, Math.max(0.42, liftedCamo.b));

      const blended = this.baseTint.clone().lerp(liftedCamo, this.camoFactor * 0.85);
      this.bodyMaterial.color.copy(blended);
      this.headMaterial.color.copy(blended);
      this.bodyMaterial.emissive.copy(this.camoTint);
      this.headMaterial.emissive.copy(this.camoTint);
      this.bodyMaterial.emissiveIntensity = this.camoFactor * 0.26;
      this.headMaterial.emissiveIntensity = this.camoFactor * 0.26;

      // Slightly soften specular sheen while hidden in mud/leaves
      this.bodyMaterial.clearcoat = (0.32 + this.species.iridescence * 0.38) * (1 - this.camoFactor * 0.7);
      this.bodyMaterial.opacity = 1 - this.camoFactor * 0.16;
      this.headMaterial.opacity = 1 - this.camoFactor * 0.16;
    }

    // Camo ground ring
    this.camoRing.position.set(this.headPos.x, this.headPos.y - 0.12, this.headPos.z);
    const pulse = 1 + Math.sin(worldTime * 4.5) * 0.06;
    this.camoRing.scale.setScalar((1.15 + this.baseRadius * 1.8) * pulse);
    this.camoRingMat.opacity = this.camoFactor > 0.15 ? this.camoFactor * 0.38 : 0;

    // Slither phase
    if (isMoving) {
      this.slitherPhase += dt * (4.2 + this.speed * 0.48);
    } else {
      this.slitherPhase += dt * 0.85; // subtle breathing/ambush coil
    }

    // Strike & Jaw animations
    if (this.strikeAnim > 0) {
      this.strikeAnim = Math.max(0, this.strikeAnim - dt);
      this.jawOpen = Math.max(this.jawOpen, Math.sin((this.strikeAnim / 0.38) * Math.PI) * 1.1);
    } else {
      this.jawOpen = Math.max(0, this.jawOpen - dt * 4.0);
    }

    // Periodic natural tongue flick
    if (!this.tongueActive && Math.random() < dt * 0.32) {
      this.triggerTongue();
    }
    if (this.tongueActive) {
      this.tongueTimer -= dt;
      if (this.tongueTimer <= 0) {
        this.tongueActive = false;
        this.tongueGroup.scale.z = 0.01;
      } else {
        const p = 1 - this.tongueTimer / 0.55;
        const ext = Math.sin(p * Math.PI);
        this.tongueGroup.scale.z = Math.max(0.01, ext * 1.25);
        this.tongueGroup.rotation.x = Math.sin(p * Math.PI * 5) * 0.28;
      }
    }

    // Advance digestion boluses
    for (let i = this.boluses.length - 1; i >= 0; i--) {
      this.boluses[i].progress += dt * 0.085;
      if (this.boluses[i].progress > 0.88) {
        this.boluses.splice(i, 1);
      }
    }

    // Record trail point smoothly (subdivide any strike lunge jump so trail never kinks!)
    const first = this.trail[0];
    const dist = Math.hypot(this.headPos.x - first.x, this.headPos.z - first.z);
    if (dist > 0.1) {
      const steps = Math.min(24, Math.max(1, Math.ceil(dist / 0.16)));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const pt = new THREE.Vector3(
          first.x + (this.headPos.x - first.x) * t,
          first.y + (this.headPos.y - first.y) * t,
          first.z + (this.headPos.z - first.z) * t
        );
        this.trail.unshift(pt);
      }
      while (this.trail.length > 260) {
        this.trail.pop();
      }
    } else {
      this.trail[0].copy(this.headPos);
    }

    this.updateGeometry(worldTime);
  }

  sampleTrailAtDistance(targetDist) {
    let acc = 0;
    for (let i = 0; i < this.trail.length - 1; i++) {
      const a = this.trail[i];
      const b = this.trail[i + 1];
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      if (acc + d >= targetDist && d > 1e-5) {
        const t = (targetDist - acc) / d;
        return new THREE.Vector3().lerpVectors(a, b, t);
      }
      acc += d;
    }
    return this.trail[this.trail.length - 1].clone();
  }

  updateGeometry(worldTime) {
    const spine = [];
    const totalLen = this.currentLength;
    const stepLen = totalLen / SEGMENTS;

    for (let i = 0; i <= SEGMENTS; i++) {
      const tNorm = i / SEGMENTS;
      let p;

      if (this.constrictTarget && this.constrictTimer > 0 && i > 0 && i < 22) {
        // Dynamic 3D constriction wrap around caught prey!
        const wrapT = i / 22;
        const angle = worldTime * 7.5 + wrapT * Math.PI * 4.2;
        const wrapRadius = 0.65 + (1 - wrapT) * 0.25;
        p = new THREE.Vector3(
          this.constrictTarget.x + Math.cos(angle) * wrapRadius,
          this.getTerrainHeight(this.constrictTarget.x, this.constrictTarget.z) + 0.18 + wrapT * 0.42,
          this.constrictTarget.z + Math.sin(angle) * wrapRadius
        );
      } else {
        p = this.sampleTrailAtDistance(i * stepLen);
      }

      // Compute local direction for lateral undulation & ambush S-coil
      const prev = i > 0 ? spine[i - 1] : p;
      const forwardX = i === 0 ? Math.sin(this.yaw) : prev.x - p.x;
      const forwardZ = i === 0 ? Math.cos(this.yaw) : prev.z - p.z;
      const lenXZ = Math.hypot(forwardX, forwardZ) || 1;
      const sideX = -forwardZ / lenXZ;
      const sideZ = forwardX / lenXZ;

      // Natural serpentine wave (gentle ambush S-curve near neck, smooth tail without self-folding!)
      const waveAmp =
        (0.08 + Math.sin(tNorm * Math.PI) * 0.22) *
        (1 + this.camoFactor * (i < 16 ? 0.35 : -0.35)) *
        Math.min(1, i / 4) *
        (1 - tNorm * 0.35);
      const waveFreq = 7.2 + this.camoFactor * 2.2;
      const wave = Math.sin(this.slitherPhase - tNorm * waveFreq) * waveAmp;

      p.x += sideX * wave;
      p.z += sideZ * wave;

      // Ground contact height
      const groundY = this.getTerrainHeight(p.x, p.z);
      // Radius profile: neck -> thick torso -> tapered tail
      let r = this.baseRadius * this.lengthScale;
      if (tNorm < 0.08) {
        r *= 0.64 + (tNorm / 0.08) * 0.36;
      } else if (tNorm < 0.52) {
        r *= 1.0 + Math.sin(((tNorm - 0.08) / 0.44) * Math.PI) * 0.18;
      } else {
        const tailT = (tNorm - 0.52) / 0.48;
        r *= Math.max(0.08, Math.pow(1 - tailT, 1.35));
      }

      // Add digestion bolus swelling
      for (const b of this.boluses) {
        const distB = Math.abs(tNorm - b.progress);
        if (distB < 0.12) {
          r += b.size * Math.cos((distB / 0.12) * Math.PI * 0.5) * this.baseRadius;
        }
      }

      // Flatten slightly when camouflaged
      const yFlatten = 1 - this.camoFactor * 0.22;
      const xWiden = 1 + this.camoFactor * 0.16;

      if (!(this.constrictTarget && this.constrictTimer > 0 && i > 0 && i < 22)) {
        p.y = groundY + r * 0.78 * yFlatten;
      }
      p._rX = r * xWiden;
      p._rY = r * yFlatten;
      spine.push(p);
    }

    // 2-pass Laplacian smoothing on XZ of spine (excluding head) to guarantee zero sharp angular kinks
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 1; i < SEGMENTS; i++) {
        const prev = spine[i - 1];
        const curr = spine[i];
        const next = spine[i + 1];
        curr.x = curr.x * 0.5 + (prev.x + next.x) * 0.25;
        curr.z = curr.z * 0.5 + (prev.z + next.z) * 0.25;
        if (!(this.constrictTarget && this.constrictTimer > 0 && i < 22)) {
          curr.y = this.getTerrainHeight(curr.x, curr.z) + curr._rY * 0.78;
        }
      }
    }

    // Build ring vertices around spine
    const posAttr = this.bodyGeom.attributes.position;
    const normAttr = this.bodyGeom.attributes.normal;
    const tangent = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3();
    const ringUp = new THREE.Vector3();

    for (let i = 0; i <= SEGMENTS; i++) {
      const curr = spine[i];
      const next = spine[Math.min(SEGMENTS, i + 1)];
      const prev = spine[Math.max(0, i - 1)];
      tangent.subVectors(prev, next);
      if (tangent.lengthSq() < 1e-6) {
        tangent.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      } else {
        tangent.normalize();
      }

      right.crossVectors(up, tangent);
      if (right.lengthSq() < 1e-6) {
        right.set(1, 0, 0);
      } else {
        right.normalize();
      }
      ringUp.crossVectors(tangent, right).normalize();

      for (let j = 0; j <= RADIAL; j++) {
        // theta=0 is top dorsal spine, theta=PI is bottom ventral belly
        const theta = (j / RADIAL) * Math.PI * 2;
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);

        // Flatten bottom belly scutes slightly
        const bellyFlat = cosT < -0.25 ? 0.76 : 1.0;
        const lx = sinT * curr._rX;
        const ly = cosT * curr._rY * bellyFlat;

        const vx = curr.x + right.x * lx + ringUp.x * ly;
        const vy = curr.y + right.y * lx + ringUp.y * ly;
        const vz = curr.z + right.z * lx + ringUp.z * ly;

        const idx = i * (RADIAL + 1) + j;
        posAttr.setXYZ(idx, vx, vy, vz);

        const nx = right.x * sinT + ringUp.x * cosT;
        const ny = right.y * sinT + ringUp.y * cosT;
        const nz = right.z * sinT + ringUp.z * cosT;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        normAttr.setXYZ(idx, nx / nLen, ny / nLen, nz / nLen);
      }
    }

    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;

    // Position and orient sculpted head at spine[0]
    const headBase = spine[0];
    const neck = spine[1];
    this.headGroup.position.copy(headBase);
    const lookDir = new THREE.Vector3().subVectors(headBase, neck);
    if (lookDir.lengthSq() > 1e-5) {
      const targetYaw = Math.atan2(lookDir.x, lookDir.z);
      this.headGroup.rotation.set(0, targetYaw, 0);
    } else {
      this.headGroup.rotation.set(0, this.yaw, 0);
    }

    // Slight ambush head lift or strike pitch
    const pitchLift = this.strikeAnim > 0 ? -0.14 : -0.06 * (1 - this.camoFactor);
    this.upperHeadGroup.rotation.x = pitchLift - this.jawOpen * 0.42;
    this.lowerJawGroup.rotation.x = this.jawOpen * 0.62;
  }

  dispose() {
    this.bodyGeom.dispose();
    this.bodyMaterial.dispose();
    this.headMaterial.dispose();
    this.bellyMaterial.dispose();
    this.headMap.dispose();
    this.headBump.dispose();
    this.textures.map.dispose();
    this.textures.bumpMap.dispose();
    this.textures.roughnessMap.dispose();
  }
}
