import * as THREE from 'three';
import { WORLD_RADIUS, WATER_LEVEL } from '../world/prehistoricWorld.js';

export const PREY_TYPES = {
  beelzebufo: {
    name: 'Beelzebufo (Giant Frog)',
    shortName: 'Giant Frog',
    points: 100,
    growth: 0.28,
    speed: 4.8,
    visionRange: 9.5,
    prefersWater: true,
    scale: 1.0,
    color: 0x5c8a36
  },
  anthracosuchus: {
    name: 'Anthracosuchus (Croc)',
    shortName: 'Prehistoric Croc',
    points: 180,
    growth: 0.45,
    speed: 5.5,
    visionRange: 12.5,
    prefersWater: true,
    scale: 1.15,
    color: 0x455939
  },
  carbonemys: {
    name: 'Carbonemys (River Turtle)',
    shortName: 'Giant Turtle',
    points: 150,
    growth: 0.4,
    speed: 3.6,
    visionRange: 10.5,
    prefersWater: true,
    scale: 1.1,
    color: 0x6b5a3e
  },
  eurohippus: {
    name: 'Eurohippus (Dawn Horse)',
    shortName: 'Dawn Horse',
    points: 240,
    growth: 0.5,
    speed: 7.4,
    visionRange: 15.0,
    prefersWater: false,
    scale: 1.05,
    color: 0x8d5e3c
  },
  diprotodon: {
    name: 'Diprotodon Calf',
    shortName: 'Diprotodon Calf',
    points: 280,
    growth: 0.62,
    speed: 5.8,
    visionRange: 13.0,
    prefersWater: false,
    scale: 1.2,
    color: 0x7d6b58
  }
};

