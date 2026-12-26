export function createHandcraftedWorld(THREE, scene) {
  const bounds = { minX: -3600, maxX: 3600, minZ: -3600, maxZ: 3600 };
  const solids = [];
  const treeColliders = [];
  const buildingSlots = [];
  const treeSlots = [];
  const materials = {
    grass: new THREE.MeshStandardMaterial({ color: 0x63814d, roughness: 1 }),
    road: new THREE.MeshStandardMaterial({ color: 0x30363a, roughness: .96 }),
    sidewalk: new THREE.MeshStandardMaterial({ color: 0xb7b5a9, roughness: .95 }),
    line: new THREE.MeshBasicMaterial({ color: 0xe9e5d7 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0x777f82, roughness: .9 }),
    water: new THREE.MeshStandardMaterial({ color: 0x367f9c, roughness: .2, metalness: .12 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x8bc4d8, roughness: .2, metalness: .12, emissive: 0x102c3b, emissiveIntensity: .12 }),
    darkGlass: new THREE.MeshStandardMaterial({ color: 0x243b49, roughness: .18, metalness: .3 }),
    roof: new THREE.MeshStandardMaterial({ color: 0x4d5050, roughness: .94 }),
    white: new THREE.MeshStandardMaterial({ color: 0xe7e4d9, roughness: .86 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x76583b, roughness: 1 }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x60462f, roughness: 1 })
  };
  const facadeColors = [0xc5bca9, 0xb4b9b4, 0xd5c8b3, 0x9daeb2, 0xb6a28e, 0x879a9d, 0xd2d0c4];
  const facadeMaterials = facadeColors.map(color => new THREE.MeshStandardMaterial({ color, roughness: .9 }));
  const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
  const dummy = new THREE.Object3D();
  function hash(x, z, n = 0) {
    let v = Math.imul((x + 8192) | 0, 374761393) ^ Math.imul((z + 8192) | 0, 668265263) ^ Math.imul(n + 1, 1442695041);
    v ^= v >>> 13; v = Math.imul(v, 1274126177); v ^= v >>> 16;
    return (v >>> 0) / 4294967295;
  }
  function gaussian(x, z, cx, cz, rx, rz) {
    const dx = (x - cx) / rx, dz = (z - cz) / rz;
    return Math.exp(-(dx * dx + dz * dz) * 1.15);
  }
  function heightAt(x, z) {
    const base = 12
      + Math.sin(x * .0017 + z * .0011) * 7
      + Math.sin(z * .0024 - x * .0008) * 4;
    const ranges = [
      gaussian(x, z, -2200, -1650, 900, 1180),
      gaussian(x, z, 2450, -1900, 1020, 1080),
      gaussian(x, z, 2450, 2280, 980, 1000),
      gaussian(x, z, -2250, 2350, 980, 970)
    ];
    const mountainMask = Math.max(...ranges);
    const ridgeA = Math.pow(1 - Math.abs(Math.sin((x + z * .62) * .0035)), 1.7);
    const ridgeB = Math.pow(1 - Math.abs(Math.sin((z - x * .37) * .0052)), 1.45);
    const rockNoise = Math.sin(x * .012 + z * .007) * Math.sin(z * .016 - x * .009) * 24;
    const ridgedRelief = 75 + ridgeA * 205 + ridgeB * 105 + rockNoise;
    const peaks =
      330 * gaussian(x, z, -2050, -1880, 255, 310)
      + 430 * gaussian(x, z, 2650, -1960, 245, 300)
      + 365 * gaussian(x, z, 2860, 2210, 260, 310)
      + 315 * gaussian(x, z, -2450, 2440, 280, 320)
      + 270 * gaussian(x, z, 2050, 2600, 220, 260)
      + 245 * gaussian(x, z, -1850, 2550, 230, 290);
    const natural = base + mountainMask * ridgedRelief + peaks;
    const townFlat = Math.max(
      gaussian(x, z, 1000, 430, 1250, 1150),
      gaussian(x, z, 384, 384, 620, 620)
    );
    const riverX = 2500 + Math.sin(z * .00082) * 270 + Math.sin(z * .0021) * 55;
    const riverCut = Math.exp(-Math.pow((x - riverX) / 115, 2)) * 18;
    return Math.max(2, natural * (1 - townFlat * .96) + 10 * townFlat - riverCut);
  }
  function waterAt(x, z) {
    const centerX = 2500 + Math.sin(z * .00082) * 270 + Math.sin(z * .0021) * 55;
    return Math.abs(x - centerX) <= 44 ? Math.max(2, heightAt(centerX, z) + .5) : null;
  }
  function addBlock(parent, material, width, height, depth, x, y, z, rotation = 0) {
    const mesh = new THREE.Mesh(boxGeometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    mesh.rotation.y = rotation;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function addCollider(x, z, width, depth, bottom, top, kind = 'building') {
    solids.push({ minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2, bottom, top, kind });
  }

  // One continuous height mesh covers the whole playable region; walking never outruns terrain streaming.
  const divisions = 220;
  const positions = [], colors = [], indices = [], uvs = [];
  const width = bounds.maxX - bounds.minX, depth = bounds.maxZ - bounds.minZ;
  for (let iz = 0; iz <= divisions; iz++) {
    for (let ix = 0; ix <= divisions; ix++) {
      const x = bounds.minX + width * ix / divisions;
      const z = bounds.minZ + depth * iz / divisions;
      const h = heightAt(x, z);
      positions.push(x, h, z);
      uvs.push(ix / divisions * 24, iz / divisions * 24);
      const n = hash(Math.floor(x / 45), Math.floor(z / 45));
      let color;
      if (h > 720) color = new THREE.Color(0xd0d5d0);
      else if (h > 470) color = new THREE.Color(0x858d87);
      else if (h > 220) color = new THREE.Color(0x687768);
      else if (h < 8) color = new THREE.Color(0x718252);
      else color = new THREE.Color(n > .52 ? 0x718e55 : 0x66834d);
      colors.push(color.r, color.g, color.b);
    }
  }
  for (let iz = 0; iz < divisions; iz++) {
    for (let ix = 0; ix < divisions; ix++) {
      const a = iz * (divisions + 1) + ix, b = a + 1;
      const c = a + divisions + 1, d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const terrainGeometry = new THREE.BufferGeometry();
  terrainGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  terrainGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  terrainGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  terrainGeometry.setIndex(indices);
  const groundCanvas = document.createElement('canvas');
  groundCanvas.width = groundCanvas.height = 512;
  const groundContext = groundCanvas.getContext('2d');
  groundContext.fillStyle = '#e2e8d2';
  groundContext.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 14500; i++) {
    const x = Math.random() * 512, y = Math.random() * 512;
    const shade = Math.random() > .5 ? 'rgba(77,111,55,.20)' : 'rgba(181,166,112,.16)';
    groundContext.fillStyle = shade;
    groundContext.beginPath();
    groundContext.ellipse(x, y, 1 + Math.random() * 3.5, .6 + Math.random() * 2, Math.random() * Math.PI, 0, Math.PI * 2);
    groundContext.fill();
  }
  const groundTexture = new THREE.CanvasTexture(groundCanvas);
  groundTexture.colorSpace = THREE.SRGBColorSpace;
  groundTexture.wrapS = groundTexture.wrapT = THREE.RepeatWrapping;
  groundTexture.anisotropy = 8;
  terrainGeometry.computeVertexNormals();
  const terrain = new THREE.Mesh(terrainGeometry, new THREE.MeshStandardMaterial({ vertexColors: true, map: groundTexture, roughness: 1 }));
  terrain.receiveShadow = true;
  scene.add(terrain);

  // The river is a continuous ribbon with a visible bank, rather than a copied forest or landscape asset.
  const riverPositions = [], riverIndices = [];
  const riverSteps = 180;
  for (let i = 0; i <= riverSteps; i++) {
    const z = bounds.minZ + (depth * i / riverSteps);
    const centerX = 2500 + Math.sin(z * .00082) * 270 + Math.sin(z * .0021) * 55;
    const y = Math.max(2, heightAt(centerX, z) + .5);
    riverPositions.push(centerX - 42, y, z, centerX + 42, y, z);
    if (i < riverSteps) {
      const a = i * 2;
      riverIndices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const riverGeometry = new THREE.BufferGeometry();
  riverGeometry.setAttribute('position', new THREE.Float32BufferAttribute(riverPositions, 3));
  riverGeometry.setIndex(riverIndices);
  riverGeometry.computeVertexNormals();
  const river = new THREE.Mesh(riverGeometry, materials.water);
  river.material.side = THREE.DoubleSide;
  scene.add(river);
  function animateWater(time) {
    const attribute = riverGeometry.getAttribute('position');
    for (let i = 0; i < attribute.count; i++) {
      const x = attribute.getX(i), z = attribute.getZ(i);
      const centerX = 2500 + Math.sin(z * .00082) * 270 + Math.sin(z * .0021) * 55;
      const baseY = Math.max(2, heightAt(centerX, z) + .5);
      attribute.setY(i, baseY + Math.sin(z * .012 + time * 1.4) * .075 + Math.cos(x * .025 - time) * .045);
    }
    attribute.needsUpdate = true;
    riverGeometry.computeVertexNormals();
  }

  // Main airport: runway, taxiway, apron, terminal and hangars.
  const runway = { x: 384, z: 384, y: heightAt(384, 384), halfWidth: 34, halfLength: 325 };
  const airport = new THREE.Group();
  addBlock(airport, materials.concrete, 72, .35, 690, runway.x, runway.y + .05, runway.z);
  addBlock(airport, materials.road, 54, .7, 650, runway.x, runway.y + .42, runway.z);
  for (let z = -294; z <= 294; z += 34) addBlock(airport, materials.line, 1.4, .08, 18, runway.x, runway.y + .82, runway.z + z);
  for (const side of [-1, 1]) for (let z = -300; z <= 300; z += 42) {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.13, .2, 1.2, 8), new THREE.MeshBasicMaterial({ color: 0x9beaff }));
    lamp.position.set(runway.x + side * 32, runway.y + 1, runway.z + z);
    airport.add(lamp);
  }
  addBlock(airport, materials.concrete, 155, .28, 22, 540, runway.y + .2, 615);
  addBlock(airport, materials.concrete, 22, .28, 140, 470, runway.y + .2, 540);
  const terminalMat = new THREE.MeshStandardMaterial({ color: 0x9daeb4, roughness: .35, metalness: .15 });
  addBlock(airport, terminalMat, 110, 15, 44, 625, runway.y + 8, 205);
  addBlock(airport, materials.darkGlass, 103, 8, .25, 625, runway.y + 8, 182.8);
  addBlock(airport, materials.white, 116, 2, 49, 625, runway.y + 16.5, 205);
  for (let i = 0; i < 4; i++) {
    const hx = 525 + i * 49;
    addBlock(airport, materials.white, 38, 13, 34, hx, runway.y + 6.7, 300);
    addBlock(airport, materials.roof, 40, 1.8, 36, hx, runway.y + 14, 300);
    addCollider(hx, 300, 38, 34, runway.y, runway.y + 14);
  }
  addCollider(625, 205, 110, 44, runway.y, runway.y + 18, 'terminal');

  // Distinct airport control tower with glazed cab, roof deck and antenna.
  const tower = new THREE.Group();
  const towerX = 735, towerZ = 250, towerY = runway.y;
  addBlock(tower, materials.concrete, 19, 1.2, 19, towerX, towerY + .6, towerZ);
  addBlock(tower, materials.white, 8.5, 28, 8.5, towerX, towerY + 15.2, towerZ);
  addBlock(tower, materials.darkGlass, 16, 5.6, 16, towerX, towerY + 31.7, towerZ);
  addBlock(tower, materials.white, 18, .8, 18, towerX, towerY + 34.9, towerZ);
  addBlock(tower, materials.roof, 19, .8, 19, towerX, towerY + 35.7, towerZ);
  for (let side = 0; side < 4; side++) {
    const a = side * Math.PI / 2;
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(.08, .12, 5, 8), materials.concrete);
    antenna.position.set(towerX + Math.sin(a) * 5.5, towerY + 39, towerZ + Math.cos(a) * 5.5);
    tower.add(antenna);
  }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(.12, .16, 9, 8), materials.white);
  mast.position.set(towerX, towerY + 40.2, towerZ);
  tower.add(mast);
  addCollider(towerX, towerZ, 20, 20, towerY, towerY + 42, 'tower');
  airport.add(tower);
  scene.add(airport);

  // Roads are laid out once as connected routes, not re-created at every terrain tile.
  function addRoad(x1, z1, x2, z2, roadWidth = 12, markings = true) {
    const dx = x2 - x1, dz = z2 - z1, length = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    const y = heightAt(mx, mz) + .12;
    const road = new THREE.Mesh(new THREE.BoxGeometry(roadWidth, .3, length), materials.road);
    road.position.set(mx, y, mz);
    road.rotation.y = yaw;
    road.receiveShadow = true;
    scene.add(road);
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Mesh(new THREE.BoxGeometry(1.2, .22, length), materials.sidewalk);
      shoulder.position.set(mx + Math.cos(yaw) * side * (roadWidth / 2 + .65), y - .02, mz - Math.sin(yaw) * side * (roadWidth / 2 + .65));
      shoulder.rotation.y = yaw;
      scene.add(shoulder);
    }
    if (markings && length > 70) {
      for (let at = -length / 2 + 15; at < length / 2 - 8; at += 32) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(.22, .035, 10), materials.line);
        dash.position.set(mx + Math.sin(yaw) * at, y + .18, mz + Math.cos(yaw) * at);
        dash.rotation.y = yaw;
        scene.add(dash);
      }
    }
  }
  addRoad(-120, 250, 2450, 250, 16);
  addRoad(650, -520, 650, 1600, 13);
  addRoad(1150, -520, 1150, 1600, 14);
  addRoad(1650, -520, 1650, 1600, 13);
  addRoad(2150, -520, 2150, 1600, 12);
  addRoad(520, -180, 2320, -180, 11);
  addRoad(520, 700, 2320, 700, 11);
  addRoad(520, 1180, 2320, 1180, 11);
  addRoad(420, 760, 420, 1100, 9);
  addRoad(420, 760, 700, 760, 9);
  addRoad(1650, 1600, 1650, 2750, 10);
  addRoad(-1050, 780, -1050, 2100, 10);
  addRoad(-2100, 1200, 400, 1200, 10);

  // Railway, sleepers, station and platform.
  const railGroup = new THREE.Group();
  const railY = heightAt(1650, 0) + .9;
  for (const offset of [-1.25, 1.25]) {
    const railMesh = new THREE.Mesh(new THREE.BoxGeometry(.2, .24, 4950), new THREE.MeshStandardMaterial({ color: 0x929b9f, metalness: .72, roughness: .32 }));
    railMesh.position.set(1650 + offset, railY, 250);
    railGroup.add(railMesh);
  }
  const sleeperMaterial = materials.wood;
  const sleeperCount = 620;
  const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, .18, .8), sleeperMaterial, sleeperCount);
  for (let i = 0; i < sleeperCount; i++) {
    dummy.position.set(1650, railY - .15, -2200 + i * 8);
    dummy.updateMatrix();
    sleepers.setMatrixAt(i, dummy.matrix);
  }
  sleepers.instanceMatrix.needsUpdate = true;
  railGroup.add(sleepers);
  addBlock(railGroup, materials.concrete, 24, .45, 170, 1700, railY + .15, 1240);
  addBlock(railGroup, materials.white, 90, 8, 18, 1650, railY + 5.2, 1240);
  addBlock(railGroup, materials.roof, 100, 1.5, 25, 1650, railY + 9.8, 1240);
  addBlock(railGroup, materials.darkGlass, 86, 4.3, .25, 1650, railY + 5.3, 1229);
  addCollider(1650, 1240, 90, 18, railY, railY + 10, 'station');
  scene.add(railGroup);

  // Detailed mid-rise city: varied facades and rooflines, with no oversized block skyscrapers.


  const buildingRecords = [];
  const windowRecords = [];
  const bandRecords = [];
  const awningRecords = [];
  function makeBuilding(x, z, w, d, floors, seed) {
    const ground = heightAt(x, z);
    const floorH = 3.15;
    const h = floors * floorH;
    const colorIndex = Math.floor(hash(x, z, seed) * facadeColors.length);
    buildingRecords.push({ x, z, w, d, h, ground, floors, color: facadeColors[colorIndex], colorIndex });
    const columns = w > 19 ? 3 : 2;
    for (let floor = 0; floor < floors; floor++) {
      const y = ground + floor * floorH + 1.55;
      for (let c = 0; c < columns; c++) {
        const wx = x - w / 2 + (c + .5) * w / columns;
        windowRecords.push({ x: wx, y, z: z + d / 2 + .055, sx: Math.min(2.9, w / columns * .54), sy: 1.45, sz: .08 });
      }
      if (floor < floors - 1) bandRecords.push({ x, y: ground + floor * floorH + floorH, z: z + d / 2 + .045, sx: w, sy: .12, sz: .1 });
    }
    if (floors <= 2) awningRecords.push({ x, y: ground + 3.1, z: z + d / 2 + .8, sx: Math.min(w - 2, 9), sy: .45, sz: 1.8, color: [0x9b4938, 0x547b70, 0x324f69, 0xb27b43][Math.floor(hash(x, z, seed + 5) * 4)] });
    addCollider(x, z, w + 1.2, d + 1.2, ground, ground + h + 1, 'building');
  }
  const reserved = [{ x: 845, z: 520, r: 44 }, { x: 1035, z: 520, r: 40 }];
  for (let x = 575, ix = 0; x <= 2225; x += 88, ix++) {
    for (let z = -85, iz = 0; z <= 1285; z += 92, iz++) {
      if (Math.abs(x - 650) < 30 || Math.abs(x - 1150) < 30 || Math.abs(x - 1650) < 30 || Math.abs(x - 2150) < 30) continue;
      if (Math.abs(z + 180) < 28 || Math.abs(z - 250) < 28 || Math.abs(z - 700) < 28 || Math.abs(z - 1180) < 28) continue;
      if (reserved.some(p => Math.hypot(x - p.x, z - p.z) < p.r)) continue;
      const seed = Math.floor(hash(ix, iz, 88) * 10000);
      const floors = 2 + Math.floor(hash(ix, iz, 91) * 5);
      const w = 22 + hash(ix, iz, 92) * 14;
      const d = 22 + hash(ix, iz, 93) * 15;
      makeBuilding(x + (hash(ix, iz, 94) - .5) * 18, z + (hash(ix, iz, 95) - .5) * 15, w, d, floors, seed);
    }
  }

  // Every city building is its own model group with its own facade, windows, roof and details.
  const windowMat = new THREE.MeshStandardMaterial({ color: 0x34586a, roughness: .22, metalness: .18, emissive: 0x10232b, emissiveIntensity: .12 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xe5dfd1, roughness: .82 });
  const balconyMat = new THREE.MeshStandardMaterial({ color: 0x515c60, metalness: .55, roughness: .42 });
  const shopGlass = new THREE.MeshStandardMaterial({ color: 0x31596a, roughness: .18, metalness: .2 });
  for (let index = 0; index < buildingRecords.length; index++) {
    const b = buildingRecords[index];
    const root = new THREE.Group();
    root.position.set(b.x, b.ground, b.z);
    const model = new THREE.Group();
    root.add(model);
    const facade = facadeMaterials[b.colorIndex];
    const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), facade);
    body.position.y = b.h / 2;
    body.castShadow = true; body.receiveShadow = true; model.add(body);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.1, .55, b.d + 1.1), materials.concrete);
    plinth.position.y = .28; plinth.castShadow = true; model.add(plinth);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.4, .55, b.d + 1.4), materials.roof);
    roof.position.y = b.h + .28; roof.castShadow = true; model.add(roof);
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(b.w + .4, .75, .5), trimMat);
    parapet.position.set(0, b.h + .85, -b.d / 2 + .25); model.add(parapet);
    const columns = b.w > 25 ? 3 : 2;
    const windowGeometry = new THREE.BoxGeometry(Math.min(3.1, b.w / columns * .5), 1.5, .12);
    const windowInstances = new THREE.InstancedMesh(windowGeometry, windowMat, Math.max(1, b.floors * columns * 4));
    let wi = 0;
    const temp = new THREE.Object3D();
    for (let floor = 0; floor < b.floors; floor++) {
      const wy = floor * 3.15 + 1.65;
      for (let c = 0; c < columns; c++) {
        const wx = -b.w / 2 + (c + .5) * b.w / columns;
        for (const side of [-1, 1]) {
          temp.position.set(wx, wy, side * (b.d / 2 + .07));
          temp.updateMatrix(); windowInstances.setMatrixAt(wi++, temp.matrix);
          temp.position.set(side * (b.w / 2 + .07), wy, -b.d / 2 + (c + .5) * b.d / columns);
          temp.rotation.y = Math.PI / 2; temp.updateMatrix(); windowInstances.setMatrixAt(wi++, temp.matrix);
          temp.rotation.y = 0;
        }
      }
      const belt = new THREE.Mesh(new THREE.BoxGeometry(b.w + .25, .12, b.d + .25), trimMat);
      belt.position.y = (floor + 1) * 3.15; model.add(belt);
    }
    windowInstances.count = wi;
    windowInstances.instanceMatrix.needsUpdate = true;
    model.add(windowInstances);
    if (b.floors <= 3) {
      const awning = new THREE.Mesh(new THREE.BoxGeometry(Math.min(b.w - 2, 10), .42, 1.8),
        new THREE.MeshStandardMaterial({ color: [0x9b4938, 0x547b70, 0x324f69, 0xb27b43][index % 4], roughness: .8 }));
      awning.position.set(0, 3.35, b.d / 2 + .8); model.add(awning);
      const shopfront = new THREE.Mesh(new THREE.BoxGeometry(b.w * .58, 2.15, .12), shopGlass);
      shopfront.position.set(0, 1.65, b.d / 2 + .065); model.add(shopfront);
    }
    const rooftop = new THREE.Mesh(new THREE.BoxGeometry(b.w * .24, 1.2, b.d * .2), materials.concrete);
    rooftop.position.set(b.w * .22, b.h + .95, -b.d * .2); model.add(rooftop);
    scene.add(root);
    const catalog = b.floors >= 6
      ? ['apartmentTall', 'apartmentBlock', 'officeTower']
      : b.floors >= 4
        ? ['apartmentBlock', 'officeTower', 'hotel']
        : ['shopCorner', 'shopFront', 'restaurant', 'houseMedium', 'houseTerrace'];
    const asset = catalog[index % catalog.length];
    buildingSlots.push({
      group: root, fallback: model, asset,
      x: b.x, z: b.z, ground: b.ground,
      width: b.w + 1, depth: b.d + 1, maxHeight: Math.max(12, b.h * 1.55),
      rotation: 0
    });
  }

  // Houses, garden fences and small rural clusters make the edge of town feel inhabited.
  const housePlots = [
    [-450, 470], [-620, 620], [-820, 420], [-430, 930], [-700, 1030], [-1300, 720],
    [-1450, 930], [-1700, 680], [2600, 800], [2820, 970], [3000, 680], [2750, 1280],
    [2350, 1850], [2050, 2100], [-1850, 1800], [-1550, 2050], [-1250, 1830]
  ];
  for (let i = 0; i < housePlots.length; i++) {
    const [x, z] = housePlots[i], g = new THREE.Group(), root = new THREE.Group(), y = heightAt(x, z);
    root.position.set(x, y, z);
    root.add(g);
    const body = facadeMaterials[i % facadeMaterials.length];
    addBlock(g, body, 15, 6.6, 12, 0, 3.3, 0);
    addBlock(g, materials.white, 16, .3, 13, 0, .3, 0);
    const roof1 = addBlock(g, materials.roof, 8.5, .45, 14.5, -2.2, 7.2, 0, 0);
    const roof2 = addBlock(g, materials.roof, 8.5, .45, 14.5, 2.2, 7.2, 0, 0);
    roof1.rotation.z = -.48; roof2.rotation.z = .48;
    addBlock(g, materials.darkGlass, 2.1, 1.8, .12, -3.8, 3.9, 6.08);
    addBlock(g, materials.darkGlass, 2.1, 1.8, .12, 3.8, 3.9, 6.08);
    addBlock(g, materials.wood, 1.8, 2.6, .18, 0, 1.4, 6.1);
    scene.add(root);
    buildingSlots.push({
      group: root, fallback: g, asset: ['houseSimple', 'houseMedium', 'townhouse', 'houseTerrace'][i % 4],
      x, z, ground: y, width: 18, depth: 15, maxHeight: 15, rotation: 0
    });
    addCollider(x, z, 16, 13, y, y + 8, 'house');
    // Small fenced gardens: separate posts are intentionally placed around each home.
    for (let p = -8; p <= 8; p += 2.7) {
      addBlock(scene, materials.wood, .12, .9, .12, x + p, y + .45, z + 9);
    }
    addBlock(scene, materials.wood, 16, .12, .12, x, y + .6, z + 9);
  }

  // Forest regions are seeded with individual tree placements, not a pasted forest model.
  const treeRecords = [];
  const forestRegions = [
    { minX: -3300, maxX: -1700, minZ: -2600, maxZ: 550, spacing: 92 },
    { minX: 2250, maxX: 3250, minZ: -2600, maxZ: 450, spacing: 90 },
    { minX: -3150, maxX: -1700, minZ: 1950, maxZ: 3250, spacing: 94 },
    { minX: 2200, maxX: 3320, minZ: 1900, maxZ: 3250, spacing: 92 }
  ];
  for (let r = 0; r < forestRegions.length; r++) {
    const region = forestRegions[r];
    for (let z = region.minZ; z < region.maxZ; z += region.spacing) {
      for (let x = region.minX; x < region.maxX; x += region.spacing) {
        const seed = hash(Math.floor(x / 20), Math.floor(z / 20), r + 300);
        if (seed < .12) continue;
        const tx = x + (hash(Math.floor(x / 20), Math.floor(z / 20), r + 301) - .5) * 34;
        const tz = z + (hash(Math.floor(x / 20), Math.floor(z / 20), r + 302) - .5) * 34;
        const scale = 4.8 + hash(Math.floor(x / 20), Math.floor(z / 20), r + 303) * 2.7;
        const pine = hash(Math.floor(x / 20), Math.floor(z / 20), r + 304) > .48;
        treeRecords.push({ x: tx, z: tz, scale, pine, tint: hash(Math.floor(x / 20), Math.floor(z / 20), r + 305) });
      }
    }
  }
  for (let x = 470; x <= 2250; x += 74) {
    for (const z of [-75, 765]) treeRecords.push({ x, z, scale: 6 + hash(x, z, 4) * 2.2, pine: false, tint: hash(x, z, 5) });
  }
  for (let z = -100; z <= 1100; z += 72) {
    for (const x of [560, 2240]) treeRecords.push({ x, z, scale: 6.5, pine: false, tint: hash(x, z, 6) });
  }

  const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x59402c, roughness: 1 });
  const treeLeafMats = [
    new THREE.MeshStandardMaterial({ color: 0x355d39, roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: 0x476d3c, roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: 0x557747, roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: 0x31543a, roughness: 1 })
  ];
  const trunkGeometry = new THREE.CylinderGeometry(.22, .42, 1, 8);
  const canopyGeometry = new THREE.IcosahedronGeometry(1, 1);
  const pineGeometry = new THREE.ConeGeometry(1, 1, 9);
  function createTreeFallback(tree) {
    const root = new THREE.Group();
    const s = tree.scale;
    const trunk = new THREE.Mesh(trunkGeometry, treeTrunkMat);
    trunk.position.y = s * .55;
    trunk.scale.set(s * .12, s * 1.1, s * .12);
    trunk.castShadow = true;
    root.add(trunk);
    if (tree.pine) {
      for (let tier = 0; tier < 4; tier++) {
        const cone = new THREE.Mesh(pineGeometry, treeLeafMats[(tier + 3) % treeLeafMats.length]);
        cone.position.y = s * (.65 + tier * .29);
        cone.scale.set(s * (.58 - tier * .09), s * .58, s * (.58 - tier * .09));
        cone.castShadow = true;
        root.add(cone);
      }
    } else {
      const branchGeometry = new THREE.CylinderGeometry(.07, .13, s * .64, 6);
      for (let branch = 0; branch < 4; branch++) {
        const angle = branch * Math.PI / 2 + tree.tint;
        const limb = new THREE.Mesh(branchGeometry, treeTrunkMat);
        limb.position.set(Math.cos(angle) * s * .22, s * .76, Math.sin(angle) * s * .22);
        limb.rotation.z = Math.cos(angle) * -.55;
        limb.rotation.x = Math.sin(angle) * .55;
        root.add(limb);
      }
      const offsets = [[0, 1.18, 0], [-.3, .98, .16], [.3, 1.02, -.14], [.08, 1.38, .2]];
      for (let i = 0; i < offsets.length; i++) {
        const [ox, oy, oz] = offsets[i];
        const crown = new THREE.Mesh(canopyGeometry, treeLeafMats[(i + Math.floor(tree.tint * 4)) % treeLeafMats.length]);
        crown.position.set(ox * s, oy * s, oz * s);
        crown.scale.set(s * (.38 + (i % 2) * .06), s * (.32 + (i % 3) * .03), s * (.38 + (i % 2) * .04));
        crown.castShadow = true;
        root.add(crown);
      }
    }
    return root;
  }
  for (const tree of treeRecords) {
    const y = heightAt(tree.x, tree.z);
    const root = new THREE.Group();
    root.position.set(tree.x, y, tree.z);
    const fallback = createTreeFallback(tree);
    root.add(fallback);
    scene.add(root);
    treeSlots.push({
      group: root, fallback, asset: tree.pine ? 'treePine' : 'treeBroad',
      x: tree.x, z: tree.z, ground: y, height: tree.scale * 2.5,
      rotation: tree.tint * Math.PI * 2
    });
    treeColliders.push({ x: tree.x, z: tree.z, radius: tree.scale * .22 });
  }

  // Open meadows, a planted field and a town park give the map readable landmarks.
  const fieldMat = new THREE.MeshStandardMaterial({ color: 0xb39c50, roughness: 1 });
  const field = new THREE.Group();
  const fieldX = -1250, fieldZ = 1350, fieldY = heightAt(fieldX, fieldZ);
  for (let row = 0; row < 24; row++) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(1.25, .6, 520), fieldMat);
    line.position.set(fieldX - 260 + row * 22, fieldY + .3, fieldZ);
    field.add(line);
  }
  scene.add(field);
  const park = new THREE.Group();
  const parkX = 1280, parkZ = -420, parkY = heightAt(parkX, parkZ);
  park.position.set(parkX, parkY, parkZ);
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xb5b0a2, roughness: .95 });
  const pathCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-125, .18, -70),
    new THREE.Vector3(-68, .18, -20),
    new THREE.Vector3(0, .18, 8),
    new THREE.Vector3(76, .18, 30),
    new THREE.Vector3(122, .18, 80)
  ]);
  const pathMesh = new THREE.Mesh(new THREE.TubeGeometry(pathCurve, 64, 2.1, 7, false), pathMat);
  pathMesh.receiveShadow = true;
  park.add(pathMesh);
  const crossPath = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(-92, .17, 74),
      new THREE.Vector3(-38, .17, 32),
      new THREE.Vector3(12, .17, 4),
      new THREE.Vector3(54, .17, -48)
    ]), 44, 1.6, 7, false), pathMat
  );
  crossPath.receiveShadow = true;
  park.add(crossPath);

  const benchWood = new THREE.MeshStandardMaterial({ color: 0x77543a, roughness: .9 });
  const benchMetal = new THREE.MeshStandardMaterial({ color: 0x303b40, metalness: .5, roughness: .45 });
  for (let i = 0; i < 6; i++) {
    const bench = new THREE.Group();
    for (let slat = 0; slat < 4; slat++) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(3.2, .14, .22), benchWood);
      seat.position.set(0, .72, -.42 + slat * .26);
      seat.castShadow = true;
      bench.add(seat);
    }
    for (const x of [-1.25, 1.25]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(.14, .72, .82), benchMetal);
      leg.position.set(x, .36, 0);
      bench.add(leg);
      const back = new THREE.Mesh(new THREE.BoxGeometry(.14, 1.0, .12), benchMetal);
      back.position.set(x, 1.05, -.48);
      bench.add(back);
    }
    for (let slat = 0; slat < 4; slat++) {
      const backSlat = new THREE.Mesh(new THREE.BoxGeometry(3.2, .16, .15), benchWood);
      backSlat.position.set(0, .96 + slat * .2, -.51);
      bench.add(backSlat);
    }
    bench.position.set(-94 + (i % 3) * 92, .18, -58 + Math.floor(i / 3) * 112);
    bench.rotation.y = (i % 2 ? Math.PI / 2 : 0);
    park.add(bench);
  }
  const flowerColors = [0xe8c86b, 0xd88784, 0x9caedd, 0xf0e4ce];
  for (let i = 0; i < 28; i++) {
    const flower = new THREE.Mesh(
      new THREE.SphereGeometry(.22 + (i % 3) * .04, 8, 6),
      new THREE.MeshStandardMaterial({ color: flowerColors[i % flowerColors.length], roughness: .9 })
    );
    flower.position.set(-105 + (i % 7) * 32, .55, -82 + Math.floor(i / 7) * 54);
    park.add(flower);
  }
  scene.add(park);

  const carSpawns = [
    { x: 790, z: 680, yaw: -Math.PI / 2 },
    { x: 1070, z: 680, yaw: -Math.PI / 2 },
    { x: 1470, z: 680, yaw: -Math.PI / 2 },
    { x: 1875, z: 680, yaw: -Math.PI / 2 },
    { x: 1760, z: 1160, yaw: -Math.PI / 2 },
    { x: 490, z: 720, yaw: 0 }
  ];

  return { bounds, solids, treeColliders, buildingSlots, treeSlots, carSpawns, runway, heightAt, waterAt, animateWater };
}
