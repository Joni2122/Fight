import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.161.0/examples/jsm/loaders/GLTFLoader.js';
import { createWalker } from './character.js';
import { createBuildingInterior } from './places.js';
import { createHandcraftedWorld } from './world-map.js?v=mountain-world-1';
import { installWorldModels } from './world-assets.js?v=perf-stability-6';

const $ = (selector) => document.querySelector(selector);
const canvas = $('#gameCanvas');
const status = $('#worldStatus');
const message = $('#interactionMessage');
const loader = new GLTFLoader();
$('#start').disabled = true;
$('#start').textContent = 'KARTE WIRD GELADEN …';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fc8df);
scene.fog = new THREE.Fog(0x9fc8df, 6500, 18500);

const camera = new THREE.PerspectiveCamera(67, innerWidth / innerHeight, .1, 30000);
const isLowPowerDevice = matchMedia('(max-width: 900px), (pointer: coarse)').matches
  || (navigator.deviceMemory && navigator.deviceMemory <= 6);
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !isLowPowerDevice,
  powerPreference: 'high-performance',
  stencil: false,
  depth: true
});
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isLowPowerDevice ? 0.85 : 1.15));
renderer.setSize(innerWidth, innerHeight, false);
// Shadow maps over the entire 15 km region caused a major GPU bottleneck.
// Keep direct lighting, but disable the expensive shadow-map pass.
renderer.shadowMap.enabled = false;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;

scene.add(new THREE.HemisphereLight(0xe4f2ff, 0x586348, 1.8));
const sun = new THREE.DirectionalLight(0xffedce, 2.2);
sun.position.set(-900, 1450, 650);
sun.castShadow = false;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -8200;
sun.shadow.camera.right = 8200;
sun.shadow.camera.top = 8200;
sun.shadow.camera.bottom = -8200;
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 18000;
sun.shadow.bias = -.00015;
scene.add(sun);

status.textContent = 'PROZEDURALE GEBIRGSWELT WIRD AUFGEBAUT …';
const world = createHandcraftedWorld(THREE, scene);
status.textContent = 'GEBIRGSWELT BEREIT · EIGENE 3D-LANDSCHAFT';
if (world.mapSource !== 'OpenStreetMap') $('#mapAttribution')?.classList.add('hidden');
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
for (const building of world.enterableBuildings || []) addPlace(createBuildingInterior(THREE, building));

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
  root.userData.fallbackMeshes = [];
  root.userData.vehicleAsset = index % 17 === 0 ? 'carBus'
    : index % 11 === 0 ? 'carTruck'
      : index % 7 === 0 ? 'carTaxi'
        : index % 3 === 0 ? 'carElectric' : 'carSedan';
  const paint = carMaterials.body[index % carMaterials.body.length];
  const add = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    root.userData.fallbackMeshes.push(mesh);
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
      root.userData.fallbackMeshes.push(wheel);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .27, 12), carMaterials.rim);
      hub.position.copy(wheel.position);
      hub.rotation.z = Math.PI / 2;
      root.add(hub);
      root.userData.fallbackMeshes.push(hub);
    }
  }
  add(new THREE.BoxGeometry(.54, .12, .08), carMaterials.rim, 0, .7, -2.39);
  const roof = add(new THREE.BoxGeometry(1.86, .12, 2.28), paint, 0, 1.82, -.12);
  roof.castShadow = true;
  return root;
}

function applyVehicleModel(group) {
  if (!group || group.userData.modelAttached) return;
  const source = world.vehicleModelSources?.[group.userData.vehicleAsset];
  if (!source) return;
  try {
    const model = source.clone(true);
    const asset = group.userData.vehicleAsset;
    const target = asset === 'carBus' ? { x: 2.7, y: 3.1, z: 10.5 }
      : asset === 'carTruck' ? { x: 2.7, y: 3.2, z: 7.8 }
        : { x: 2.1, y: 1.9, z: 4.7 };
    model.rotation.y = 0;
    model.scale.set(1, 1, 1);
    const initial = new THREE.Box3().setFromObject(model);
    const size = initial.getSize(new THREE.Vector3());
    const scale = Math.min(
      target.x / Math.max(size.x, .001),
      target.y / Math.max(size.y, .001),
      target.z / Math.max(size.z, .001)
    );
    model.scale.setScalar(scale);
    const fitted = new THREE.Box3().setFromObject(model);
    const center = fitted.getCenter(new THREE.Vector3());
    model.position.set(-center.x, -fitted.min.y, -center.z);
    model.traverse(object => {
      if (!object.isMesh) return;
      object.castShadow = true;
      object.receiveShadow = true;
    });
    for (const mesh of group.userData.fallbackMeshes || []) mesh.visible = false;
    group.add(model);
    group.userData.modelAttached = true;
  } catch (error) {
    console.warn('Fahrzeugmodell konnte nicht eingesetzt werden:', asset, error);
  }
}

const vehicles = world.carSpawns.map((spawn, index) => {
  const group = makeCar(index);
  const road = world.findNearestRoad?.(spawn.x, spawn.z);
  group.position.set(spawn.x, road?.height ?? world.heightAt(spawn.x, spawn.z) + .22, spawn.z);
  group.rotation.y = spawn.yaw;
  scene.add(group);
  return { group, speed: 0, yaw: spawn.yaw, occupied: false, index };
});
let currentVehicle = null;

