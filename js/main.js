import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.161.0/examples/jsm/loaders/GLTFLoader.js';
import { createWalker } from './character.js';
import { createBakery, createHome } from './places.js';
import { createHandcraftedWorld } from './world-map.js?v=skybound-world-overhaul-2';
import { installWorldModels } from './world-assets.js?v=skybound-world-overhaul-2';

const $ = (selector) => document.querySelector(selector);
const canvas = $('#gameCanvas');
const status = $('#worldStatus');
const message = $('#interactionMessage');
const loader = new GLTFLoader();

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fc8df);
scene.fog = new THREE.Fog(0x9fc8df, 1700, 8500);

const camera = new THREE.PerspectiveCamera(67, innerWidth / innerHeight, .1, 14000);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;

scene.add(new THREE.HemisphereLight(0xe4f2ff, 0x586348, 1.8));
const sun = new THREE.DirectionalLight(0xffedce, 2.2);
sun.position.set(-900, 1450, 650);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -3800;
sun.shadow.camera.right = 3800;
sun.shadow.camera.top = 3800;
sun.shadow.camera.bottom = -3800;
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 6000;
sun.shadow.bias = -.00015;
scene.add(sun);

const world = createHandcraftedWorld(THREE, scene);
const aircraftRoot = new THREE.Group();
scene.add(aircraftRoot);

function makeFallbackAircraft() {
  const group = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0xc3d0d5, metalness: .62, roughness: .3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x35434d, metalness: .3, roughness: .45 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x4ca8c6, metalness: .35, roughness: .12 });
  const add = (geometry, material, position, rotation = [0, 0, 0], scale = [1, 1, 1]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.rotation.set(...rotation);
    mesh.scale.set(...scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  add(new THREE.CylinderGeometry(.7, .85, 23, 16), metal, [0, 0, 0], [Math.PI / 2, 0, 0]);
  add(new THREE.ConeGeometry(.7, 5, 16), metal, [0, 0, -14], [-Math.PI / 2, 0, 0]);
  add(new THREE.BoxGeometry(31, .55, 5.2), metal, [0, -.2, 1.5]);
  add(new THREE.BoxGeometry(8, .35, 3.4), metal, [0, .05, 8]);
  add(new THREE.BoxGeometry(3.2, 3.8, .35), metal, [-3.6, 2, 8], [0, 0, -.08]);
  add(new THREE.BoxGeometry(3.2, 3.8, .35), metal, [3.6, 2, 8], [0, 0, .08]);
  add(new THREE.SphereGeometry(1.05, 16, 10), glass, [0, .8, -4], [0, 0, 0], [.9, .55, 2.2]);
  for (const x of [-2.4, 2.4]) add(new THREE.CylinderGeometry(.35, .45, 7, 12), dark, [x, -.55, 5], [Math.PI / 2, 0, 0]);
  return group;
}

let selectedAircraft = 'A320';
let aircraftModels = { a320: null, b737: null };
let engineFanGroups = [];
const fallbackAircraft = makeFallbackAircraft();
aircraftRoot.add(fallbackAircraft);

function fitAircraft(source) {
  engineFanGroups = [];
  const model = source.clone(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const length = Math.max(size.x, size.z);
  model.scale.setScalar(length > 0 ? 34 / length : 1);
  const fitted = new THREE.Box3().setFromObject(model);
  model.position.y -= fitted.min.y;
  // Keep the model's nose aligned with the simulator's forward axis (-Z).
  model.rotation.y = Math.PI / 2;
  model.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
      if (object.material) object.material.side = THREE.FrontSide;
    }
  });
  const fanMetal = new THREE.MeshStandardMaterial({ color: 0x9ca8ad, metalness: .82, roughness: .28 });
  const fanDark = new THREE.MeshStandardMaterial({ color: 0x222a2e, metalness: .42, roughness: .48 });
  for (const side of [-1, 1]) {
    const rotor = new THREE.Group();
    rotor.position.set(.9, -1.65, side * 7.1);
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.13, .11, 8, 24), fanMetal);
    outerRing.rotation.y = Math.PI / 2;
    rotor.add(outerRing);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(.28, .28, .18, 18), fanMetal);
    hub.rotation.z = -Math.PI / 2;
    rotor.add(hub);
    const blades = new THREE.Group();
    for (let i = 0; i < 10; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(.09, .16, 1.05), fanMetal);
      blade.position.z = .55;
      blade.rotation.x = i / 10 * Math.PI * 2;
      blades.add(blade);
    }
    rotor.add(blades);
    const backing = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, .12, 24), fanDark);
    backing.rotation.z = -Math.PI / 2;
    backing.position.x = -.06;
    rotor.add(backing);
    engineFanGroups.push(blades);
    model.add(rotor);
  }
  return model;
}

function selectAircraft(name) {
  selectedAircraft = name;
  const source = name === 'B737' ? aircraftModels.b737 : aircraftModels.a320;
  aircraftRoot.clear();
  aircraftRoot.add(source ? fitAircraft(source) : makeFallbackAircraft());
  const planeStatus = $('#planeStatus');
  if (planeStatus) planeStatus.textContent = name;
}