function createPreyMesh(typeKey) {
  const g = new THREE.Group();
  const cfg = PREY_TYPES[typeKey];

  const mainMat = new THREE.MeshStandardMaterial({ color: cfg.color, roughness: 0.68 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xd8cba8, roughness: 0.78 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x22201c, roughness: 0.6 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xf5d042, roughness: 0.25 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x050505 });

  const bodyGroup = new THREE.Group();
  g.add(bodyGroup);

  if (typeKey === 'beelzebufo') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10), mainMat);
    body.scale.set(1.15, 0.72, 1.3);
    body.position.y = 0.32;
    body.castShadow = true;
    bodyGroup.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), mainMat);
    head.scale.set(1.25, 0.68, 1.05);
    head.position.set(0, 0.42, 0.44);
    bodyGroup.add(head);

    [-1, 1].forEach((side) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), eyeMat);
      eye.position.set(side * 0.22, 0.56, 0.52);
      bodyGroup.add(eye);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.34, 6, 8), mainMat);
      leg.position.set(side * 0.42, 0.22, -0.32);
      leg.rotation.x = 0.7;
      bodyGroup.add(leg);
    });
  } else if (typeKey === 'anthracosuchus') {
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 1.25, 8, 12), mainMat);
    torso.rotation.x = Math.PI / 2;
    torso.scale.set(1.15, 1.0, 0.65);
    torso.position.y = 0.3;
    torso.castShadow = true;
    bodyGroup.add(torso);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.95), mainMat);
    snout.position.set(0, 0.32, 1.15);
    snout.castShadow = true;
    bodyGroup.add(snout);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.45, 7), darkMat);
    tail.rotation.x = -Math.PI / 2;
    tail.position.set(0, 0.28, -1.35);
    bodyGroup.add(tail);
    g.userData.tail = tail;

    [-1, 1].forEach((side) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), eyeMat);
      eye.position.set(side * 0.16, 0.44, 0.85);
      bodyGroup.add(eye);
      for (const lz of [-0.4, 0.45]) {
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.24, 5, 6), mainMat);
        leg.position.set(side * 0.4, 0.16, lz);
        leg.rotation.z = side * 0.65;
        bodyGroup.add(leg);
      }
    });
  } else if (typeKey === 'carbonemys') {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.68, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mainMat);
    shell.scale.set(1.05, 0.62, 1.22);
    shell.position.y = 0.22;
    shell.castShadow = true;
    bodyGroup.add(shell);

    const plastron = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.12, 12), bellyMat);
    plastron.scale.set(1.0, 1, 1.2);
    plastron.position.y = 0.22;
    bodyGroup.add(plastron);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), darkMat);
    head.scale.set(0.95, 0.85, 1.35);
    head.position.set(0, 0.32, 0.9);
    bodyGroup.add(head);

    [-1, 1].forEach((side) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), eyeMat);
      eye.position.set(side * 0.14, 0.38, 1.02);
      bodyGroup.add(eye);
      for (const lz of [-0.4, 0.45]) {
        const flipper = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.22), darkMat);
        flipper.position.set(side * 0.62, 0.14, lz);
        bodyGroup.add(flipper);
      }
    });
  } else {
    // Dawn horse (Eurohippus) or Diprotodon Calf
    const isHorse = typeKey === 'eurohippus';
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(isHorse ? 0.32 : 0.48, isHorse ? 0.9 : 1.05, 8, 12), mainMat);
    torso.rotation.x = Math.PI / 2;
    torso.position.y = isHorse ? 0.72 : 0.68;
    torso.castShadow = true;
    bodyGroup.add(torso);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, isHorse ? 0.55 : 0.38, 8), mainMat);
    neck.position.set(0, isHorse ? 1.02 : 0.85, isHorse ? 0.55 : 0.62);
    neck.rotation.x = isHorse ? 0.48 : 0.7;
    bodyGroup.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(isHorse ? 0.21 : 0.3, 10, 8), mainMat);
    head.scale.set(0.85, 0.9, 1.45);
    head.position.set(0, isHorse ? 1.24 : 0.96, isHorse ? 0.78 : 0.88);
    head.castShadow = true;
    bodyGroup.add(head);

    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 5), darkMat);
      ear.position.set(side * 0.12, isHorse ? 1.42 : 1.15, isHorse ? 0.68 : 0.76);
      bodyGroup.add(ear);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), pupilMat);
      eye.position.set(side * 0.15, isHorse ? 1.28 : 1.02, isHorse ? 0.86 : 0.96);
      bodyGroup.add(eye);

      for (const lz of [-0.42, 0.42]) {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(isHorse ? 0.065 : 0.11, isHorse ? 0.045 : 0.09, isHorse ? 0.68 : 0.52, 6),
          darkMat
        );
        leg.position.set(side * (isHorse ? 0.2 : 0.28), isHorse ? 0.34 : 0.26, lz);
        bodyGroup.add(leg);
      }
    });
  }

  // Ambush Target Lock Ring beneath prey (hidden unless prey is near camouflaged snake!)
  const ringGeo = new THREE.RingGeometry(0.85, 1.08, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const lockRing = new THREE.Mesh(ringGeo, ringMat);
  lockRing.position.y = 0.08;
  g.add(lockRing);

  g.userData.bodyGroup = bodyGroup;
  g.userData.lockRing = lockRing;
  g.userData.lockMat = ringMat;
  g.scale.setScalar(cfg.scale);
  return g;
}

function createMegalaniaRival() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3b3324, roughness: 0.7 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xa38540, roughness: 0.6 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff4d3b });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 2.4, 8, 12), bodyMat);
  body.rotation.x = Math.PI / 2;
  body.scale.set(1.2, 1.0, 0.75);
  body.position.y = 0.62;
  body.castShadow = true;
  g.add(body);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 1.25), stripeMat);
  head.position.set(0, 0.72, 1.75);
  head.castShadow = true;
  g.add(head);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.8, 8), bodyMat);
  tail.rotation.x = -Math.PI / 2;
  tail.position.set(0, 0.55, -2.5);
  g.add(tail);

  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), eyeMat);
    eye.position.set(side * 0.28, 0.85, 2.05);
    g.add(eye);
    for (const lz of [-0.8, 0.8]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.46, 5, 8), bodyMat);
      leg.position.set(side * 0.65, 0.34, lz);
      leg.rotation.z = side * 0.55;
      g.add(leg);
    }
  });

  // Danger aura ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.1, 2.35, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xff4d3b, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
  );
  ring.position.y = 0.08;
  g.add(ring);

  return g;
}