const trafficVehicles = [];
const trafficRouteData = (world.trafficRoutes || []).filter(route => route && route.length >= 2).map((points) => {
  const lengths = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const length = Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
    lengths.push(length);
    total += length;
  }
  return { points, lengths, total, closed: world.mapSource !== 'OpenStreetMap' };
}).filter(route => route.total > 150);
for (let i = 0; i < Math.min(20, trafficRouteData.length * 2); i++) {
  const routeIndex = i % trafficRouteData.length;
  const route = trafficRouteData[routeIndex];
  const group = makeCar(i + 2);
  scene.add(group);
  trafficVehicles.push({
    group, routeIndex,
    distance: (i / Math.max(1, Math.min(20, trafficRouteData.length * 2))) * route.total,
    direction: i % 2 ? -1 : 1,
    speed: 8.5 + (i % 5) * 1.9,
    lane: i % 2 ? -1.55 : 1.55,
    index: i + 2
  });
}
function updateTraffic(dt) {
  for (const car of trafficVehicles) {
    const route = trafficRouteData[car.routeIndex];
    if (!route || route.total < 1) continue;
    car.distance += car.direction * car.speed * dt;
    if (route.closed) {
      car.distance = (car.distance % route.total + route.total) % route.total;
    } else if (car.distance > route.total) {
      car.distance = route.total;
      car.direction = -1;
    } else if (car.distance < 0) {
      car.distance = 0;
      car.direction = 1;
    }
    let distance = car.distance, segment = 0;
    while (segment < route.lengths.length - 1 && distance > route.lengths[segment]) {
      distance -= route.lengths[segment++];
    }
    const a = route.points[segment], b = route.points[Math.min(route.points.length - 1, segment + 1)];
    const length = Math.max(.001, route.lengths[segment] || 1);
    const t = Math.max(0, Math.min(1, distance / length));
    const dx = (b.x - a.x) / length * car.direction;
    const dz = (b.z - a.z) / length * car.direction;
    const nx = dz, nz = -dx;
    const x = THREE.MathUtils.lerp(a.x, b.x, t) + nx * car.lane;
    const z = THREE.MathUtils.lerp(a.z, b.z, t) + nz * car.lane;
    const roadSurface = world.findNearestRoad?.(x, z);
    car.group.position.set(x, roadSurface?.height ?? world.heightAt(x, z) + .22, z);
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
let jumpVelocity = 0;
let jumpGrounded = true;
let crashReason = '';

const runway = world.runway;
function getFlightSpawn() {
  const offset = runway.halfLength * .42;
  const x = runway.x + Math.sin(runway.yaw) * offset;
  const z = runway.z + Math.cos(runway.yaw) * offset;
  return { x, z, y: world.heightAt(x, z) + .45 };
}
const initialFlightSpawn = getFlightSpawn();
aircraftRoot.position.set(initialFlightSpawn.x, initialFlightSpawn.y, initialFlightSpawn.z);
heading = runway.yaw;
camera.position.set(
  initialFlightSpawn.x + Math.sin(runway.yaw) * 105,
  initialFlightSpawn.y + 38,
  initialFlightSpawn.z + Math.cos(runway.yaw) * 105
);
camera.lookAt(aircraftRoot.position);

function distanceXZ(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }
function isOnRunway(position) {
  const dx = position.x - runway.x, dz = position.z - runway.z;
  const forwardX = -Math.sin(runway.yaw), forwardZ = -Math.cos(runway.yaw);
  const rightX = Math.cos(runway.yaw), rightZ = -Math.sin(runway.yaw);
  const along = dx * forwardX + dz * forwardZ;
  const across = dx * rightX + dz * rightZ;
  return Math.abs(across) <= runway.halfWidth + 5 && Math.abs(along) <= runway.halfLength + 24;
}
function collidesWithWorld(x, z, radius = .6, ignoredVehicle = null, allowWater = false) {
  const b = world.bounds;
  if (!allowWater && world.waterAt(x, z) !== null) return true;
  if (x < b.minX + 30 || x > b.maxX - 30 || z < b.minZ + 30 || z > b.maxZ - 30) return true;
  if (world.collidesGround) {
    if (world.collidesGround(x, z, radius)) return true;
  } else {
    for (const box of world.solids) {
      const closestX = THREE.MathUtils.clamp(x, box.minX, box.maxX);
      const closestZ = THREE.MathUtils.clamp(z, box.minZ, box.maxZ);
      if (Math.hypot(x - closestX, z - closestZ) < radius) return true;
    }
    for (const tree of world.treeColliders) {
      if (Math.abs(tree.x - x) > tree.radius + radius || Math.abs(tree.z - z) > tree.radius + radius) continue;
      if (Math.hypot(tree.x - x, tree.z - z) < tree.radius + radius) return true;
    }
  }
  for (const building of world.enterableBuildings || []) {
      const minX = building.x - building.width / 2;
      const maxX = building.x + building.width / 2;
      const minZ = building.z - building.depth / 2;
      const maxZ = building.z + building.depth / 2;
      const cx = THREE.MathUtils.clamp(x, minX, maxX);
      const cz = THREE.MathUtils.clamp(z, minZ, maxZ);
      if (Math.hypot(x - cx, z - cz) < radius) {
        const atDoor = Math.abs(x - building.x) < 2.2
          && z >= maxZ - 2.8 && z <= maxZ + 3.2;
      if (!atDoor) return true;
    }
  }
  for (const vehicle of vehicles) {
    if (vehicle === ignoredVehicle || vehicle.occupied) continue;
    if (distanceXZ({ x, z }, vehicle.group.position) < 2.9 + radius) return true;
  }
  for (const trafficCar of trafficVehicles) {
    if (distanceXZ({ x, z }, trafficCar.group.position) < 3.4 + radius) return true;
  }
  if (trainRoot.visible && mode !== 'train') {
    const trainAxis = new THREE.Vector3(0, 0, 1).applyQuaternion(trainRoot.quaternion).normalize();
    for (const offset of [-10, 10, 30, 50, 70, 90]) {
      const carriage = trainRoot.position.clone().addScaledVector(trainAxis, offset);
      if (distanceXZ({ x, z }, carriage) < 5.2 + radius) return true;
    }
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

function nearestStation(position) {
  let nearest = null, nearestDistance = Infinity;
  for (const station of world.stations || []) {
    const d = distanceXZ(position, station);
    if (d < nearestDistance) { nearest = station; nearestDistance = d; }
  }
  return { station: nearest, distance: nearestDistance };
}
function boardTrain() {
  if (paused || mode !== 'walk') return;
  if (!hasTrainRoute && world.mapSource === 'OpenStreetMap') {
    toast('In diesem Kartenausschnitt wurden keine durchgehenden Eisenbahnschienen gefunden.');
    return;
  }
  const stationCheck = nearestStation(walker.group.position);
  const trainDistanceToPlayer = distanceXZ(walker.group.position, trainRoot.position);
  if (!stationCheck.station || stationCheck.distance > 65 || trainDistanceToPlayer > 80) {
    toast('Geh zum Bahnsteig und warte, bis der Zug dort ist.');
    return;
  }
  mode = 'train';
  trainOccupied = true;
  walker.group.visible = false;
  walkVelocity.set(0, 0, 0);
  toast('Im Zug. W beschleunigen, S bremsen, E an einem Bahnhof aussteigen.');
  updateModeUI();
}
function summonCar() {
  if (paused || mode !== 'walk' || insidePlace) return;
  const current = walker.group.position;
  const nearest = world.findNearestRoad?.(current.x, current.z);
  if (!nearest || nearest.distance > 150) {
    toast('Keine befahrbare Straße in der Nähe.');
    return;
  }
  const index = vehicles.length + 3;
  const group = makeCar(index);
  group.userData.vehicleAsset = 'carSedan';
  group.position.set(nearest.x, nearest.height ?? world.heightAt(nearest.x, nearest.z) + .22, nearest.z);
  group.rotation.y = nearest.yaw;
  scene.add(group);
  const car = { group, speed: 0, yaw: nearest.yaw, occupied: false, index };
  vehicles.push(car);
  applyVehicleModel(group);
  toast('Dein Auto steht an der Straße.');
}

function boardAircraft() {
  if (paused || mode !== 'walk' || !aircraftRoot.visible) return;
  const ground = world.heightAt(aircraftRoot.position.x, aircraftRoot.position.z);
  const distance = distanceXZ(walker.group.position, aircraftRoot.position);
  if (distance > 42 || aircraftRoot.position.y - ground > 12 || speed > 8) {
    toast('Geh zum geparkten Flugzeug und halte es an, bevor du einsteigst.');
    return;
  }
  mode = 'flight';
  walker.group.visible = false;
  walkerSpeed = 0;
  walkVelocity.set(0, 0, 0);
  jumpVelocity = 0;
  jumpGrounded = true;
  toast('Du sitzt wieder im Flugzeug. F zum Einsteigen funktioniert nur am Boden.');
  updateModeUI();
}
function interact() {
  if (paused || interactionCooldown > 0 || mode === 'parachute') return;
  if (mode === 'train') {
    const stationCheck = nearestStation(trainRoot.position);
    if (trainSpeed > 1.4 || !stationCheck.station || stationCheck.distance > 48) {
      toast('Bremse den Zug und halte an einem Bahnhof, bevor du aussteigst.');
      return;
    }
    mode = 'walk';
    trainOccupied = false;
    const exitX = stationCheck.station.x + Math.cos(stationCheck.station.yaw || 0) * 16;
    const exitZ = stationCheck.station.z - Math.sin(stationCheck.station.yaw || 0) * 16;
    walker.group.position.set(exitX, world.heightAt(exitX, exitZ) - .06, exitZ);
    walker.group.visible = false;
    walkerYaw = stationCheck.station.yaw || 0;
    updateModeUI();
    toast('Am Bahnhof ausgestiegen.');
    return;
  }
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
    if (place.hideExterior) {
      place.group.visible = false;
      place.exterior.visible = true;
    }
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

  const placeCheck = nearestPlace(walker.group.position);
  if (placeCheck.place && placeCheck.distance < 13) {
    insidePlace = placeCheck.place;
    openDoor(insidePlace);
    if (insidePlace.hideExterior) {
      insidePlace.exterior.visible = false;
      insidePlace.group.visible = true;
    }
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
  if (modeElement) modeElement.textContent = mode === 'crash' ? 'CRASH' : mode === 'flight' ? 'PILOT' : mode === 'drive' ? 'AUTO' : mode === 'train' ? 'ZUG' : mode === 'parachute' ? 'FALLSCHIRM' : 'ZU FUSS';
  if (help) {
    help.textContent = mode === 'crash'
      ? 'KOLLISION · R ZURÜCKSETZEN'
      : mode === 'flight'
      ? 'MAUS / PFEILE STEIGEN & SINKEN · R/F SCHUB · SPACE ABSCHPRINGEN'
      : mode === 'parachute'
        ? 'W/S GLEITEN · A/D LENKEN · LANDUNG ABWARTEN'
        : mode === 'drive'
        ? 'W/S FAHREN · A/D LENKEN · E AUSSTEIGEN · V AUTO RUFEN'
        : mode === 'train'
          ? 'W BESCHLEUNIGEN · S BREMSEN · E AM BAHNHOF AUSSTEIGEN'
          : 'W/S VOR/ZURÜCK · A/D SEITWÄRTS · SPACE SPRINGEN · F FLUGZEUG · E TÜR/AUTO · V AUTO RUFEN · T ZUG';
  }
  const planeStatus = $('#planeStatus');
  if (planeStatus) planeStatus.textContent = mode === 'crash' ? 'BESCHÄDIGT' : mode === 'flight' ? selectedAircraft : mode === 'drive' ? 'AUTO' : mode === 'train' ? 'ZUG' : mode === 'parachute' ? 'FALLSCHIRM' : 'ERKUNDUNG';
}
updateModeUI();

function nearestInteractionText() {
  if (mode === 'crash') return '';
  if (mode === 'flight') {
    const ground = world.heightAt(aircraftRoot.position.x, aircraftRoot.position.z);
    if (isOnRunway(aircraftRoot.position) && aircraftRoot.position.y - ground < 8 && speed < 5) return 'E — AUSSTEIGEN';
    return '';
  }
  if (mode === 'parachute') return parachuteOpen ? 'SPACE — FALLSCHIRM SCHLIESSEN' : 'SPACE — FALLSCHIRM ÖFFNEN';
  if (mode === 'drive') return Math.abs(currentVehicle.speed) < 1.2 ? 'E — AUTO VERLASSEN' : 'ANHALTEN ZUM AUSSTEIGEN';
  if (mode === 'train') return trainSpeed < 1.4 ? 'E — AM BAHNHOF AUSSTEIGEN' : 'S — BREMSEN';
  if (insidePlace) return 'E — ' + insidePlace.name.toUpperCase() + ' VERLASSEN';
  const stationCheck = nearestStation(walker.group.position);
  if (stationCheck.station && stationCheck.distance < 48 && distanceXZ(walker.group.position, trainRoot.position) < 80) return 'T — ZUG EINSTEIGEN';
  const carCheck = nearestVehicle(walker.group.position);
  if (carCheck.vehicle && carCheck.distance < 7.5) return 'E — AUTO EINSTEIGEN';
  if (distanceXZ(walker.group.position, aircraftRoot.position) < 42) return 'F — FLUGZEUG BESTEIGEN';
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
  const swimmingNow = world.waterAt(current.x, current.z) !== null;
  const running = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const topSpeed = swimmingNow ? 2.6 : running ? 9.5 : 6.1;
  const inputLength = Math.hypot(forwardInput, strafeInput);
  const inputScale = inputLength > 1 ? 1 / inputLength : 1;
  const forwardX = -Math.sin(walkerYaw), forwardZ = -Math.cos(walkerYaw);
  const rightX = Math.cos(walkerYaw), rightZ = -Math.sin(walkerYaw);
  const targetX = (forwardX * forwardInput + rightX * strafeInput) * inputScale * topSpeed;
  const targetZ = (forwardZ * forwardInput + rightZ * strafeInput) * inputScale * topSpeed;
  const smoothing = 1 - Math.exp(-(swimmingNow ? 2.5 : 11) * dt);
  walkVelocity.x += (targetX - walkVelocity.x) * smoothing;
  walkVelocity.z += (targetZ - walkVelocity.z) * smoothing;
  walkerSpeed = Math.hypot(walkVelocity.x, walkVelocity.z);

  const nextX = current.x + walkVelocity.x * dt;
  const nextZ = current.z + walkVelocity.z * dt;
  if (!insidePlace) {
    if (!collidesWithWorld(nextX, current.z, .55, null, true)) current.x = nextX;
    else walkVelocity.x = 0;
    if (!collidesWithWorld(current.x, nextZ, .55, null, true)) current.z = nextZ;
    else walkVelocity.z = 0;
  } else {
    const b = insidePlace.bounds;
    if (nextX >= b.minX + .55 && nextX <= b.maxX - .55) current.x = nextX;
    else walkVelocity.x = 0;
    if (nextZ >= b.minZ + .55 && nextZ <= b.maxZ - .55) current.z = nextZ;
    else walkVelocity.z = 0;
  }

  const waterSurface = world.waterAt(current.x, current.z);
  if (waterSurface !== null) {
    // A gentle along-river current and additional drag keep swimming distinct from walking.
    walkVelocity.z += .85 * dt;
  }
  const groundY = insidePlace ? insidePlace.insidePosition.y : world.heightAt(current.x, current.z) - .06;
  if (insidePlace) {
    current.y = groundY;
    jumpVelocity = 0;
    jumpGrounded = true;
  } else if (waterSurface !== null) {
    current.y = waterSurface - .72 + Math.sin(simulationTime * 2.3) * .035;
    jumpVelocity = 0;
    jumpGrounded = true;
  } else {
    if (!jumpGrounded || Math.abs(jumpVelocity) > 0) {
      current.y += jumpVelocity * dt;
      jumpVelocity -= 21 * dt;
      if (current.y <= groundY) {
        current.y = groundY;
        jumpVelocity = 0;
        jumpGrounded = true;
      }
    } else {
      current.y = groundY;
    }
  }

  walker.group.rotation.y = walkerYaw;
  walker.group.visible = false;
  const eye = current.clone().add(new THREE.Vector3(0, 1.63, 0));
  camera.position.lerp(eye, 1 - Math.exp(-14 * dt));
  camera.rotation.order = 'YXZ';
  camera.rotation.set(walkCameraPitch, walkerYaw, 0);
  $('#speed').textContent = waterSurface !== null ? '009' : Math.round(walkerSpeed * 3.6);
  $('#alt').textContent = Math.max(0, Math.round((current.y - (waterSurface ?? world.heightAt(current.x, current.z))) * 3));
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
  const nextRoad = world.findNearestRoad?.(nextX, nextZ);
  const onRoad = world.mapSource !== 'OpenStreetMap'
    || (nextRoad && nextRoad.distance <= nextRoad.width * .5 + 2.8);
  if (onRoad && world.waterAt(nextX, nextZ) === null && !collidesWithWorld(nextX, nextZ, 2.2, car)) {
    car.group.position.x = nextX;
    car.group.position.z = nextZ;
  } else {
    car.speed = 0;
  }
  const roadSurface = world.findNearestRoad?.(car.group.position.x, car.group.position.z);
  car.group.position.y = roadSurface?.height ?? world.heightAt(car.group.position.x, car.group.position.z) + .22;
  car.group.rotation.y = car.yaw;

  const driverEye = car.group.position.clone().add(new THREE.Vector3(0, 1.55, 0));
  camera.position.lerp(driverEye, 1 - Math.exp(-12 * dt));
  camera.rotation.order = 'YXZ';
  camera.rotation.set(0, car.yaw, 0);
  $('#speed').textContent = Math.round(Math.abs(car.speed) * 3.6);
  $('#alt').textContent = Math.round(car.group.position.y * 3);
}

function crashAircraft(reason) {
  if (mode === 'crash') return;
  crashReason = reason;
  mode = 'crash';
  speed = 0;
  verticalSpeed = 0;
  aircraftRoot.rotation.z = .18;
  aircraftRoot.rotation.x = -.12;
  const overlay = $('#crashOverlay');
  if (overlay) {
    const reasonNode = $('#crashReason');
    if (reasonNode) reasonNode.textContent = reason;
    overlay.classList.remove('hidden');
  }
  toast('KOLLISION — Flugzeug beschädigt.');
  updateModeUI();
}

function checkAircraftSweep(start, end) {
  const distance = start.distanceTo(end);
  const steps = Math.max(1, Math.ceil(distance / 2.5));
  const point = new THREE.Vector3();
  for (let i = 1; i <= steps; i++) {
    point.copy(start).lerp(end, i / steps);
    const hit = world.querySolid?.(point.x, point.y + 6, point.z, 17, 6);
    if (hit) return hit;
  }
  return null;
}

function updateFlight(dt) {
  const previousPosition = aircraftRoot.position.clone();
  const acceleration = (keys.has('KeyR') || keys.has('Equal') || keys.has('NumpadAdd') ? 1 : 0)
    - (keys.has('KeyF') || keys.has('Minus') || keys.has('NumpadSubtract') ? 1 : 0);
  const boost = keys.has('ShiftLeft') || keys.has('ShiftRight');
  speed += acceleration * 17 * dt;
  if (boost) speed += 4 * dt;
  speed -= Math.max(0, speed) * .0018 * dt;
  speed = THREE.MathUtils.clamp(speed, 0, 235);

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

  const hit = checkAircraftSweep(previousPosition, aircraftRoot.position);
  if (hit) {
    aircraftRoot.position.copy(previousPosition);
    crashAircraft(hit.type === 'tree' ? 'Baum getroffen' : 'Gebäude oder Flughafenanlage getroffen');
    return;
  }

  verticalSpeed = forward.y * speed;
  const waterSurface = world.waterAt(aircraftRoot.position.x, aircraftRoot.position.z);
  const terrain = world.heightAt(aircraftRoot.position.x, aircraftRoot.position.z);
  if (waterSurface !== null && aircraftRoot.position.y <= waterSurface + .4) {
    aircraftRoot.position.copy(previousPosition);
    crashAircraft('Wasserkollision — das Flugzeug ist im Fluss gelandet.');
    return;
  }
  if (aircraftRoot.position.y <= terrain + .4) {
    if (isOnRunway(aircraftRoot.position)) {
      aircraftRoot.position.y = terrain + .4;
      verticalSpeed = 0;
      speed = Math.max(0, speed - (keys.has('KeyF') ? 7 : 3.8) * dt);
      groundContactMessage = false;
    } else {
      aircraftRoot.position.copy(previousPosition);
      crashAircraft('Bodenkollision außerhalb des Rollfelds.');
      return;
    }
  } else {
    groundContactMessage = false;
  }

  const limits = world.bounds;
  if (aircraftRoot.position.x < limits.minX + 80 || aircraftRoot.position.x > limits.maxX - 80
    || aircraftRoot.position.z < limits.minZ + 80 || aircraftRoot.position.z > limits.maxZ - 80) {
    aircraftRoot.position.copy(previousPosition);
    crashAircraft('Kartenrand erreicht.');
    return;
  }

  const cameraOffset = new THREE.Vector3(0, 12, 38).applyQuaternion(aircraftRoot.quaternion);
  camera.position.lerp(aircraftRoot.position.clone().add(cameraOffset), 1 - Math.exp(-3.5 * dt));
  camera.lookAt(aircraftRoot.position.clone().addScaledVector(forward, 34));
  $('#speed').textContent = Math.round(speed * 3.6);
  $('#alt').textContent = Math.max(0, Math.round((aircraftRoot.position.y - terrain) * 3));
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
      aircraftRoot.position.set(parkedX, parkedGround + .45, parkedZ);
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

const trainRoot = new THREE.Group();
const trainFallback = new THREE.Group();
const trainPaint = new THREE.MeshStandardMaterial({ color: 0x294b65, metalness: .34, roughness: .38 });
const trainRoof = new THREE.MeshStandardMaterial({ color: 0x28323a, metalness: .55, roughness: .36 });
const trainGlass = new THREE.MeshStandardMaterial({ color: 0x315e70, metalness: .18, roughness: .15 });
const trainMetal = new THREE.MeshStandardMaterial({ color: 0x8e999e, metalness: .78, roughness: .28 });
function makeTrainCar(length, locomotive = false) {
  const car = new THREE.Group();
  const bodyLength = length;
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.65, bodyLength), trainPaint);
  body.position.y = 2.15; body.castShadow = true; car.add(body);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.15, .3, bodyLength + .2), trainRoof);
  roof.position.y = 3.55; car.add(roof);
  const windowCount = Math.max(4, Math.floor(bodyLength / 2.2));
  for (const side of [-1, 1]) {
    for (let i = 0; i < windowCount; i++) {
      const z = -bodyLength / 2 + 1.1 + i * (bodyLength - 2.2) / Math.max(1, windowCount - 1);
      const windowMesh = new THREE.Mesh(new THREE.BoxGeometry(.045, 1.05, 1.3), trainGlass);
      windowMesh.position.set(side * 1.57, 2.55, z);
      car.add(windowMesh);
    }
    for (const z of [-bodyLength * .32, bodyLength * .32]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.48, .48, .25, 16), trainMetal);
      wheel.position.set(side * 1.25, .65, z);
      wheel.rotation.z = Math.PI / 2;
      car.add(wheel);
    }
  }
  if (locomotive) {
    const nose = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.25, 2.2), trainPaint);
    nose.position.set(0, 1.85, -bodyLength / 2 - .35);
    car.add(nose);
    const windscreen = new THREE.Mesh(new THREE.BoxGeometry(2.2, .75, .08), trainGlass);
    windscreen.position.set(0, 3.05, -bodyLength / 2 - 1.48);
    car.add(windscreen);
    const lights = new THREE.Mesh(new THREE.BoxGeometry(1.8, .2, .12), trainMetal);
    lights.position.set(0, 1.55, -bodyLength / 2 - 1.5);
    car.add(lights);
  }
  return car;
}
trainFallback.add(makeTrainCar(18, true));
for (let i = 0; i < 4; i++) {
  const coach = makeTrainCar(17, false);
  coach.position.z = 18 + i * 17;
  trainFallback.add(coach);
}
trainRoot.add(trainFallback);
scene.add(trainRoot);
const hasTrainRoute = world.trainRoute?.length > 1 && (world.stations?.length || 0) > 0;
const trainRoute = hasTrainRoute
  ? world.trainRoute
  : (world.mapSource === 'OpenStreetMap'
    ? [{ x: world.runway.x, z: world.runway.z }, { x: world.runway.x, z: world.runway.z + 1 }]
    : Array.from({ length: 60 }, (_, i) => ({ x: 1650, z: -2200 + i * 84 })));
