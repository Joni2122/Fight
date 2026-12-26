export function createWalker(THREE) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const skin = new THREE.MeshStandardMaterial({ color: 0xd7a47e, roughness: 0.86 });
  const shirt = new THREE.MeshStandardMaterial({ color: 0x315e86, roughness: 0.8 });
  const trousers = new THREE.MeshStandardMaterial({ color: 0x273746, roughness: 0.9 });
  const shoes = new THREE.MeshStandardMaterial({ color: 0x20262d, roughness: 0.75 });
  const hair = new THREE.MeshStandardMaterial({ color: 0x43332a, roughness: 1 });
  const make = (geometry, material, parent, position, scale) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    if (scale) mesh.scale.set(...scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  make(new THREE.CylinderGeometry(.24, .3, .72, 10), shirt, body, [0, 1.12, 0]);
  make(new THREE.SphereGeometry(.27, 12, 10), shirt, body, [0, 1.48, 0], [1, .32, .9]);
  make(new THREE.SphereGeometry(.19, 14, 12), skin, body, [0, 1.78, 0]);
  make(new THREE.SphereGeometry(.195, 12, 8, 0, Math.PI * 2, 0, Math.PI * .48), hair, body, [0, 1.84, 0]);

  const legs = [];
  const arms = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * .13, .82, 0);
    make(new THREE.CylinderGeometry(.105, .09, .68, 8), trousers, leg, [0, -.34, 0]);
    make(new THREE.BoxGeometry(.2, .14, .36), shoes, leg, [0, -.69, -.08]);
    body.add(leg);
    legs.push(leg);

    const arm = new THREE.Group();
    arm.position.set(side * .31, 1.39, 0);
    make(new THREE.CylinderGeometry(.075, .085, .61, 8), shirt, arm, [0, -.29, 0]);
    make(new THREE.SphereGeometry(.085, 8, 6), skin, arm, [0, -.62, 0]);
    body.add(arm);
    arms.push(arm);
  }

  return {
    group: root,
    update(dt, moveSpeed, time) {
      const moving = moveSpeed > .15;
      const phase = time * (moveSpeed > 4.5 ? 10 : 7);
      const swing = moving ? Math.sin(phase) * Math.min(1, moveSpeed / 3.8) : 0;
      legs[0].rotation.x = swing * .72;
      legs[1].rotation.x = -swing * .72;
      arms[0].rotation.x = -swing * .62;
      arms[1].rotation.x = swing * .62;
      body.position.y = moving ? Math.abs(Math.sin(phase * 2)) * .035 : 0;
    }
  };
}