async function loadAircraft() {
  const files = {
    a320: 'https://raw.githubusercontent.com/amvlab/aircraft-models/main/models/A320_nologo.glb',
    b737: 'https://raw.githubusercontent.com/amvlab/aircraft-models/main/models/B737_nologo.glb'
  };
  await Promise.all(Object.entries(files).map(async ([name, url]) => {
    try {
      const gltf = await loader.loadAsync(url);
      aircraftModels[name] = gltf.scene;
      if (name === selectedAircraft.toLowerCase()) selectAircraft(selectedAircraft);
    } catch (error) {
      console.warn('Flugzeugmodell nicht geladen:', name, error);
    }
  }));
  if (status) status.textContent = 'KARTE BEREIT · ' + (aircraftModels.a320 ? 'A320-MODELL GELADEN' : 'ERSATZMODELL AKTIV');
}

const walker = createWalker(THREE);
scene.add(walker.group);
walker.group.visible = false;

const parachuteGroup = new THREE.Group();
const canopyMaterial = new THREE.MeshStandardMaterial({ color: 0xe7e9e2, roughness: .76, side: THREE.DoubleSide });
const canopy = new THREE.Mesh(new THREE.SphereGeometry(5.8, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), canopyMaterial);
canopy.position.y = 8.0;
parachuteGroup.add(canopy);
const canopyRibs = new THREE.Group();
const canopyRibMaterial = new THREE.LineBasicMaterial({ color: 0x34414b });
for (let i = 0; i < 16; i++) {
  const angle = i / 16 * Math.PI * 2;
  const points = [new THREE.Vector3(0, 8.0, 0), new THREE.Vector3(Math.cos(angle) * 5.75, 8.05, Math.sin(angle) * 5.75)];
  canopyRibs.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), canopyRibMaterial));
}
parachuteGroup.add(canopyRibs);
const ropePoints = [];
for (let i = 0; i < 12; i++) {
  const angle = i / 12 * Math.PI * 2;
  ropePoints.push(0, 1.7, 0, Math.cos(angle) * 5.1, 7.9, Math.sin(angle) * 5.1);
}
const ropeGeometry = new THREE.BufferGeometry();
ropeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(ropePoints, 3));
parachuteGroup.add(new THREE.LineSegments(ropeGeometry, new THREE.LineBasicMaterial({ color: 0x343b40 })));
parachuteGroup.visible = false;
scene.add(parachuteGroup);
let parachuteOpen = false;
let fallVelocity = -24;

function deployParachute() {
  if (paused) return;

  if (mode === 'flight') {
    const ground = world.heightAt(aircraftRoot.position.x, aircraftRoot.position.z);
    const altitude = aircraftRoot.position.y - ground;
    if (altitude < 55) {
      toast('Für den Absprung brauchst du mehr Höhe.');
      return;
    }
    walker.group.position.copy(aircraftRoot.position);
    walker.group.position.y -= 2.5;
    walker.group.visible = false;
    walkerYaw = heading;
    walkerSpeed = 0;
    walkVelocity.set(0, 0, 0);
    aircraftRoot.visible = false;
    parachuteOpen = false;
    parachuteGroup.visible = false;
    parachuteGroup.position.copy(walker.group.position);
    fallVelocity = -24;
    speed = 0;
    mode = 'parachute';
    toast('Absprung – SPACE öffnet den Fallschirm.');
    updateModeUI();
    return;
  }

  if (mode === 'parachute') {
    const ground = world.waterAt(walker.group.position.x, walker.group.position.z)
      ?? world.heightAt(walker.group.position.x, walker.group.position.z);
    const altitude = walker.group.position.y - ground;
    if (!parachuteOpen && altitude < 18) {
      toast('Jetzt ist es zu spät zum Öffnen.');
      return;
    }
    parachuteOpen = !parachuteOpen;
    parachuteGroup.visible = parachuteOpen;
    toast(parachuteOpen ? 'Fallschirm geöffnet.' : 'Fallschirm geschlossen.');
    updateModeUI();
  }
}

let walkerYaw = 0;
let walkerSpeed = 0;
const walkVelocity = new THREE.Vector3();
let walkTime = 0;
let insidePlace = null;

const places = [];
function addPlace(place) {
  places.push(place);
  scene.add(place.group);
}
addPlace(createBakery(THREE, 845, world.heightAt(845, 520), 520));
addPlace(createHome(THREE, 1035, world.heightAt(1035, 520), 520));

const carMaterials = {
  body: [0x345f7c, 0xb8bfc0, 0x8b3d34, 0xd0c3a7, 0x39464d, 0x577a56].map(color =>
    new THREE.MeshStandardMaterial({ color, metalness: .28, roughness: .38 })),
  glass: new THREE.MeshStandardMaterial({ color: 0x243b4b, metalness: .2, roughness: .16 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x171b1e, roughness: .94 }),
  rim: new THREE.MeshStandardMaterial({ color: 0xaeb8bd, metalness: .82, roughness: .24 }),
  light: new THREE.MeshStandardMaterial({ color: 0xf6e8bc, emissive: 0x8b7141, emissiveIntensity: .35 }),
  rear: new THREE.MeshStandardMaterial({ color: 0x9c302a, emissive: 0x4a0907, emissiveIntensity: .25 })
};

