import * as THREE from 'three';

export const WORLD_RADIUS = 56;
export const WATER_LEVEL = -0.35;

export class PrehistoricWorld {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.coverSpots = []; // Ferns, reeds, mossy logs that boost camouflage
    this.spores = null;
    this.waterMesh = null;

    this.buildLightingAndSky();
    this.buildTerrain();
    this.buildWater();
    this.buildFloraAndRocks();
    this.buildAmbientSpores();

    this.scene.add(this.group);
  }

  // Deterministic meandering river + billabong terrain height
  getTerrainHeight(x, z) {
    const riverCenter = Math.sin(z * 0.055) * 14 + Math.cos(z * 0.025) * 5;
    const distToRiver = Math.abs(x - riverCenter);
    const billabongDist = Math.hypot(x + 22, z - 16);

    // Carve river channel & billabong pool
    const riverCarve = Math.exp(-(distToRiver * distToRiver) / 68) * 1.15;
    const poolCarve = Math.exp(-(billabongDist * billabongDist) / 145) * 1.1;

    // Gentle prehistoric mounds & sandstone ridges
    const hills =
      Math.sin(x * 0.08) * Math.cos(z * 0.075) * 0.85 +
      Math.sin(x * 0.17 + z * 0.13) * 0.35 +
      Math.cos(Math.hypot(x, z) * 0.06) * 0.3;

    // Raised perimeter rim so player naturally stays in basin
    const edgeDist = Math.max(0, Math.hypot(x, z) - (WORLD_RADIUS - 6));
    const rim = edgeDist * edgeDist * 0.08;

    return hills - riverCarve - poolCarve + rim;
  }

  /**
   * Returns ground color & stealth cover bonus at (x, z) for adaptive snake camouflage.
   */
  getTerrainInfo(x, z) {
    const h = this.getTerrainHeight(x, z);
    const inWater = h < WATER_LEVEL + 0.12;

    let coverBonus = 0;
    for (let i = 0; i < this.coverSpots.length; i++) {
      const c = this.coverSpots[i];
      const d2 = (x - c.x) * (x - c.x) + (z - c.z) * (z - c.z);
      if (d2 < c.r * c.r) {
        coverBonus = Math.max(coverBonus, c.bonus);
      }
    }

    const color = new THREE.Color();
    if (inWater) {
      color.setHex(0x285a4d); // murky emerald river water
      coverBonus = Math.max(coverBonus, 0.55);
    } else if (h < 0.08) {
      color.setHex(0x8c7b58); // sandy mudbank matching terrain vertex color
    } else if (h > 0.72) {
      color.setHex(0x9e885a); // sunlit sandstone & dry ochre moss
    } else if (coverBonus > 0.4) {
      color.setHex(0x3b783c); // deep fern undergrowth
    } else {
      color.setHex(0x528040); // lush prehistoric forest floor
    }

    return { height: h, inWater, coverBonus, color };
  }

  buildLightingAndSky() {
    this.scene.background = new THREE.Color(0x9ac6b3);
    this.scene.fog = new THREE.FogExp2(0x88b8a2, 0.0115);

    const hemi = new THREE.HemisphereLight(0xeefae6, 0x263822, 0.95);
    this.group.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff0cc, 1.85);
    sun.position.set(36, 52, 28);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 160;
    const d = 58;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.group.add(sun);

    const rimLight = new THREE.DirectionalLight(0x90d9b8, 0.45);
    rimLight.position.set(-34, 22, -30);
    this.group.add(rimLight);
  }

  buildTerrain() {
    const size = WORLD_RADIUS * 2 + 24;
    const segs = 128;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = this.getTerrainHeight(x, z);
      pos.setY(i, y);

      const noise = Math.sin(x * 0.45) * Math.cos(z * 0.45) * 0.05;
      if (y < WATER_LEVEL + 0.02) {
        c.setRGB(0.24 + noise, 0.27 + noise, 0.20); // submerged silt
      } else if (y < 0.1) {
        c.setRGB(0.39 + noise, 0.34 + noise, 0.24); // muddy bank
      } else if (y > 0.72) {
        c.setRGB(0.49 + noise, 0.43 + noise, 0.28); // sandstone ridge
      } else {
        c.setRGB(0.22 + noise, 0.41 + noise, 0.19); // mossy jungle grass
      }
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.02
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  buildWater() {
    const waterGeo = new THREE.PlaneGeometry(WORLD_RADIUS * 2 + 20, WORLD_RADIUS * 2 + 20, 48, 48);
    waterGeo.rotateX(-Math.PI / 2);

    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x245a4d,
      roughness: 0.14,
      metalness: 0.08,
      transmission: 0.25,
      transparent: true,
      opacity: 0.82,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12
    });

    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.position.y = WATER_LEVEL;
    this.waterMesh.receiveShadow = true;
    this.group.add(this.waterMesh);

    // Floating prehistoric lily pads
    const padGeo = new THREE.CircleGeometry(0.65, 14, 0, Math.PI * 1.86);
    padGeo.rotateX(-Math.PI / 2);
    const padMat = new THREE.MeshStandardMaterial({ color: 0x387a3d, roughness: 0.55, side: THREE.DoubleSide });
    const padCount = 46;
    const pads = new THREE.InstancedMesh(padGeo, padMat, padCount);
    const dummy = new THREE.Object3D();
    let placed = 0;

    for (let attempt = 0; attempt < 400 && placed < padCount; attempt++) {
      const rx = (Math.sin(attempt * 19.3) * 0.5) * WORLD_RADIUS * 1.6;
      const rz = (Math.cos(attempt * 31.7) * 0.5) * WORLD_RADIUS * 1.6;
      const h = this.getTerrainHeight(rx, rz);
      if (h < WATER_LEVEL - 0.12) {
        dummy.position.set(rx, WATER_LEVEL + 0.02, rz);
        dummy.rotation.y = attempt * 1.7;
        const sc = 0.65 + (attempt % 5) * 0.18;
        dummy.scale.set(sc, 1, sc);
        dummy.updateMatrix();
        pads.setMatrixAt(placed++, dummy.matrix);
      }
    }
    pads.count = placed;
    this.group.add(pads);
  }

  buildFloraAndRocks() {
    // 1. Giant Prehistoric Ferns (instanced fronds clusters — great ambush cover!)
    const frondGeo = new THREE.ConeGeometry(0.55, 1.8, 5);
    frondGeo.scale(1.0, 1.0, 0.25);
    frondGeo.translate(0, 0.9, 0);
    frondGeo.rotateX(Math.PI * 0.34);

    const fernMat = new THREE.MeshStandardMaterial({
      color: 0x3b7d34,
      roughness: 0.72,
      side: THREE.DoubleSide
    });

    const fernClusterCount = 95;
    const frondsPerFern = 6;
    const fernMesh = new THREE.InstancedMesh(frondGeo, fernMat, fernClusterCount * frondsPerFern);
    fernMesh.castShadow = true;
    fernMesh.receiveShadow = true;

    const dummy = new THREE.Object3D();
    let fIdx = 0;

    for (let i = 0; i < fernClusterCount; i++) {
      const angle = i * 2.39996;
      const rad = 6 + Math.sqrt(i / fernClusterCount) * (WORLD_RADIUS - 7);
      const x = Math.cos(angle) * rad;
      const z = Math.sin(angle) * rad;
      const y = this.getTerrainHeight(x, z);
      if (y < WATER_LEVEL + 0.08) continue;

      const scale = 0.75 + (i % 4) * 0.24;
      this.coverSpots.push({ x, z, r: 2.3 * scale, bonus: 0.65 });

      for (let f = 0; f < frondsPerFern; f++) {
        dummy.position.set(x, y - 0.05, z);
        dummy.rotation.set(0.15, (f / frondsPerFern) * Math.PI * 2 + i, 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        fernMesh.setMatrixAt(fIdx++, dummy.matrix);
      }
    }
    fernMesh.count = fIdx;
    this.group.add(fernMesh);

    // 2. Riverbank Reeds / Horsetails
    const reedGeo = new THREE.CylinderGeometry(0.035, 0.06, 2.3, 6);
    reedGeo.translate(0, 1.15, 0);
    const reedMat = new THREE.MeshStandardMaterial({ color: 0x5c8a3e, roughness: 0.65 });
    const reeds = new THREE.InstancedMesh(reedGeo, reedMat, 220);
    let rIdx = 0;

    for (let i = 0; i < 600 && rIdx < 220; i++) {
      const x = Math.sin(i * 12.7) * (WORLD_RADIUS - 6);
      const z = Math.cos(i * 19.1) * (WORLD_RADIUS - 6);
      const y = this.getTerrainHeight(x, z);
      if (y > WATER_LEVEL - 0.18 && y < WATER_LEVEL + 0.25) {
        dummy.position.set(x, y, z);
        dummy.rotation.set(Math.sin(i) * 0.12, i, Math.cos(i) * 0.12);
        dummy.scale.set(1, 0.7 + (i % 5) * 0.15, 1);
        dummy.updateMatrix();
        reeds.setMatrixAt(rIdx++, dummy.matrix);
        if (i % 3 === 0) {
          this.coverSpots.push({ x, z, r: 2.2, bonus: 0.72 });
        }
      }
    }
    reeds.count = rIdx;
    this.group.add(reeds);

    // 3. Prehistoric Cycads & Rainforest Palms around basin
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4f3c29, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f6b2f, roughness: 0.7 });

    for (let i = 0; i < 34; i++) {
      const angle = i * 1.97;
      const rad = 14 + (i / 34) * (WORLD_RADIUS - 12);
      const x = Math.cos(angle) * rad;
      const z = Math.sin(angle) * rad;
      const y = this.getTerrainHeight(x, z);
      if (y < WATER_LEVEL + 0.25) continue;

      const tree = new THREE.Group();
      tree.position.set(x, y, z);
      const height = 4.5 + (i % 4) * 1.4;

      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.38, height, 7),
        trunkMat
      );
      trunk.position.y = height * 0.5;
      trunk.rotation.z = Math.sin(i) * 0.08;
      trunk.castShadow = true;
      tree.add(trunk);

      for (let b = 0; b < 7; b++) {
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.8, 5), leafMat);
        frond.scale.set(1, 1, 0.22);
        frond.position.set(0, height - 0.1, 0);
        frond.rotation.y = (b / 7) * Math.PI * 2;
        frond.rotation.x = 1.15;
        frond.castShadow = true;
        tree.add(frond);
      }
      this.group.add(tree);
    }

    // 4. Mossy Fallen Logs & Sandstone Boulders
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x696050, roughness: 0.92, flatShading: true });
    const logMat = new THREE.MeshStandardMaterial({ color: 0x453a28, roughness: 0.95 });

    for (let i = 0; i < 28; i++) {
      const angle = i * 2.75;
      const rad = 8 + (i / 28) * (WORLD_RADIUS - 10);
      const x = Math.cos(angle) * rad;
      const z = Math.sin(angle) * rad;
      const y = this.getTerrainHeight(x, z);
      if (y < WATER_LEVEL + 0.05) continue;

      if (i % 3 === 0) {
        // Fallen mossy ambush log
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 4.4, 8), logMat);
        log.rotation.z = Math.PI / 2;
        log.rotation.y = i * 1.1;
        log.position.set(x, y + 0.25, z);
        log.castShadow = true;
        log.receiveShadow = true;
        this.group.add(log);
        this.coverSpots.push({ x, z, r: 2.8, bonus: 0.78 });
      } else {
        const rSize = 0.7 + (i % 4) * 0.38;
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rSize, 1), rockMat);
        rock.scale.set(1.25, 0.68, 1.05);
        rock.position.set(x, y + rSize * 0.2, z);
        rock.rotation.set(i * 0.4, i * 0.9, 0);
        rock.castShadow = true;
        rock.receiveShadow = true;
        this.group.add(rock);
      }
    }
  }

  buildAmbientSpores() {
    const count = 160;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * WORLD_RADIUS * 1.8;
      positions[i * 3 + 1] = 0.6 + Math.random() * 5.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * WORLD_RADIUS * 1.8;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffe89c,
      size: 0.16,
      transparent: true,
      opacity: 0.65
    });
    this.spores = new THREE.Points(geo, mat);
    this.group.add(this.spores);
  }

  update(time) {
    if (this.spores) {
      this.spores.rotation.y = time * 0.025;
      this.spores.position.y = Math.sin(time * 0.8) * 0.15;
    }
    if (this.waterMesh) {
      this.waterMesh.position.y = WATER_LEVEL + Math.sin(time * 1.4) * 0.02;
    }
  }
}
