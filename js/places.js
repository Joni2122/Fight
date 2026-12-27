const material = (THREE, color, roughness = .8, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

function addBox(THREE, parent, color, size, position, materialOptions = {}) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(size[0], size[1], size[2]),
    material(THREE, color, materialOptions.roughness ?? .8, materialOptions.metalness ?? 0)
  );
  mesh.position.set(...position);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addCylinder(THREE, parent, color, radiusTop, radiusBottom, height, position, sides = 10) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, sides),
    material(THREE, color, .86)
  );
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function addTextSign(THREE, parent, text, position, color = '#fff4d8') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#542a1c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#e6b86c';
  ctx.lineWidth = 8;
  ctx.strokeRect(7, 7, canvas.width - 14, canvas.height - 14);
  ctx.fillStyle = color;
  ctx.font = 'bold 62px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 1.8),
    new THREE.MeshBasicMaterial({ map: texture })
  );
  sign.position.set(...position);
  parent.add(sign);
  return sign;
}

export function createBakery(THREE, x, y, z) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const wall = 0xead8b8;
  const floor = 0x9a8b76;
  addBox(THREE, group, floor, [16, .3, 13], [0, .15, 0]);
  addBox(THREE, group, wall, [.35, 5.8, 13], [-7.8, 3.05, 0]);
  addBox(THREE, group, wall, [.35, 5.8, 13], [7.8, 3.05, 0]);
  addBox(THREE, group, wall, [16, 5.8, .35], [0, 3.05, -6.3]);
  addBox(THREE, group, wall, [5.1, 5.8, .35], [-5.45, 3.05, 6.3]);
  addBox(THREE, group, wall, [5.1, 5.8, .35], [5.45, 3.05, 6.3]);

  addBox(THREE, group, 0x6a3324, [16.8, .45, 13.8], [0, 6.05, 0], { roughness: .92 });
  addBox(THREE, group, 0x6a3324, [16.8, .3, 13.8], [0, 6.32, 0]);
  addBox(THREE, group, 0x56372b, [16.2, .22, .28], [0, 5.6, 6.47]);

  const glass = new THREE.MeshStandardMaterial({
    color: 0x9ed8e2, roughness: .18, metalness: .08,
    transparent: true, opacity: .48
  });
  const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.5, .12), glass);
  frontGlass.position.set(-5.4, 3.15, 6.52);
  group.add(frontGlass);
  const rightGlass = frontGlass.clone();
  rightGlass.position.x = 5.4;
  group.add(rightGlass);

  // Striped storefront awning and warm bakery sign.
  const awningColors = [0xb74432, 0xf3e7d4];
  for (let i = 0; i < 10; i++) {
    addBox(THREE, group, awningColors[i % 2], [1.65, .18, 1.6], [-7.25 + i * 1.62, 5.0, 6.9]);
  }
  addBox(THREE, group, 0xf1dfbc, [8.2, .12, .15], [0, 4.85, 7.72]);
  addTextSign(THREE, group, 'BÄCKEREI', [0, 5.25, 6.58]);

  // Door pivots at the left edge so it can swing open visibly.
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-1.25, 0, 6.42);
  group.add(doorPivot);
  const door = addBox(THREE, doorPivot, 0x68432e, [2.4, 2.7, .16], [1.2, 1.35, 0]);
  const doorWindow = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.08, .04), glass);
  doorWindow.position.set(1.2, 1.75, .11);
  doorPivot.add(doorWindow);
  addBox(THREE, doorPivot, 0xc49b61, [2.35, .1, .2], [1.2, .18, .16]);

  // Interior lights and furnishings.
  const warm = new THREE.PointLight(0xffcf91, 24, 23, 2);
  warm.position.set(0, 4.6, 0);
  group.add(warm);
  addBox(THREE, group, 0x70462c, [6.8, 1.15, 1.25], [0, .9, -.9]);
  addBox(THREE, group, 0xd9c7a6, [6.7, .8, 1.2], [0, 1.85, -.9]);
  addBox(THREE, group, 0x5d4636, [6.5, .12, 1.05], [0, 2.35, -.9]);
  addBox(THREE, group, 0x8c6540, [1.8, 2.8, .75], [-6.65, 1.5, -1.5]);
  addBox(THREE, group, 0x8c6540, [1.8, 2.8, .75], [6.65, 1.5, -1.5]);

  const breadColors = [0xc98b45, 0xd7a45e, 0xb87939, 0xe4be7c];
  for (let i = 0; i < 13; i++) {
    const bread = new THREE.Mesh(
      new THREE.SphereGeometry(.22 + (i % 3) * .035, 9, 7),
      material(THREE, breadColors[i % breadColors.length], .95)
    );
    bread.scale.set(1.35, .72, .9);
    bread.position.set(-2.7 + (i % 7) * .88, 2.58, -1.22 + Math.floor(i / 7) * .48);
    group.add(bread);
  }
  for (let i = 0; i < 5; i++) {
    const cake = new THREE.Mesh(
      new THREE.CylinderGeometry(.3, .3, .24, 12),
      material(THREE, [0xf3d8b7, 0x9b4537, 0xf0c7d0][i % 3], .6)
    );
    cake.position.set(-2.2 + i * 1.05, 2.53, -.55);
    group.add(cake);
  }

  // Floor tiles and a rear oven wall make the room readable at walking height.
  for (let ix = 0; ix < 8; ix++) {
    for (let iz = 0; iz < 6; iz++) {
      if ((ix + iz) % 2 === 0) {
        addBox(THREE, group, 0xb7a58d, [1.9, .025, 1.9], [-7 + ix * 2, .31, -5.3 + iz * 1.65]);
      }
    }
  }
  addBox(THREE, group, 0x633f2c, [2.3, 2.2, .6], [5.6, 1.4, -5.5]);
  addCylinder(THREE, group, 0x252326, .65, .65, .16, [5.6, 1.25, -5.13], 18);

  return {
    kind: 'bakery', name: 'Bäckerei', group, doorPivot, doorOpen: false,
    doorPosition: new THREE.Vector3(x, y, z + 7.5),
    outsidePosition: new THREE.Vector3(x, y, z + 9.5),
    insidePosition: new THREE.Vector3(x, y + .24, z + 3.8),
    bounds: { minX: x - 7.3, maxX: x + 7.3, minZ: z - 5.8, maxZ: z + 5.7 }
  };
}