function makeCar(index) {
  const root = new THREE.Group();
  const paint = carMaterials.body[index % carMaterials.body.length];
  const add = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  add(new THREE.BoxGeometry(2.05, .62, 4.65), paint, 0, .78, 0);
  add(new THREE.BoxGeometry(1.78, .76, 2.35), paint, 0, 1.38, -.12);
  add(new THREE.BoxGeometry(1.68, .58, 2.05), carMaterials.glass, 0, 1.45, -.13);
  add(new THREE.BoxGeometry(2.12, .17, .18), carMaterials.rim, 0, .52, -2.29);
  add(new THREE.BoxGeometry(2.12, .17, .18), carMaterials.rim, 0, .52, 2.29);
  for (const side of [-1, 1]) {
    add(new THREE.BoxGeometry(.12, .28, .42), carMaterials.light, side * .77, .87, -2.34);
    add(new THREE.BoxGeometry(.12, .28, .42), carMaterials.rear, side * .77, .87, 2.34);
    for (const z of [-1.48, 1.48]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.43, .43, .25, 16), carMaterials.rubber);
      wheel.position.set(side * 1.02, .48, z);
      wheel.rotation.z = Math.PI / 2;
      wheel.castShadow = true;
      root.add(wheel);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .27, 12), carMaterials.rim);
      hub.position.copy(wheel.position);
      hub.rotation.z = Math.PI / 2;
      root.add(hub);
    }
  }
  add(new THREE.BoxGeometry(.54, .12, .08), carMaterials.rim, 0, .7, -2.39);
  const roof = add(new THREE.BoxGeometry(1.86, .12, 2.28), paint, 0, 1.82, -.12);
  roof.castShadow = true;
  return root;
}

const vehicles = world.carSpawns.map((spawn, index) => {
  const group = makeCar(index);
  group.position.set(spawn.x, world.heightAt(spawn.x, spawn.z) - .05, spawn.z);
  group.rotation.y = spawn.yaw;
  scene.add(group);
  return { group, speed: 0, yaw: spawn.yaw, occupied: false, index };
});
let currentVehicle = null;

const trafficVehicles = [];
const trafficRoute = [{ x: 520, z: -180 }, { x: 2320, z: -180 }, { x: 2320, z: 700 }, { x: 520, z: 700 }];
const trafficLengths = trafficRoute.map((p, i) => Math.hypot(trafficRoute[(i + 1) % trafficRoute.length].x - p.x, trafficRoute[(i + 1) % trafficRoute.length].z - p.z));
const trafficLoopLength = trafficLengths.reduce((a, b) => a + b, 0);
for (let i = 0; i < 10; i++) {
  const group = makeCar(i + 2);
  scene.add(group);
  trafficVehicles.push({ group, distance: i / 10 * trafficLoopLength, speed: 9 + (i % 3) * 1.8 });
}
function updateTraffic(dt) {
  for (const car of trafficVehicles) {
    car.distance = (car.distance + car.speed * dt) % trafficLoopLength;
    let distance = car.distance, segment = 0;
    while (segment < trafficLengths.length - 1 && distance > trafficLengths[segment]) {
      distance -= trafficLengths[segment++];
    }
    const a = trafficRoute[segment], b = trafficRoute[(segment + 1) % trafficRoute.length];
    const t = distance / trafficLengths[segment];
    const x = THREE.MathUtils.lerp(a.x, b.x, t), z = THREE.MathUtils.lerp(a.z, b.z, t);
    car.group.position.set(x, world.heightAt(x, z) - .05, z);
    const dx = b.x - a.x, dz = b.z - a.z;
    car.group.rotation.y = Math.atan2(-dx, -dz);
  }
}

const keys = new Set();
const touchButtons = document.querySelectorAll('[data-key]');
for (const button of touchButtons) {
  const code = button.dataset.key;
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    keys.add(code);
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
    button.addEventListener(type, (event) => {
      event.preventDefault();
      keys.delete(code);
    });
  }
}

function showMessage(text) {
  if (!message) return;
  message.textContent = text;
  message.classList.toggle('visible', Boolean(text));
}
let toastTimer = 0;
function toast(text) {
  const node = $('#toast');
  if (!node) return;
  node.textContent = text;
  node.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('show'), 2200);
}

let paused = true;
let mode = 'flight';
let mouseLocked = false;
let mouseRoll = 0;
let mousePitch = 0;
let speed = 0;
let heading = 0;
let pitch = 0;
let roll = 0;
let verticalSpeed = 0;
let walkCameraPitch = .1;
let simulationTime = 0;
let interactionCooldown = 0;
let groundContactMessage = false;

const runway = world.runway;
const groundAtSpawn = world.heightAt(384, 620);
aircraftRoot.position.set(384, groundAtSpawn + 9, 620);
camera.position.set(384, groundAtSpawn + 25, 690);
camera.lookAt(aircraftRoot.position);