export class PreyManager {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.preys = [];
    this.rival = null;
  }

  clear() {
    for (const p of this.preys) {
      this.scene.remove(p.mesh);
    }
    this.preys = [];
    if (this.rival) {
      this.scene.remove(this.rival.mesh);
      this.rival = null;
    }
  }

  spawnRoundPrey(count = 10, enableRival = false) {
    this.clear();
    const keys = Object.keys(PREY_TYPES);

    for (let i = 0; i < count; i++) {
      const typeKey = keys[i % keys.length];
      this.spawnOne(typeKey, i * 1.37);
    }

    if (enableRival) {
      const rMesh = createMegalaniaRival();
      rMesh.position.set(-24, this.world.getTerrainHeight(-24, -24), -24);
      this.scene.add(rMesh);
      this.rival = {
        mesh: rMesh,
        pos: rMesh.position,
        yaw: 0,
        target: new THREE.Vector3(20, 0, 20),
        speed: 5.4,
        cooldown: 0
      };
    }
  }

  spawnOne(typeKey, seed = Math.random() * 10) {
    const cfg = PREY_TYPES[typeKey];
    const mesh = createPreyMesh(typeKey);

    let x = 0;
    let z = 0;
    for (let t = 0; t < 20; t++) {
      const a = seed + t * 2.1;
      const r = 13 + Math.random() * (WORLD_RADIUS - 18);
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
      const h = this.world.getTerrainHeight(x, z);
      if (cfg.prefersWater || h > WATER_LEVEL + 0.1) break;
    }

    const y = Math.max(WATER_LEVEL - 0.15, this.world.getTerrainHeight(x, z));
    mesh.position.set(x, y, z);
    this.scene.add(mesh);

    this.preys.push({
      id: Math.random().toString(36).slice(2),
      typeKey,
      cfg,
      mesh,
      pos: mesh.position,
      yaw: Math.random() * Math.PI * 2,
      wanderTarget: new THREE.Vector3(x + (Math.random() - 0.5) * 16, 0, z + (Math.random() - 0.5) * 16),
      state: 'calm', // 'calm', 'approaching', 'fleeing', 'caught'
      alertTimer: 0,
      animPhase: Math.random() * 10,
      pauseTimer: Math.random() * 2.2
    });
  }

  update(dt, time, snakePos, snakeCamoFactor, snakeStrikeRange, isApexMode) {
    let closestPrey = null;
    let closestDist = Infinity;

    for (const p of this.preys) {
      if (p.state === 'caught') continue;

      const dx = snakePos.x - p.pos.x;
      const dz = snakePos.z - p.pos.z;
      const dist = Math.hypot(dx, dz);

      if (dist < closestDist) {
        closestDist = dist;
        closestPrey = p;
      }

      // Effective detection distance shrinks dramatically when camouflaged!
      const stealthMultiplier = 1 - snakeCamoFactor * 0.86;
      const detectRadius = p.cfg.visionRange * (isApexMode ? 1.15 : 0.8) * stealthMultiplier;

      // Check if prey sees the snake
      if (dist < detectRadius && snakeCamoFactor < 0.55) {
        p.state = 'fleeing';
        p.alertTimer = isApexMode ? 3.2 : 1.8;
      } else if (p.alertTimer > 0) {
        p.alertTimer -= dt;
        if (p.alertTimer <= 0) {
          p.state = 'calm';
        }
      } else if (snakeCamoFactor > 0.6 && dist < 17 && dist > 2.4 && p.state === 'calm') {
        // Unaware prey naturally drift/forage near your camouflaged ambush spot!
        p.state = 'approaching';
      }

      // Movement logic
      let moveSpeed = p.cfg.speed * 0.42;
      if (p.state === 'fleeing') {
        moveSpeed = p.cfg.speed * (isApexMode ? 1.25 : 0.88);
        const fleeAngle = Math.atan2(-dx, -dz);
        this.steerPrey(p, fleeAngle, dt, moveSpeed);
      } else if (p.state === 'approaching') {
        // Slowly forage toward snake's general area without knowing it's there
        const driftAngle = Math.atan2(dx, dz) + Math.sin(time * 0.8 + p.animPhase) * 0.35;
        this.steerPrey(p, driftAngle, dt, p.cfg.speed * 0.36);
      } else {
        // Calm wandering with natural grazing pauses
        if (p.pauseTimer > 0) {
          p.pauseTimer -= dt;
        } else {
          const toTargetX = p.wanderTarget.x - p.pos.x;
          const toTargetZ = p.wanderTarget.z - p.pos.z;
          if (Math.hypot(toTargetX, toTargetZ) < 2.2) {
            p.pauseTimer = 1.0 + Math.random() * 2.2;
            const a = Math.random() * Math.PI * 2;
            const r = 8 + Math.random() * (WORLD_RADIUS - 14);
            p.wanderTarget.set(Math.cos(a) * r, 0, Math.sin(a) * r);
          } else {
            this.steerPrey(p, Math.atan2(toTargetX, toTargetZ), dt, moveSpeed);
          }
        }
      }

      // Keep inside basin
      const rFromCenter = Math.hypot(p.pos.x, p.pos.z);
      if (rFromCenter > WORLD_RADIUS - 4) {
        const inward = Math.atan2(-p.pos.x, -p.pos.z);
        this.steerPrey(p, inward, dt, moveSpeed);
      }

      const groundY = this.world.getTerrainHeight(p.pos.x, p.pos.z);
      p.pos.y = Math.max(WATER_LEVEL - 0.1, groundY);
      p.mesh.rotation.y = p.yaw;

      // Species motion animation
      p.animPhase += dt * (p.state === 'fleeing' ? 11 : 4.5);
      if (p.typeKey === 'beelzebufo' && p.pauseTimer <= 0) {
        p.mesh.userData.bodyGroup.position.y = Math.abs(Math.sin(p.animPhase)) * 0.35;
      } else {
        p.mesh.userData.bodyGroup.position.y = Math.sin(p.animPhase) * 0.04;
      }
      if (p.mesh.userData.tail) {
        p.mesh.userData.tail.rotation.y = Math.sin(p.animPhase) * 0.3;
      }

      // Ambush Lock Ring visual feedback
      const lockMat = p.mesh.userData.lockMat;
      const lockRing = p.mesh.userData.lockRing;
      if (dist <= snakeStrikeRange + 1.2) {
        lockMat.color.setHex(p.state === 'fleeing' ? 0xff6b4a : 0xffd166);
        lockMat.opacity = 0.65 + Math.sin(time * 9) * 0.25;
        const s = 1.0 + Math.sin(time * 8) * 0.12;
        lockRing.scale.setScalar(s);
      } else {
        lockMat.opacity = 0;
      }
    }

    // Update rival Megalania in Apex Mode
    let rivalHit = false;
    if (this.rival) {
      const r = this.rival;
      if (r.cooldown > 0) r.cooldown -= dt;
      const dSnake = Math.hypot(snakePos.x - r.pos.x, snakePos.z - r.pos.z);

      if (dSnake < 16 && snakeCamoFactor < 0.65) {
        const chaseAngle = Math.atan2(snakePos.x - r.pos.x, snakePos.z - r.pos.z);
        this.steerPrey(r, chaseAngle, dt, r.speed * 1.12);
        if (dSnake < 2.2 && r.cooldown <= 0) {
          rivalHit = true;
          r.cooldown = 3.5;
        }
      } else {
        const tx = r.target.x - r.pos.x;
        const tz = r.target.z - r.pos.z;
        if (Math.hypot(tx, tz) < 3) {
          const a = Math.random() * Math.PI * 2;
          r.target.set(Math.cos(a) * 26, 0, Math.sin(a) * 26);
        } else {
          this.steerPrey(r, Math.atan2(tx, tz), dt, r.speed * 0.72);
        }
      }
      r.pos.y = Math.max(WATER_LEVEL - 0.1, this.world.getTerrainHeight(r.pos.x, r.pos.z));
      r.mesh.rotation.y = r.yaw;
    }

    return { closestPrey, closestDist, rivalHit };
  }

  steerPrey(entity, targetYaw, dt, speed) {
    let diff = targetYaw - entity.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    entity.yaw += diff * Math.min(1, dt * 4.5);
    entity.pos.x += Math.sin(entity.yaw) * speed * dt;
    entity.pos.z += Math.cos(entity.yaw) * speed * dt;
  }

  removePrey(prey) {
    prey.state = 'caught';
    this.scene.remove(prey.mesh);
  }
}