if (!hasTrainRoute && world.mapSource === 'OpenStreetMap') trainRoot.visible = false;
const trainSegmentLengths = [];
let trainRouteLength = 0;
for (let i = 1; i < trainRoute.length; i++) {
  const length = Math.hypot(trainRoute[i].x - trainRoute[i - 1].x, trainRoute[i].z - trainRoute[i - 1].z);
  trainSegmentLengths.push(length);
  trainRouteLength += length;
}
let trainDistance = 0;
let trainDirection = 1;
let trainSpeed = 12;
let trainOccupied = false;
function findNearestTrainDistance(point) {
  let nearest = { distance: Infinity, along: 0 };
  let traversed = 0;
  for (let i = 1; i < trainRoute.length; i++) {
    const a = trainRoute[i - 1], b = trainRoute[i];
    const near = distanceToRouteSegment(point.x, point.z, a, b);
    if (near.distance < nearest.distance) nearest = { distance: near.distance, along: traversed + near.t * trainSegmentLengths[i - 1] };
    traversed += trainSegmentLengths[i - 1];
  }
  return nearest;
}
function distanceToRouteSegment(x, z, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, len2 = dx * dx + dz * dz;
  const t = len2 > .001 ? THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / len2, 0, 1) : 0;
  const px = a.x + dx * t, pz = a.z + dz * t;
  return { distance: Math.hypot(x - px, z - pz), t, x: px, z: pz };
}
const initialStation = hasTrainRoute ? (world.stations || []).slice().sort((a, b) => findNearestTrainDistance(a).distance - findNearestTrainDistance(b).distance)[0] : null;
if (initialStation) trainDistance = findNearestTrainDistance(initialStation).along;
function sampleTrainRoute(distance, direction = 1) {
  let remaining = THREE.MathUtils.clamp(distance, 0, trainRouteLength), segment = 0;
  while (segment < trainSegmentLengths.length - 1 && remaining > trainSegmentLengths[segment]) {
    remaining -= trainSegmentLengths[segment++];
  }
  const a = trainRoute[segment], b = trainRoute[Math.min(trainRoute.length - 1, segment + 1)];
  const length = Math.max(.001, trainSegmentLengths[segment] || 1);
  const t = THREE.MathUtils.clamp(remaining / length, 0, 1);
  const dx = (b.x - a.x) / length * direction, dz = (b.z - a.z) / length * direction;
  return {
    x: a.x + (b.x - a.x) * t,
    z: a.z + (b.z - a.z) * t,
    yaw: Math.atan2(-dx, -dz),
    dx, dz
  };
}