function distanceXZ(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }
function isOnRunway(position) {
  return Math.abs(position.x - runway.x) <= runway.halfWidth + 4
    && Math.abs(position.z - runway.z) <= runway.halfLength + 20;
}
function collidesWithWorld(x, z, radius = .6, ignoredVehicle = null) {
  const b = world.bounds;
  if (x < b.minX + 30 || x > b.maxX - 30 || z < b.minZ + 30 || z > b.maxZ - 30) return true;
  for (const box of world.solids) {
    const closestX = THREE.MathUtils.clamp(x, box.minX, box.maxX);
    const closestZ = THREE.MathUtils.clamp(z, box.minZ, box.maxZ);
    if (Math.hypot(x - closestX, z - closestZ) < radius) return true;
  }
  for (const tree of world.treeColliders) {
    if (Math.abs(tree.x - x) > tree.radius + radius || Math.abs(tree.z - z) > tree.radius + radius) continue;
    if (Math.hypot(tree.x - x, tree.z - z) < tree.radius + radius) return true;
  }
  for (const vehicle of vehicles) {
    if (vehicle === ignoredVehicle || vehicle.occupied) continue;
    if (distanceXZ({ x, z }, vehicle.group.position) < 2.9 + radius) return true;
  }
  return false;
}

function togglePause(value) {
  paused = value;
  $('#pause').classList.toggle('hidden', !paused);
  if (paused) document.exitPointerLock?.();
}
function requestMouseLock() {
  if (!paused && !('ontouchstart' in window)) canvas.requestPointerLock?.();
}
canvas.addEventListener('click', requestMouseLock);
document.addEventListener('pointerlockchange', () => {
  mouseLocked = document.pointerLockElement === canvas;
});
let lookPointerId = null;
let lastLookX = 0;
let lastLookY = 0;
canvas.addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'touch' || paused || (mode !== 'walk' && mode !== 'parachute')) return;
  lookPointerId = event.pointerId;
  lastLookX = event.clientX;
  lastLookY = event.clientY;
  canvas.setPointerCapture?.(event.pointerId);
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'touch' || event.pointerId !== lookPointerId || paused || (mode !== 'walk' && mode !== 'parachute')) return;
  const dx = event.clientX - lastLookX;
  const dy = event.clientY - lastLookY;
  lastLookX = event.clientX;
  lastLookY = event.clientY;
  walkerYaw -= dx * .0042;
  walkCameraPitch = THREE.MathUtils.clamp(walkCameraPitch - dy * .0035, -1.15, 1.15);
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(type, (event) => {
    if (event.pointerId === lookPointerId) lookPointerId = null;
  });
}
document.addEventListener('mousemove', (event) => {
  if (!mouseLocked || paused) return;
  if (mode === 'flight') {
    mouseRoll = THREE.MathUtils.clamp(mouseRoll + event.movementX * .0018, -.72, .72);
    mousePitch = THREE.MathUtils.clamp(mousePitch - event.movementY * .0015, -.48, .48);
  } else if (mode === 'walk' || mode === 'parachute') {
    walkerYaw -= event.movementX * .0025;
    walkCameraPitch = THREE.MathUtils.clamp(walkCameraPitch - event.movementY * .0018, -1.15, 1.15);
  }
});

function closeDoor(place) { place.doorOpen = false; }
function openDoor(place) { place.doorOpen = true; }

function nearestVehicle(position) {
  let nearest = null, nearestDistance = Infinity;
  for (const vehicle of vehicles) {
    if (vehicle.occupied) continue;
    const d = distanceXZ(position, vehicle.group.position);
    if (d < nearestDistance) { nearest = vehicle; nearestDistance = d; }
  }
  return { vehicle: nearest, distance: nearestDistance };
}
function nearestPlace(position) {
  let nearest = null, nearestDistance = Infinity;
  for (const place of places) {
    const d = distanceXZ(position, place.doorPosition);
    if (d < nearestDistance) { nearest = place; nearestDistance = d; }
  }
  return { place: nearest, distance: nearestDistance };
}

