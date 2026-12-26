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