const cloudGroups = [];
const cloudMaterial = new THREE.MeshStandardMaterial({ color: 0xf6f8f8, roughness: 1, transparent: true, opacity: .9 });
const cloudPuff = new THREE.SphereGeometry(1, 9, 7);
for (let i = 0; i < 38; i++) {
  const cloud = new THREE.Group();
  const scale = 38 + (i % 5) * 14;
  for (let p = 0; p < 6; p++) {
    const puff = new THREE.Mesh(cloudPuff, cloudMaterial);
    puff.position.set((p % 3 - 1) * scale * .55, (p % 2) * scale * .18, (Math.floor(p / 3) - .5) * scale * .65);
    puff.scale.set(scale * (.65 + (p % 3) * .12), scale * .34, scale * .46);
    cloud.add(puff);
  }
  const x = world.bounds.minX + (i * 839 % Math.max(1, world.bounds.maxX - world.bounds.minX));
  const z = world.bounds.minZ + (i * 1487 % Math.max(1, world.bounds.maxZ - world.bounds.minZ));
  cloud.position.set(x, world.heightAt(x, z) + 540 + (i % 5) * 95, z);
  scene.add(cloud);
  cloudGroups.push({ group: cloud, drift: 1.2 + (i % 4) * .25 });
}
function updateClouds(dt) {
  for (const cloud of cloudGroups) {
    cloud.group.position.x += cloud.drift * dt;
    if (cloud.group.position.x > world.bounds.maxX + 500) cloud.group.position.x = world.bounds.minX - 500;
  }
}
function updateTrain(dt) {
  if (!hasTrainRoute && world.mapSource === 'OpenStreetMap') return;
  if (mode === 'train') {
    const throttle = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    if (throttle > 0) trainSpeed = Math.min(48, trainSpeed + 5.5 * dt);
    else if (throttle < 0) trainSpeed = Math.max(0, trainSpeed - 11 * dt);
    else trainSpeed = THREE.MathUtils.damp(trainSpeed, 0, .35, dt);
  } else {
    trainSpeed = THREE.MathUtils.damp(trainSpeed, 12, .5, dt);
  }
  trainDistance += trainDirection * trainSpeed * dt;
  if (trainDistance >= trainRouteLength) {
    trainDistance = trainRouteLength;
    trainDirection = -1;
    trainSpeed = Math.min(trainSpeed, 8);
  } else if (trainDistance <= 0) {
    trainDistance = 0;
    trainDirection = 1;
    trainSpeed = Math.min(trainSpeed, 8);
  }
  const p = sampleTrainRoute(trainDistance, trainDirection);
  trainRoot.position.set(p.x, world.heightAt(p.x, p.z) + .42, p.z);
  trainRoot.rotation.set(0, p.yaw, 0);
  if (mode === 'train') {
    const direction = new THREE.Vector3(p.dx, 0, p.dz).normalize();
    const eye = trainRoot.position.clone().add(new THREE.Vector3(0, 5.4, 0)).addScaledVector(direction, -17);
    camera.position.lerp(eye, 1 - Math.exp(-7 * dt));
    camera.lookAt(trainRoot.position.clone().addScaledVector(direction, 13).add(new THREE.Vector3(0, 2.3, 0)));
    $('#speed').textContent = Math.round(trainSpeed * 3.6);
    $('#alt').textContent = Math.round(trainRoot.position.y * 3);
  }
}