function interact() {
  if (paused || interactionCooldown > 0 || mode === 'parachute') return;
  interactionCooldown = .28;

  if (mode === 'flight') {
    const ground = world.heightAt(aircraftRoot.position.x, aircraftRoot.position.z);
    const altitude = aircraftRoot.position.y - ground;
    if (altitude > 8 || speed > 5 || !isOnRunway(aircraftRoot.position)) {
      toast('Zum Aussteigen sicher auf dem Rollfeld anhalten.');
      return;
    }
    mode = 'walk';
    walker.group.visible = false;
    walker.group.position.set(aircraftRoot.position.x + 20, ground - .06, aircraftRoot.position.z + 4);
    walkVelocity.set(0, 0, 0);
    walkerYaw = heading;
    walkerSpeed = 0;
    toast('Ausgestiegen. Du kannst jetzt den Flughafen erkunden.');
    updateModeUI();
    return;
  }

  if (mode === 'drive') {
    if (Math.abs(currentVehicle.speed) > 1.2) {
      toast('Zum Aussteigen erst anhalten.');
      return;
    }
    const car = currentVehicle;
    car.speed = 0;
    car.occupied = false;
    currentVehicle = null;
    mode = 'walk';
    walker.group.visible = false;
    walker.group.position.set(car.group.position.x + 4.2, world.heightAt(car.group.position.x + 4.2, car.group.position.z) - .06, car.group.position.z);
    walkVelocity.set(0, 0, 0);
    walkerYaw = car.yaw;
    toast('Du bist ausgestiegen.');
    updateModeUI();
    return;
  }

  if (insidePlace) {
    const place = insidePlace;
    closeDoor(place);
    walker.group.position.copy(place.outsidePosition);
    insidePlace = null;
    toast('Du bist wieder draußen.');
    return;
  }

  const carCheck = nearestVehicle(walker.group.position);
  if (carCheck.vehicle && carCheck.distance < 7.5) {
    currentVehicle = carCheck.vehicle;
    currentVehicle.occupied = true;
    currentVehicle.speed = 0;
    mode = 'drive';
    walker.group.visible = false;
    toast('Im Auto. W/S fahren, A/D lenken, E zum Aussteigen.');
    updateModeUI();
    return;
  }

  const planeDistance = distanceXZ(walker.group.position, aircraftRoot.position);
  const planeGround = world.heightAt(aircraftRoot.position.x, aircraftRoot.position.z);
  if (aircraftRoot.visible && planeDistance < 38
      && aircraftRoot.position.y - planeGround < 12 && speed < 8) {
    mode = 'flight';
    walker.group.visible = false;
    walkerSpeed = 0;
    walkVelocity.set(0, 0, 0);
    toast('Du sitzt wieder im Flugzeug.');
    updateModeUI();
    return;
  }

  const placeCheck = nearestPlace(walker.group.position);
  if (placeCheck.place && placeCheck.distance < 13) {
    insidePlace = placeCheck.place;
    openDoor(insidePlace);
    walker.group.position.copy(insidePlace.insidePosition);
    walkerYaw = Math.PI;
    toast(insidePlace.name + ' betreten. E bringt dich wieder nach draußen.');
    return;
  }
  toast('Hier ist gerade nichts zum Interagieren.');
}

function updateModeUI() {
  const modeElement = $('#mode');
  const help = $('#controlHint');
  const parachuteButton = $('#parachuteButton');
  if (parachuteButton) parachuteButton.textContent = mode === 'flight' ? 'ABSCHPRINGEN' : mode === 'parachute' ? (parachuteOpen ? 'FALLSCHIRM SCHLIESSEN' : 'FALLSCHIRM ÖFFNEN') : 'FALLSCHIRM';
  if (modeElement) modeElement.textContent = mode === 'flight' ? 'PILOT' : mode === 'drive' ? 'AUTO' : mode === 'parachute' ? 'FALLSCHIRM' : 'ZU FUSS';
  if (help) {
    help.textContent = mode === 'flight'
      ? 'MAUS / PFEILE STEIGEN & SINKEN · R/F SCHUB · SPACE FALLSCHIRM'
      : mode === 'parachute'
        ? 'W/S GLEITEN · A/D LENKEN · LANDUNG ABWARTEN'
        : mode === 'drive'
        ? 'W/S FAHREN · A/D LENKEN · E AUSSTEIGEN · ESC PAUSE'
        : 'W/S VOR/ZURÜCK · A/D SEITWÄRTS · MAUS UMSCHAUEN · E INTERAGIEREN · SHIFT RENNEN';
  }
  const planeStatus = $('#planeStatus');
  if (planeStatus) planeStatus.textContent = mode === 'flight' ? selectedAircraft : mode === 'drive' ? 'AUTO' : mode === 'parachute' ? 'FALLSCHIRM' : 'ERKUNDUNG';
}
updateModeUI();

function nearestInteractionText() {
  if (mode === 'flight') {
    const ground = world.heightAt(aircraftRoot.position.x, aircraftRoot.position.z);
    if (isOnRunway(aircraftRoot.position) && aircraftRoot.position.y - ground < 8 && speed < 5) return 'E — AUSSTEIGEN';
    return '';
  }
  if (mode === 'parachute') return parachuteOpen ? 'SPACE — FALLSCHIRM SCHLIESSEN' : 'SPACE — FALLSCHIRM ÖFFNEN';
  if (mode === 'drive') return Math.abs(currentVehicle.speed) < 1.2 ? 'E — AUTO VERLASSEN' : 'ANHALTEN ZUM AUSSTEIGEN';
  if (insidePlace) return 'E — ' + insidePlace.name.toUpperCase() + ' VERLASSEN';
  const carCheck = nearestVehicle(walker.group.position);
  if (carCheck.vehicle && carCheck.distance < 7.5) return 'E — AUTO EINSTEIGEN';
  if (distanceXZ(walker.group.position, aircraftRoot.position) < 38) return 'E — FLUGZEUG BESTEIGEN';
  const placeCheck = nearestPlace(walker.group.position);
  if (placeCheck.place && placeCheck.distance < 13) return 'E — ' + placeCheck.place.name.toUpperCase() + ' BETRETEN';
  return '';
}