export function createHome(THREE, x, y, z) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  addBox(THREE, group, 0x967f6b, [13, .25, 11], [0, .12, 0]);
  addBox(THREE, group, 0xe1c7a2, [.32, 4.2, 11], [-6.3, 2.25, 0]);
  addBox(THREE, group, 0xe1c7a2, [.32, 4.2, 11], [6.3, 2.25, 0]);
  addBox(THREE, group, 0xe1c7a2, [13, 4.2, .32], [0, 2.25, -5.3]);
  addBox(THREE, group, 0xe1c7a2, [4.1, 4.2, .32], [-4.45, 2.25, 5.3]);
  addBox(THREE, group, 0xe1c7a2, [4.1, 4.2, .32], [4.45, 2.25, 5.3]);
  addBox(THREE, group, 0x744c37, [13.8, .42, 11.8], [0, 4.5, 0]);
  addBox(THREE, group, 0x744c37, [13.8, .22, 11.8], [0, 4.75, 0]);
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-1.1, 0, 5.35);
  group.add(doorPivot);
  addBox(THREE, doorPivot, 0x5a3929, [2.2, 2.6, .16], [1.1, 1.3, 0]);
  addBox(THREE, group, 0x725542, [5.4, .9, 1.2], [-2.8, .75, -1.4]);
  addBox(THREE, group, 0x8d755b, [2.2, .8, 1.2], [-2.8, 1.6, -1.4]);
  addBox(THREE, group, 0x7d8f9b, [2.7, 1.6, .12], [4.3, 2.25, -4.95]);
  addBox(THREE, group, 0x76513a, [3.3, .85, 1.7], [3.4, .75, 2.5]);
  addBox(THREE, group, 0x5b4538, [1.4, .18, 1.4], [3.4, 1.25, 2.5]);
  addBox(THREE, group, 0x9d8b70, [2.1, .14, 1.3], [0, .55, 3.2]);
  const light = new THREE.PointLight(0xffd5a1, 13, 18, 2);
  light.position.set(0, 3.1, 0);
  group.add(light);

  return {
    kind: 'home', name: 'Haus', group, doorPivot, doorOpen: false,
    doorPosition: new THREE.Vector3(x, y, z + 6.3),
    outsidePosition: new THREE.Vector3(x, y, z + 8.2),
    insidePosition: new THREE.Vector3(x, y + .185, z + 3.0),
    bounds: { minX: x - 5.8, maxX: x + 5.8, minZ: z - 4.8, maxZ: z + 4.7 }
  };
}