function updateWorld(dt) {
  simulationTime += dt;
  updateTraffic(dt);
  updateTrain(dt);
  updateClouds(dt);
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
  else if (mode === 'drive') updateDriving(dt);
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
  if (insidePlace?.hideExterior) {
    insidePlace.group.visible = false;
    insidePlace.exterior.visible = true;
  }
  insidePlace = null;
  currentVehicle = null;
  trainOccupied = false;
  for (const vehicle of vehicles) {
    vehicle.occupied = false;
    vehicle.speed = 0;
  }
  walker.group.visible = false;
  walkVelocity.set(0, 0, 0);
  parachuteGroup.visible = false;
  parachuteOpen = false;
  fallVelocity = -24;
  jumpVelocity = 0;
  jumpGrounded = true;
  aircraftRoot.visible = true;
  speed = 58;
  heading = runway.yaw;
  pitch = roll = 0;
  verticalSpeed = 1.25;
  groundContactMessage = false;
  mousePitch = mouseRoll = 0;
  const spawn = getFlightSpawn();
  aircraftRoot.position.set(spawn.x, spawn.y, spawn.z);
  aircraftRoot.rotation.set(0, runway.yaw, 0);
  // Keep the camera aimed at the aircraft after reset. A zero rotation points
  // straight at the horizon, which made the entire world disappear into blue sky.
  camera.position.set(
    spawn.x + Math.sin(runway.yaw) * 105,
    spawn.y + 38,
    spawn.z + Math.cos(runway.yaw) * 105
  );
  camera.lookAt(aircraftRoot.position);
  camera.updateProjectionMatrix();
  $('#menu').classList.add('hidden');
  $('#crashOverlay')?.classList.add('hidden');
  togglePause(false);
  updateModeUI();
}