function updateWalking(dt) {
  const forwardInput = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0)
    - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
  const strafeInput = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
  const turnInput = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
  if (!mouseLocked) walkerYaw -= turnInput * dt * 1.8;

  const current = walker.group.position;
  const waterSurface = world.waterAt(current.x, current.z);
  const swimming = waterSurface !== null;
  const running = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const topSpeed = swimming ? 2.4 : running ? 8.2 : 5.2;
  const inputLength = Math.hypot(forwardInput, strafeInput);
  const inputScale = inputLength > 1 ? 1 / inputLength : 1;
  const forwardX = -Math.sin(walkerYaw), forwardZ = -Math.cos(walkerYaw);
  const rightX = Math.cos(walkerYaw), rightZ = -Math.sin(walkerYaw);
  const targetX = (forwardX * forwardInput + rightX * strafeInput) * inputScale * topSpeed;
  const targetZ = (forwardZ * forwardInput + rightZ * strafeInput) * inputScale * topSpeed;
  const smoothing = 1 - Math.exp(-(swimming ? 2.5 : 10) * dt);
  walkVelocity.x += (targetX - walkVelocity.x) * smoothing;
  walkVelocity.z += (targetZ - walkVelocity.z) * smoothing;
  walkerSpeed = Math.hypot(walkVelocity.x, walkVelocity.z);

  const nextX = current.x + walkVelocity.x * dt;
  const nextZ = current.z + walkVelocity.z * dt;
  if (!insidePlace) {
    if (!collidesWithWorld(nextX, current.z, .55)) current.x = nextX;
    else walkVelocity.x = 0;
    if (!collidesWithWorld(current.x, nextZ, .55)) current.z = nextZ;
    else walkVelocity.z = 0;
  } else {
    const b = insidePlace.bounds;
    if (nextX >= b.minX + .55 && nextX <= b.maxX - .55) current.x = nextX;
    else walkVelocity.x = 0;
    if (nextZ >= b.minZ + .55 && nextZ <= b.maxZ - .55) current.z = nextZ;
    else walkVelocity.z = 0;
  }

  const nextWater = world.waterAt(current.x, current.z);
  if (insidePlace) current.y = insidePlace.insidePosition.y;
  else if (nextWater !== null) current.y = nextWater - .72 + Math.sin(simulationTime * 2.3) * .035;
  else current.y = world.heightAt(current.x, current.z) - .06;

  walker.group.rotation.y = walkerYaw;
  walker.group.visible = false;
  const eye = current.clone().add(new THREE.Vector3(0, 1.63, 0));
  camera.position.lerp(eye, 1 - Math.exp(-14 * dt));
  camera.rotation.order = 'YXZ';
  camera.rotation.set(walkCameraPitch, walkerYaw, 0);
  $('#speed').textContent = swimming ? '003' : Math.round(walkerSpeed * 3.6);
  $('#alt').textContent = Math.max(0, Math.round((current.y - (nextWater ?? world.heightAt(current.x, current.z))) * 3));
}

function updateDriving(dt) {
  const car = currentVehicle;
  const throttle = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
  const steering = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
  if (throttle !== 0) car.speed += throttle * 11 * dt;
  else car.speed = THREE.MathUtils.damp(car.speed, 0, 1.3, dt);
  car.speed = THREE.MathUtils.clamp(car.speed, -7, 25);
  car.yaw -= steering * Math.min(1, Math.abs(car.speed) / 5) * 1.45 * dt * Math.sign(car.speed || 1);
  const dx = -Math.sin(car.yaw) * car.speed * dt;
  const dz = -Math.cos(car.yaw) * car.speed * dt;
  const nextX = car.group.position.x + dx;
  const nextZ = car.group.position.z + dz;
  if (!collidesWithWorld(nextX, nextZ, 2.2, car)) {
    car.group.position.x = nextX;
    car.group.position.z = nextZ;
  } else {
    car.speed = 0;
  }
  car.group.position.y = world.heightAt(car.group.position.x, car.group.position.z) - .05;
  car.group.rotation.y = car.yaw;

  const driverEye = car.group.position.clone().add(new THREE.Vector3(0, 1.55, 0));
  camera.position.lerp(driverEye, 1 - Math.exp(-12 * dt));
  camera.rotation.order = 'YXZ';
  camera.rotation.set(0, car.yaw, 0);
  $('#speed').textContent = Math.round(Math.abs(car.speed) * 3.6);
  $('#alt').textContent = Math.round(car.group.position.y * 3);
}