// Reusable enterable building interiors for the hand-placed city lots.
export function createBuildingInterior(THREE, building) {
  const { x, z, ground, width, depth, kind, name, exterior } = building;
  const group = new THREE.Group();
  group.position.set(x, ground, z);
  group.visible = false;

  const wallColor = kind === 'shop' ? 0xe6dfcf : kind === 'cafe' ? 0xe2d2b7 : kind === 'office' ? 0xd7dce0 : 0xe3d7c6;
  const wallMat = material(THREE, wallColor, .9);
  const floorMat = material(THREE, kind === 'shop' ? 0xaaa79c : 0x887f70, .92);
  const trimMat = material(THREE, 0x5d4635, .82);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x477387, roughness: .2, metalness: .12 });
  const w = Math.max(12, Math.min(20, width - 4));
  const d = Math.max(12, Math.min(20, depth - 4));
  const wallH = 4.2;

  addBox(THREE, group, 0x000000, [w, .28, d], [0, .14, 0], { roughness: .92 });
  const floor = group.children[group.children.length - 1];
  floor.material = floorMat;
  addBox(THREE, group, wallColor, [.22, wallH, d], [-w / 2, wallH / 2, 0]);
  addBox(THREE, group, wallColor, [.22, wallH, d], [w / 2, wallH / 2, 0]);
  addBox(THREE, group, wallColor, [w, wallH, .22], [0, wallH / 2, -d / 2]);
  addBox(THREE, group, wallColor, [(w - 2.2) / 2, wallH, .22], [-(w + 2.2) / 4, wallH / 2, d / 2]);
  addBox(THREE, group, wallColor, [(w - 2.2) / 2, wallH, .22], [(w + 2.2) / 4, wallH / 2, d / 2]);
  addBox(THREE, group, 0x493a30, [w, .22, d], [0, wallH, 0]);

  const lamp = new THREE.PointLight(0xffdfb5, 24, 28, 2);
  lamp.position.set(0, 3.7, 0);
  group.add(lamp);

  const addFurniture = (color, size, pos, roughness = .82) =>
    addBox(THREE, group, color, size, pos, { roughness });
  if (kind === 'shop') {
    addFurniture(0x664c39, [w * .72, 1.05, 1.2], [0, .8, -d * .28]);
    addFurniture(0xe4d8c0, [w * .7, .12, 1.12], [0, 1.38, -d * .28]);
    for (let side of [-1, 1]) {
      for (let row = 0; row < 3; row++) {
        const shelf = addFurniture(0x77583e, [1.2, 2.4, d * .48], [side * (w * .34), 1.25, -d * .12 + row * .12]);
        shelf.castShadow = true;
        for (let item = 0; item < 7; item++) {
          const product = new THREE.Mesh(new THREE.BoxGeometry(.4, .45, .34),
            material(THREE, [0xb85d47, 0xd8b36b, 0x6d8b72, 0x547b9a][(item + row) % 4], .7));
          product.position.set(side * (w * .34), .65 + Math.floor(item / 4) * .9, -d * .3 + (item % 4) * 1.1);
          group.add(product);
        }
      }
    }
    addFurniture(0x33404a, [3.8, 2.4, .25], [0, 1.25, d * .37]);
    addFurniture(0x394d5d, [3.2, .5, .2], [0, 2.7, d * .37]);
  } else if (kind === 'cafe') {
    addFurniture(0x654a36, [w * .42, 1, 1.1], [0, .8, -d * .3]);
    addFurniture(0xddd0b6, [w * .4, .12, 1], [0, 1.36, -d * .3]);
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        const tx = (col ? 1 : -1) * w * .23;
        const tz = (row ? .18 : -.12) * d;
        addFurniture(0x76513a, [2.4, .18, 1.7], [tx, .9, tz]);
        for (const side of [-1, 1]) {
          addFurniture(0x39434a, [.22, .9, .22], [tx + side * 1.15, .48, tz]);
          addFurniture(0x39434a, [.22, .9, .22], [tx, .48, tz + side * .78]);
        }
      }
    }
  } else if (kind === 'office') {
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 3; col++) {
        const xPos = -w * .28 + col * w * .28;
        const zPos = -d * .22 + row * d * .4;
        addFurniture(0x775a42, [3.6, .18, 1.7], [xPos, .9, zPos]);
        addFurniture(0x283641, [1.25, .85, .12], [xPos, 1.42, zPos - .42]);
        addFurniture(0x46525b, [1.2, .16, 1.2], [xPos, .48, zPos + 1.4]);
      }
    }
    addFurniture(0x9ca5a6, [w * .85, .45, .5], [0, 2.3, -d * .43]);
  } else {
    addFurniture(0x73513a, [5.4, .95, 1.45], [-w * .22, .82, -d * .2]);
    addFurniture(0xa6a09a, [3.3, .7, .14], [w * .28, 1.3, -d * .43]);
    addFurniture(0x6d4d36, [4.5, .3, 3.1], [w * .22, .32, d * .22]);
    addFurniture(0x9c9b93, [4.1, .14, 2.8], [w * .22, .56, d * .22]);
    addFurniture(0x76543b, [3.4, .16, 1.5], [-w * .25, .7, d * .36]);
    addFurniture(0xe1dfd5, [3.1, .18, 1.2], [w * .2, .85, -d * .02]);
    if (kind === 'apartment') {
      addFurniture(0x5c4839, [4.4, .6, 2.2], [-w * .28, .55, -d * .4]);
      addFurniture(0xdacdb9, [4.2, .12, 2], [-w * .28, .9, -d * .4]);
    }
  }

  // Distinct entrance door attached to the exterior model; the room itself stays hidden until entered.
  const doorPivot = new THREE.Group();
  doorPivot.position.set(0, 0, depth / 2 + .12);
  exterior.add(doorPivot);
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.8, .16), trimMat);
  door.position.set(0, 1.4, 0);
  door.castShadow = true;
  doorPivot.add(door);
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(.8, 1.05, .035), glassMat);
  doorGlass.position.set(0, 1.9, .1);
  doorPivot.add(doorGlass);

  return {
    kind, name, group, exterior, hideExterior: true, doorPivot, doorOpen: false,
    doorPosition: new THREE.Vector3(x, ground, z + depth / 2 + 1.4),
    outsidePosition: new THREE.Vector3(x, ground - .06, z + depth / 2 + 3.2),
    insidePosition: new THREE.Vector3(x, ground + .02, z + depth / 2 - 3.6),
    bounds: { minX: x - w / 2 + .55, maxX: x + w / 2 - .55, minZ: z - d / 2 + .55, maxZ: z + d / 2 - .55 }
  };
}