addEventListener('keydown', (event) => {
  keys.add(event.code);
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  if (event.code === 'KeyR' && mode === 'crash') { resetGame(); return; }
  if (event.code === 'Escape') {
    if (!$('#menu').classList.contains('hidden')) return;
    if (!paused) togglePause(true);
    else togglePause(false);
    return;
  }
  if (event.code === 'KeyE' && !event.repeat) interact();
  if (event.code === 'KeyF' && !event.repeat) boardAircraft();
  if (event.code === 'KeyV' && !event.repeat) summonCar();
  if (event.code === 'KeyT' && !event.repeat) boardTrain();
  if (event.code === 'Space' && !event.repeat) {
    if (mode === 'walk') {
      if (jumpGrounded && !insidePlace && world.waterAt(walker.group.position.x, walker.group.position.z) === null) {
        jumpVelocity = 8.4;
        jumpGrounded = false;
      }
    } else if (mode === 'flight' || mode === 'parachute') {
      deployParachute();
    }
  }
  if (event.code === 'Digit1') selectAircraft('A320');
  if (event.code === 'Digit2') selectAircraft('B737');
});
addEventListener('keyup', (event) => keys.delete(event.code));
addEventListener('blur', () => keys.clear());

$('#start').disabled = false;
$('#start').textContent = 'SPIEL STARTEN';
$('#parachuteButton')?.addEventListener('click', deployParachute);
$('#jumpButton')?.addEventListener('click', () => {
  if (mode === 'walk' && jumpGrounded && !insidePlace && world.waterAt(walker.group.position.x, walker.group.position.z) === null) {
    jumpVelocity = 8.4;
    jumpGrounded = false;
  }
});
$('#boardButton')?.addEventListener('click', boardAircraft);
$('#callCarButton')?.addEventListener('click', summonCar);
$('#trainButton')?.addEventListener('click', boardTrain);
$('#crashReset')?.addEventListener('click', resetGame);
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

if (status) status.textContent = 'ECHTE KARTE GELADEN · LOKALE 3D-MODELLE WERDEN GELADEN';
window.SKYBOUND_READY = true;
animate();
loadAircraft();
installWorldModels(THREE, loader, world, (text) => {
  if (status) status.textContent = text;
}, scene).then(() => {
  for (const vehicle of [...vehicles, ...trafficVehicles]) applyVehicleModel(vehicle.group);
}).catch((error) => {
  console.warn('Weltmodelle konnten nicht vollständig geladen werden:', error);
  if (status) status.textContent = 'WELT GELADEN · EINIGE 3D-MODELLE NUTZEN ERSATZMODELLE';
});