function updateFlight(dt) {
  const acceleration = (keys.has('KeyR') || keys.has('Equal') || keys.has('NumpadAdd') ? 1 : 0)
    - (keys.has('KeyF') || keys.has('Minus') || keys.has('NumpadSubtract') ? 1 : 0);
  const boost = keys.has('ShiftLeft') || keys.has('ShiftRight');
  speed += acceleration * 17 * dt;
  if (boost) speed += 4 * dt;
  speed -= Math.max(0, speed) * .0018 * dt;
  speed = THREE.MathUtils.clamp(speed, 0, 235);

  // W/S are deliberately reserved for walking. Flight pitch uses mouse or arrow keys.
  const pitchInput = mouseLocked ? mousePitch
    : (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0);
  const rollInput = mouseLocked ? mouseRoll
    : (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const yawInput = (keys.has('KeyQ') ? 1 : 0) - (keys.has('KeyE') ? 1 : 0);

  pitch = THREE.MathUtils.damp(pitch, pitchInput * .62, 2.8, dt);
  roll = THREE.MathUtils.damp(roll, rollInput * .72, 2.8, dt);
  mouseRoll = THREE.MathUtils.damp(mouseRoll, 0, .6, dt);
  mousePitch = THREE.MathUtils.damp(mousePitch, 0, .6, dt);
  heading += yawInput * dt * .34 - Math.sin(roll) * dt * .62;

  aircraftRoot.rotation.order = 'YXZ';
  aircraftRoot.rotation.set(pitch, heading, roll);
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(aircraftRoot.quaternion).normalize();
  aircraftRoot.position.addScaledVector(forward, speed * dt);

  // The aircraft follows its nose direction: pitch up climbs, pitch down descends.
  verticalSpeed = forward.y * speed;
  const waterSurface = world.waterAt(aircraftRoot.position.x, aircraftRoot.position.z);
  const ground = waterSurface ?? world.heightAt(aircraftRoot.position.x, aircraftRoot.position.z);
  if (aircraftRoot.position.y <= ground + 5) {
    aircraftRoot.position.y = ground + 5;
    verticalSpeed = Math.max(0, verticalSpeed);
    if (waterSurface !== null) {
      speed = Math.max(0, speed - 18 * dt);
      verticalSpeed = 0;
      groundContactMessage = false;
      if (speed < 12) toast('Wasserkontakt.');
    } else if (isOnRunway(aircraftRoot.position)) {
      speed = Math.max(0, speed - 3.8 * dt);
      groundContactMessage = false;
    } else {
      speed = Math.max(0, speed - 12 * dt);
      if (!groundContactMessage && speed > 18) toast('Bodenkontakt außerhalb des Rollfelds.');
      groundContactMessage = true;
    }
  } else {
    groundContactMessage = false;
  }

  const limits = world.bounds;
  if (aircraftRoot.position.x < limits.minX + 80 || aircraftRoot.position.x > limits.maxX - 80
    || aircraftRoot.position.z < limits.minZ + 80 || aircraftRoot.position.z > limits.maxZ - 80) {
    aircraftRoot.position.x = THREE.MathUtils.clamp(aircraftRoot.position.x, limits.minX + 80, limits.maxX - 80);
    aircraftRoot.position.z = THREE.MathUtils.clamp(aircraftRoot.position.z, limits.minZ + 80, limits.maxZ - 80);
    speed = Math.max(0, speed - 18 * dt);
    toast('Kartenrand erreicht.');
  }

  const cameraOffset = new THREE.Vector3(0, 12, 38).applyQuaternion(aircraftRoot.quaternion);
  camera.position.lerp(aircraftRoot.position.clone().add(cameraOffset), 1 - Math.exp(-3.5 * dt));
  camera.lookAt(aircraftRoot.position.clone().addScaledVector(forward, 34));

  $('#speed').textContent = Math.round(speed * 3.6);
  $('#alt').textContent = Math.max(0, Math.round((aircraftRoot.position.y - ground) * 3));
  $('#heading').textContent = (Math.round(THREE.MathUtils.radToDeg(heading) + 360) % 360).toString().padStart(3, '0');
}

function updateParachute(dt) {
  // Arcade-style freefall and gliding controls, intentionally separate from real-world procedure.
  const forwardInput = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
  const strafeInput = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
  const forwardX = -Math.sin(walkerYaw), forwardZ = -Math.cos(walkerYaw);
  const rightX = Math.cos(walkerYaw), rightZ = -Math.sin(walkerYaw);
  const drift = parachuteOpen ? 9.5 : 2.2;
  walker.group.position.x += (forwardX * forwardInput + rightX * strafeInput) * drift * dt;
  walker.group.position.z += (forwardZ * forwardInput + rightZ * strafeInput) * drift * dt;
  const targetFall = parachuteOpen ? -6.5 : -43;
  fallVelocity = THREE.MathUtils.damp(fallVelocity, targetFall, parachuteOpen ? 3.2 : 1.7, dt);
  walker.group.position.y += fallVelocity * dt;
  parachuteGroup.position.copy(walker.group.position);
  parachuteGroup.rotation.z = THREE.MathUtils.damp(parachuteGroup.rotation.z, -strafeInput * .15, 2.3, dt);
  parachuteGroup.rotation.x = THREE.MathUtils.damp(parachuteGroup.rotation.x, forwardInput * .1, 2.3, dt);

  const current = walker.group.position;
  const waterSurface = world.waterAt(current.x, current.z);
  const ground = waterSurface ?? world.heightAt(current.x, current.z);
  if (current.y <= ground + .08) {
    current.y = waterSurface !== null ? waterSurface - .72 : ground - .06;
    parachuteOpen = false;
    parachuteGroup.visible = false;
    mode = 'walk';
    walkerSpeed = 0;
    walkVelocity.set(0, 0, 0);

    if (!aircraftRoot.visible) {
      const parkedX = current.x + 22;
      const parkedZ = current.z + 12;
      const parkedGround = world.heightAt(parkedX, parkedZ);
      aircraftRoot.position.set(parkedX, parkedGround + .8, parkedZ);
      aircraftRoot.rotation.set(0, walkerYaw, 0);
      aircraftRoot.visible = true;
      heading = walkerYaw;
      pitch = roll = 0;
      speed = 0;
      verticalSpeed = 0;
    }

    toast(waterSurface !== null
      ? 'Im Wasser gelandet – du kannst zum Ufer schwimmen.'
      : 'Gelandet. Du kannst jetzt in Ego-Perspektive weitererkunden.');
    updateModeUI();
  }

  walker.group.visible = false;
  const eye = current.clone().add(new THREE.Vector3(0, 1.63, 0));
  camera.position.lerp(eye, 1 - Math.exp(-12 * dt));
  camera.rotation.order = 'YXZ';
  camera.rotation.set(walkCameraPitch, walkerYaw, 0);
  $('#alt').textContent = Math.max(0, Math.round((current.y - ground) * 3));
  $('#speed').textContent = Math.round(Math.abs(fallVelocity) * 3.6);
}

function updateWorld(dt) {
  simulationTime += dt;
  updateTraffic(dt);
  world.animateWater?.(simulationTime);
  if (mode === 'flight') {
    for (const fan of engineFanGroups) fan.rotation.x += dt * Math.max(12, speed * 1.8);
  }
  interactionCooldown = Math.max(0, interactionCooldown - dt);
  for (const place of places) {
    const target = place.doorOpen ? -1.12 : 0;
    place.doorPivot.rotation.y = THREE.MathUtils.damp(place.doorPivot.rotation.y, target, 8, dt);
  }
  showMessage(nearestInteractionText());
  if (mode === 'flight') updateFlight(dt);
  else if (mode === 'parachute') updateParachute(dt);
  else if (mode === 'walk') updateWalking(dt);
  else updateDriving(dt);
}

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), .035);
  if (!paused) updateWorld(dt);
  renderer.render(scene, camera);
}

function resetGame() {
  paused = false;
  mode = 'flight';
  insidePlace = null;
  currentVehicle = null;
  for (const vehicle of vehicles) {
    vehicle.occupied = false;
    vehicle.speed = 0;
  }
  walker.group.visible = false;
  walkVelocity.set(0, 0, 0);
  parachuteGroup.visible = false;
  parachuteOpen = false;
  fallVelocity = -24;
  aircraftRoot.visible = true;
  speed = 58;
  heading = pitch = roll = 0;
  verticalSpeed = 1.25;
  groundContactMessage = false;
  mousePitch = mouseRoll = 0;
  aircraftRoot.position.set(384, world.heightAt(384, 620) + 9, 620);
  aircraftRoot.rotation.set(0, 0, 0);
  camera.position.set(384, world.heightAt(384, 620) + 25, 690);
  camera.rotation.set(0, 0, 0);
  $('#menu').classList.add('hidden');
  togglePause(false);
  updateModeUI();
}

addEventListener('keydown', (event) => {
  keys.add(event.code);
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  if (event.code === 'Escape') {
    if (!$('#menu').classList.contains('hidden')) return;
    if (!paused) togglePause(true);
    else togglePause(false);
    return;
  }
  if (event.code === 'KeyE' && !event.repeat) interact();
  if (event.code === 'Space' && !event.repeat) deployParachute();
  if (event.code === 'Digit1') selectAircraft('A320');
  if (event.code === 'Digit2') selectAircraft('B737');
});
addEventListener('keyup', (event) => keys.delete(event.code));
addEventListener('blur', () => keys.clear());

$('#start').disabled = false;
$('#start').textContent = 'SPIEL STARTEN';
$('#parachuteButton')?.addEventListener('click', deployParachute);
$('#start').addEventListener('click', () => {
  resetGame();
  requestMouseLock();
});
$('#reset').addEventListener('click', resetGame);
$('#pauseBtn')?.addEventListener('click', () => togglePause(!paused));
$('#resume').addEventListener('click', () => {
  togglePause(false);
  requestMouseLock();
});
$('#interactButton')?.addEventListener('click', interact);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
});

if (status) status.textContent = 'FESTE KARTE GELADEN · 3D-MODELLE WERDEN GELADEN';
window.SKYBOUND_READY = true;
animate();
loadAircraft();
installWorldModels(THREE, loader, world, (text) => {
  if (status) status.textContent = text;
}).catch((error) => {
  console.warn('Weltmodelle konnten nicht vollständig geladen werden:', error);
  if (status) status.textContent = 'WELT GELADEN · EINIGE 3D-MODELLE NUTZEN ERSATZMODELLE';
});
