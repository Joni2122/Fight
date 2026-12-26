import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.161.0/examples/jsm/loaders/GLTFLoader.js';
import { createCityChunk } from './city-world.js';
import { createAirportChunk, isOnRunway } from './airport.js';
import { createWorldDetails } from './world-details.js';
import { createWalker } from './character.js';
import { createBakery, createHome } from './places.js';

// World dimensions are declared before any geometry uses them.
const TILE = 48;
const CHUNK = 16;
const CHUNK_SIZE = TILE * CHUNK;
const $ = (selector) => document.querySelector(selector);
const canvas = $('#gameCanvas');
const status = $('#worldStatus');
const message = $('#interactionMessage');
const loader = new GLTFLoader();

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fc8df);
scene.fog = new THREE.Fog(0x9fc8df, 2600, 9800);

const camera = new THREE.PerspectiveCamera(67, innerWidth / innerHeight, .1, 12000);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;

scene.add(new THREE.HemisphereLight(0xdcefff, 0x53604b, 2.1));
const sun = new THREE.DirectionalLight(0xffedce, 2.3);
sun.position.set(-900, 1450, 650);
scene.add(sun);

const TILE_COLOR = new THREE.Color();
const terrainMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .97 });
const riverMaterial = new THREE.MeshStandardMaterial({
  color: 0x3989a9, metalness: .12, roughness: .18, transparent: true, opacity: .88
});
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
    group.add(mesh);
  };
  add(new THREE.CylinderGeometry(.7, .85, 23, 16), metal, [0, 0, 0], [Math.PI / 2, 0, 0]);
  add(new THREE.ConeGeometry(.7, 5, 16), metal, [0, 0, -14], [-Math.PI / 2, 0, 0]);
  add(new THREE.BoxGeometry(31, .55, 5.2), metal, [0, -.2, 1.5], [0, 0, 0]);
  add(new THREE.BoxGeometry(8, .35, 3.4), metal, [0, .05, 8]);
  add(new THREE.BoxGeometry(3.2, 3.8, .35), metal, [-3.6, 2, 8], [0, 0, -.08]);
  add(new THREE.BoxGeometry(3.2, 3.8, .35), metal, [3.6, 2, 8], [0, 0, .08]);
  add(new THREE.SphereGeometry(1.05, 16, 10), glass, [0, .8, -4], [0, 0, 0], [.9, .55, 2.2]);
  for (const x of [-2.4, 2.4]) {
    add(new THREE.CylinderGeometry(.35, .45, 7, 12), dark, [x, -.55, 5], [Math.PI / 2, 0, 0]);
  }
  return group;
}
const fallbackAircraft = makeFallbackAircraft();
aircraftRoot.add(fallbackAircraft);

const WORLD_RUNWAYS = [
  { x: 384, z: 384, halfWidth: 34, halfLength: 325 },
  { x: 3072, z: -2048, halfWidth: 36, halfLength: 280 }
];

function riverCenter(x) {
  return 1180 + Math.sin(x * .00072) * 245 + Math.sin(x * .0018) * 46;
}
function baseHeight(x, z) {
  const broad = Math.sin(x * .00105 + Math.sin(z * .00062) * 1.25) * Math.cos(z * .00082) * 125;
  const rolling = Math.sin(x * .0027 + z * .0013) * Math.cos(z * .0025 - x * .0011) * 44;
  const ridgeA = Math.pow(Math.max(0, Math.sin((x + z * .72) * .00048) + Math.cos((z - x * .38) * .00034) * .54), 2.35) * 590;
  const ridgeB = Math.pow(Math.max(0, Math.sin((x * .81 - z * .93) * .00031) * .8), 3) * 360;
  const detail = Math.sin(x * .009 + Math.cos(z * .007)) * Math.cos(z * .011) * 8;
  const riverValley = -92 * Math.exp(-Math.pow((z - riverCenter(x)) / 230, 2));
  return Math.max(2, 38 + broad + rolling + ridgeA + ridgeB + detail + riverValley);
}

for (const runway of WORLD_RUNWAYS) {
  runway.ground = baseHeight(runway.x, runway.z);
}
function sampleHeight(x, z) {
  for (const runway of WORLD_RUNWAYS) {
    if (Math.abs(x - runway.x) < runway.halfWidth + 18 && Math.abs(z - runway.z) < runway.halfLength + 20) {
      return runway.ground;
    }
  }
  return baseHeight(x, z);
}

const world = new Map();
const activeChunks = new Map();
const activeCities = new Map();
const activeAirports = new Map();
const activeDetails = new Map();
const queue = [];
const queued = new Set();

function tileAt(x, z) {
  const key = x + ',' + z;
  if (!world.has(key)) {
    const noise = Math.abs(Math.sin(x * 127.1 + z * 311.7) * 43758.5453) % 1;
    const h = sampleHeight((x + .5) * TILE, (z + .5) * TILE);
    world.set(key, {
      x, z, elevation: h / .035,
      water: noise < .04,
      biome: h > 390 ? 'snow' : h > 255 ? 'alpine' : noise > .78 ? 'forest' : 'plains',
      cityDensity: h < 190 && noise > .69 ? Math.min(.95, (noise - .69) * 4.1) : 0,
      roughness: .22 + noise * .7
    });
  }
  return world.get(key);
}

function terrainColor(height, x, z) {
  if (height > 420) return new THREE.Color(0xf0f4f4);
  if (height > 330) return new THREE.Color(0xc3d1d2);
  if (height > 245) return new THREE.Color(0x828b84);
  if (height < 72) return new THREE.Color(0x9a986e);
  if (Math.abs(Math.sin(x * .00055 + z * .00031)) < .035) return new THREE.Color(0x688b82);
  return new THREE.Color(0x68865a);
}

function makeRiverChunk(cx, cz) {
  const points = 26;
  const vertices = [];
  const indices = [];
  for (let i = 0; i <= points; i++) {
    const x = cx * CHUNK_SIZE + (i / points) * CHUNK_SIZE;
    const center = riverCenter(x);
    for (const side of [-1, 1]) {
      const z = center + side * 24;
      const y = sampleHeight(x, center) - 2.2;
      vertices.push(x - cx * CHUNK_SIZE, y, z - cz * CHUNK_SIZE);
    }
  }
  for (let i = 0; i < points; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const river = new THREE.Mesh(geometry, riverMaterial);
  river.position.set(cx * CHUNK_SIZE, 0, cz * CHUNK_SIZE);
  river.userData.sharedMaterial = true;
  return river;
}

function makeChunk(cx, cz) {
  const centerX = (cx + .5) * CHUNK_SIZE;
  const centerZ = (cz + .5) * CHUNK_SIZE;
  const far = Math.hypot(centerX - aircraftRoot.position.x, centerZ - aircraftRoot.position.z) > CHUNK_SIZE * 1.15;
  const segments = far ? 12 : 24;
  const positions = [];
  const colors = [];
  const indices = [];

  for (let z = 0; z <= segments; z++) {
    for (let x = 0; x <= segments; x++) {
      const wx = cx * CHUNK_SIZE + (x / segments) * CHUNK_SIZE;
      const wz = cz * CHUNK_SIZE + (z / segments) * CHUNK_SIZE;
      const height = sampleHeight(wx, wz);
      positions.push((x / segments) * CHUNK_SIZE, height, (z / segments) * CHUNK_SIZE);
      const color = terrainColor(height, wx, wz);
      colors.push(color.r, color.g, color.b);
    }
  }
  for (let z = 0; z < segments; z++) {
    for (let x = 0; x < segments; x++) {
      const a = z * (segments + 1) + x;
      const b = a + 1;
      const c = a + segments + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const terrain = new THREE.Mesh(geometry, terrainMaterial);
  terrain.position.set(cx * CHUNK_SIZE, 0, cz * CHUNK_SIZE);
  scene.add(terrain);
  const river = makeRiverChunk(cx, cz);
  scene.add(river);

  const id = cx + ',' + cz;
  const city = createCityChunk(cx, cz, world, TILE, CHUNK);
  scene.add(city.group);
  activeCities.set(id, city);

  const details = createWorldDetails(cx, cz, TILE, CHUNK, sampleHeight);
  scene.add(details.group);
  activeDetails.set(id, details);

  const airport = createAirportChunk(cx, cz, TILE, CHUNK, sampleHeight);
  if (airport) {
    scene.add(airport.group);
    activeAirports.set(id, airport);
  }
  return { terrain, river };
}

function disposeGroup(group) {
  scene.remove(group);
  group.traverse((object) => {
    if (object.isMesh) {
      object.geometry?.dispose();
      if (object.material && !object.material.userData.shared) object.material.dispose();
    }
  });
}

function updateTerrain() {
  const tx = Math.floor(aircraftRoot.position.x / CHUNK_SIZE);
  const tz = Math.floor(aircraftRoot.position.z / CHUNK_SIZE);
  for (let z = tz - 1; z <= tz + 1; z++) {
    for (let x = tx - 1; x <= tx + 1; x++) {
      const id = x + ',' + z;
      if (!activeChunks.has(id) && !queued.has(id)) {
        queue.push({ x, z, id });
        queued.add(id);
      }
    }
  }

  for (const [id, chunk] of activeChunks) {
    const [x, z] = id.split(',').map(Number);
    if (Math.abs(x - tx) > 1 || Math.abs(z - tz) > 1) {
      scene.remove(chunk.terrain);
      chunk.terrain.geometry.dispose();
      scene.remove(chunk.river);
      chunk.river.geometry.dispose();
      activeChunks.delete(id);
      for (const map of [activeCities, activeDetails, activeAirports]) {
        const part = map.get(id);
        if (part) {
          disposeGroup(part.group);
          map.delete(id);
        }
      }
    }
  }

  if (queue.length) {
    queue.sort((a, b) => Math.hypot(a.x - tx, a.z - tz) - Math.hypot(b.x - tx, b.z - tz));
    const next = queue.shift();
    queued.delete(next.id);
    if (Math.abs(next.x - tx) <= 1 && Math.abs(next.z - tz) <= 1 && !activeChunks.has(next.id)) {
      activeChunks.set(next.id, makeChunk(next.x, next.z));
    }
  }

  if (activeChunks.size > 0 && !worldReady) {
    worldReady = true;
    $('#start').disabled = false;
    status.textContent = 'WELT BEREIT · FLUGHAFEN UND STADT GELADEN';
  }
  if (worldReady && status) status.textContent = 'WELT AKTIV · ' + activeChunks.size + ' GELÄNDE-CHUNKS';
}

function preloadWorld() {
  const cx = Math.floor(aircraftRoot.position.x / CHUNK_SIZE);
  const cz = Math.floor(aircraftRoot.position.z / CHUNK_SIZE);
  for (let z = cz - 1; z <= cz + 1; z++) {
    for (let x = cx - 1; x <= cx + 1; x++) {
      for (let tz = z * CHUNK - 2; tz <= (z + 1) * CHUNK + 2; tz++) {
        for (let tx = x * CHUNK - 2; tx <= (x + 1) * CHUNK + 2; tx++) tileAt(tx, tz);
      }
    }
  }
  updateTerrain();
}

function cloneModel(source, targetExtent) {
  if (!source) return null;
  const model = source.clone(true);
  const before = new THREE.Box3().setFromObject(model);
  const size = before.getSize(new THREE.Vector3());
  const horizontal = Math.max(size.x, size.z);
  const scale = horizontal > 0 ? targetExtent / horizontal : 1;
  model.scale.setScalar(scale);
  const after = new THREE.Box3().setFromObject(model);
  model.position.y -= after.min.y;
  model.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = false;
      object.receiveShadow = true;
      if (object.material) object.material.side = THREE.FrontSide;
    }
  });
  return model;
}

function loadModel(path) {
  return loader.loadAsync(path).then((gltf) => gltf.scene).catch((error) => {
    console.warn('3D-Modell konnte nicht geladen werden:', path, error);
    return null;
  });
}

const assetFiles = {
  a320: 'https://raw.githubusercontent.com/amvlab/aircraft-models/main/models/A320_nologo.glb',
  b737: 'https://raw.githubusercontent.com/amvlab/aircraft-models/main/models/B737_nologo.glb',
  shop: 'https://raw.githubusercontent.com/kayquer/kit-cidade-lowpoly/main/variants/pbr/comercial/loja_esquina.glb',
  house: 'https://raw.githubusercontent.com/kayquer/kit-cidade-lowpoly/main/variants/pbr/residencial/casa_media.glb',
  airport: 'https://raw.githubusercontent.com/kayquer/kit-cidade-lowpoly/main/variants/pbr/transporte/aeroporto.glb',
  station: 'https://raw.githubusercontent.com/kayquer/kit-cidade-lowpoly/main/variants/pbr/transporte/estacao_trem.glb',
  rail: 'https://raw.githubusercontent.com/kayquer/kit-cidade-lowpoly/main/variants/pbr/ruas/trilho_reta.glb',
  railCurve: 'https://raw.githubusercontent.com/kayquer/kit-cidade-lowpoly/main/variants/pbr/ruas/trilho_curva.glb',
  bridge: 'https://raw.githubusercontent.com/kayquer/kit-cidade-lowpoly/main/variants/pbr/ruas/ponte.glb',
  forest: 'https://raw.githubusercontent.com/kayquer/kit-cidade-lowpoly/main/variants/pbr/terreno/arvores_mata.glb',
  car: 'https://raw.githubusercontent.com/kayquer/kit-cidade-lowpoly/main/models/veiculos/carro.glb'
};
const models = {};
let selectedAircraft = 'A320';
let worldReady = false;
let assetsReady = false;

function selectAircraft(name) {
  const source = name === 'B737' ? models.b737 : models.a320;
  if (!source) {
    selectedAircraft = name;
    return;
  }
  selectedAircraft = name;
  aircraftRoot.clear();
  const model = source.clone(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const length = Math.max(size.x, size.z);
  model.scale.setScalar(length > 0 ? 34 / length : 1);
  const fitted = new THREE.Box3().setFromObject(model);
  model.position.y -= fitted.min.y;
  model.rotation.y = Math.PI;
  model.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = false;
      object.receiveShadow = true;
    }
  });
  aircraftRoot.add(model);
  showMessage('Flugzeug: ' + name);
}

const walker = createWalker(THREE);
scene.add(walker.group);
walker.group.visible = false;
let walkerYaw = 0;
let walkerSpeed = 0;
let walkTime = 0;
let interactionCooldown = 0;
const places = [];
let insidePlace = null;

function addPlace(place) {
  places.push(place);
  scene.add(place.group);
}

function createWorldAssets() {
  const groundAirport = sampleHeight(384, 384);
  const airportDetail = cloneModel(models.airport, 290);
  if (airportDetail) {
    airportDetail.position.set(384 + 220, groundAirport, 384 - 40);
    scene.add(airportDetail);
  }

  const shop = cloneModel(models.shop, 44);
  if (shop) {
    shop.position.set(825, sampleHeight(825, 250), 250);
    shop.rotation.y = Math.PI / 2;
    scene.add(shop);
  }

  const house = cloneModel(models.house, 38);
  if (house) {
    house.position.set(910, sampleHeight(910, 250), 250);
    scene.add(house);
  }

  const station = cloneModel(models.station, 100);
  if (station) {
    station.position.set(1450, sampleHeight(1450, -500), -500);
    scene.add(station);
  }

  const rail = models.rail;
  if (rail) {
    for (let i = -10; i <= 10; i++) {
      const piece = cloneModel(rail, 44);
      if (!piece) continue;
      piece.position.set(1450, sampleHeight(1450, -500 + i * 44) + .1, -500 + i * 44);
      scene.add(piece);
    }
  }

  const curve = cloneModel(models.railCurve, 44);
  if (curve) {
    curve.position.set(1450, sampleHeight(1450, -984) + .1, -984);
    curve.rotation.y = Math.PI / 2;
    scene.add(curve);
  }

  const bridge = cloneModel(models.bridge, 70);
  if (bridge) {
    bridge.position.set(1770, sampleHeight(1770, -1050), -1050);
    scene.add(bridge);
  }

  if (models.forest) {
    for (const [x, z, extent] of [[-480, -350, 130], [950, -820, 150], [1900, 500, 140], [2500, -1200, 160]]) {
      const forest = cloneModel(models.forest, extent);
      if (forest) {
        forest.position.set(x, sampleHeight(x, z), z);
        scene.add(forest);
      }
    }
  }

  if (models.car) {
    for (let i = 0; i < 8; i++) {
      const car = cloneModel(models.car, 7);
      if (car) {
        const x = 490 + (i % 4) * 18;
        const z = 420 + Math.floor(i / 4) * 12;
        car.position.set(x, sampleHeight(x, z), z);
        car.rotation.y = i % 2 ? Math.PI : 0;
        scene.add(car);
      }
    }
  }

  // The town's two walkable places are built with real interior space and usable doors.
  addPlace(createBakery(THREE, 520, sampleHeight(520, 325), 325));
  addPlace(createHome(THREE, 650, sampleHeight(650, 325), 325));
}

async function loadWorldAssets() {
  const entries = Object.entries(assetFiles);
  let loaded = 0;
  await Promise.all(entries.map(async ([name, path]) => {
    models[name] = await loadModel(path);
    loaded++;
    if (status) status.textContent = '3D-ASSETS ' + loaded + '/' + entries.length + ' · WELT WIRD AUFGEBAUT';
  }));
  if (models.a320) selectAircraft('A320');
  createWorldAssets();
  assetsReady = true;
  if (status) status.textContent = '3D-MODELLE GELADEN · STADT IST BEGEHBAR';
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
  if (node) {
    node.textContent = text;
    node.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.classList.remove('show'), 1900);
  }
}

let paused = true;
let mode = 'flight';
let crashed = false;
let mouseLocked = false;
let mouseRoll = 0;
let mousePitch = 0;
let speed = 0;
let heading = 0;
let pitch = 0;
let roll = 0;
let walkCameraPitch = .12;
let frame = 0;
let simulationTime = 0;

const primaryRunwayY = WORLD_RUNWAYS[0].ground;
aircraftRoot.position.set(384, primaryRunwayY + 9, 620);
const initialCamera = new THREE.Vector3(384, primaryRunwayY + 25, 690);
camera.position.copy(initialCamera);
camera.lookAt(aircraftRoot.position);

const traffic = [];
function createTraffic() {
  const sources = [models.b737, models.a320].filter(Boolean);
  for (let i = 0; i < 4; i++) {
    let plane = sources.length ? sources[i % sources.length].clone(true) : makeFallbackAircraft();
    const box = new THREE.Box3().setFromObject(plane);
    const size = box.getSize(new THREE.Vector3());
    plane.scale.setScalar(size.x > 0 ? 22 / Math.max(size.x, size.z) : .6);
    plane.position.set(380 + (i - 1.5) * 240, primaryRunwayY + 190 + i * 80, -600 - i * 460);
    plane.userData.phase = i * 1.6;
    plane.userData.baseY = plane.position.y;
    scene.add(plane);
    traffic.push(plane);
  }
}

function distanceXZ(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function isOnAnyRunway(position) {
  return WORLD_RUNWAYS.some((r) =>
    Math.abs(position.x - r.x) <= r.halfWidth &&
    Math.abs(position.z - r.z) <= r.halfLength
  ) || isOnRunway(position);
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
document.addEventListener('mousemove', (event) => {
  if (!mouseLocked || paused) return;
  if (mode === 'flight') {
    mouseRoll = THREE.MathUtils.clamp(mouseRoll + event.movementX * .0018, -.75, .75);
    mousePitch = THREE.MathUtils.clamp(mousePitch - event.movementY * .0015, -.5, .5);
  } else {
    walkerYaw -= event.movementX * .0023;
    walkCameraPitch = THREE.MathUtils.clamp(walkCameraPitch + event.movementY * .001, -.25, .48);
  }
});

function closeDoor(place) {
  place.doorOpen = false;
}
function openDoor(place) {
  place.doorOpen = true;
}

function interact() {
  if (paused || crashed || interactionCooldown > 0) return;
  interactionCooldown = .25;

  if (mode === 'flight') {
    const ground = sampleHeight(aircraftRoot.position.x, aircraftRoot.position.z);
    const altitude = aircraftRoot.position.y - ground;
    if (altitude > 15 || speed > 48 || !isOnAnyRunway(aircraftRoot.position)) {
      toast('Zum Aussteigen bitte sicher auf dem Boden stehen.');
      return;
    }
    mode = 'walk';
    walker.group.visible = true;
    walker.group.position.set(aircraftRoot.position.x + 7, ground + .02, aircraftRoot.position.z + 4);
    walkerYaw = heading;
    walkerSpeed = 0;
    toast('Du bist ausgestiegen. E am Flugzeug bringt dich zurück.');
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

  if (distanceXZ(walker.group.position, aircraftRoot.position) < 14) {
    mode = 'flight';
    walker.group.visible = false;
    toast('Du sitzt wieder im Flugzeug.');
    updateModeUI();
    return;
  }

  let nearest = null;
  let nearestDistance = Infinity;
  for (const place of places) {
    const d = distanceXZ(walker.group.position, place.doorPosition);
    if (d < nearestDistance) {
      nearestDistance = d;
      nearest = place;
    }
  }
  if (nearest && nearestDistance < 13) {
    insidePlace = nearest;
    openDoor(nearest);
    walker.group.position.copy(nearest.insidePosition);
    walkerYaw = Math.PI;
    toast(nearest.name + ' betreten. Drücke E, um wieder hinauszugehen.');
    return;
  }
  toast('Hier gibt es gerade nichts zum Interagieren.');
}

addEventListener('keydown', (event) => {
  keys.add(event.code);
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  if (event.code === 'Escape' && mouseLocked) {
    document.exitPointerLock();
    return;
  }
  if (event.code === 'Escape' && !paused) {
    togglePause(true);
    return;
  }
  if (event.code === 'KeyE' && !event.repeat) interact();
  if (event.code === 'Digit1') selectAircraft('A320');
  if (event.code === 'Digit2') selectAircraft('B737');
});
addEventListener('keyup', (event) => keys.delete(event.code));
addEventListener('blur', () => keys.clear());

function updateModeUI() {
  const modeElement = $('#mode');
  const help = $('#controlHint');
  if (modeElement) modeElement.textContent = mode === 'flight' ? 'PILOT' : 'ZU FUSS';
  if (help) help.textContent = mode === 'flight'
    ? 'E AUSSTEIGEN · R/F SCHUB · MAUS STEUERT · ESC PAUSE'
    : 'WASD LAUFEN · MAUS UMSCHAUEN · E INTERAGIEREN · SHIFT RENNEN';
  const planeStatus = $('#planeStatus');
  if (planeStatus) planeStatus.textContent = mode === 'flight' ? selectedAircraft : 'FUSS-ERKUNDUNG';
}
updateModeUI();

function nearestInteractionText() {
  if (mode === 'flight') {
    const ground = sampleHeight(aircraftRoot.position.x, aircraftRoot.position.z);
    if (isOnAnyRunway(aircraftRoot.position) && aircraftRoot.position.y - ground < 15 && speed < 48) {
      return 'E — AUSSTEIGEN';
    }
    return '';
  }
  if (insidePlace) return 'E — ' + insidePlace.name + ' VERLASSEN';
  if (distanceXZ(walker.group.position, aircraftRoot.position) < 14) return 'E — FLUGZEUG BESTEIGEN';

  let nearest = null;
  let nearestDistance = Infinity;
  for (const place of places) {
    const d = distanceXZ(walker.group.position, place.doorPosition);
    if (d < nearestDistance) {
      nearestDistance = d;
      nearest = place;
    }
  }
  if (nearest && nearestDistance < 13) return 'E — ' + nearest.name.toUpperCase() + ' BETRETEN';
  return '';
}

function collidesWithCity(x, z) {
  for (const city of activeCities.values()) {
    for (const box of city.colliders) {
      if (x > box.min.x - .55 && x < box.max.x + .55 && z > box.min.z - .55 && z < box.max.z + .55) {
        return true;
      }
    }
  }
  return false;
}

function updateWalking(dt) {
  const forward = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
  const turn = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  if (!mouseLocked) walkerYaw -= turn * dt * 2.2;
  const running = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const desiredSpeed = forward === 0 ? 0 : (running ? 7.2 : 4.4) * forward;
  walkerSpeed = THREE.MathUtils.damp(walkerSpeed, desiredSpeed, 8, dt);

  const nextX = walker.group.position.x + Math.sin(walkerYaw) * walkerSpeed * dt;
  const nextZ = walker.group.position.z - Math.cos(walkerYaw) * walkerSpeed * dt;
  let allowed = true;

  if (insidePlace) {
    const b = insidePlace.bounds;
    if (nextX < b.minX || nextX > b.maxX || nextZ < b.minZ || nextZ > b.maxZ) allowed = false;
  } else if (collidesWithCity(nextX, nextZ)) {
    allowed = false;
  }

  if (allowed) {
    walker.group.position.x = nextX;
    walker.group.position.z = nextZ;
  } else {
    walkerSpeed = 0;
  }
  walker.group.position.y = insidePlace
    ? insidePlace.insidePosition.y
    : sampleHeight(walker.group.position.x, walker.group.position.z) + .02;
  walker.group.rotation.y = walkerYaw;
  walkTime += dt;
  walker.update(dt, Math.abs(walkerSpeed), walkTime);

  const back = new THREE.Vector3(Math.sin(walkerYaw) * 6.2, 2.7 + walkCameraPitch * 5, Math.cos(walkerYaw) * 6.2);
  const desiredCamera = walker.group.position.clone().add(back);
  camera.position.lerp(desiredCamera, 1 - Math.exp(-5 * dt));
  camera.lookAt(walker.group.position.clone().add(new THREE.Vector3(0, 1.35, 0)));
}

function updateFlight(dt) {
  mouseRoll = THREE.MathUtils.damp(mouseRoll, 0, .8, dt);
  mousePitch = THREE.MathUtils.damp(mousePitch, 0, .8, dt);
  const acceleration = (keys.has('KeyR') || keys.has('Equal') || keys.has('NumpadAdd') ? 1 : 0)
    - (keys.has('KeyF') || keys.has('Minus') || keys.has('NumpadSubtract') ? 1 : 0);
  const boost = keys.has('ShiftLeft') || keys.has('ShiftRight');
  speed = THREE.MathUtils.clamp(
    speed + acceleration * 38 * dt - (acceleration === 0 && !boost ? 1.9 * dt : 0) + (boost ? 24 * dt : 0),
    0, 250
  );

  const pitchInput = mouseLocked ? mousePitch
    : (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
  const rollInput = mouseLocked ? mouseRoll
    : (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const yawInput = (keys.has('KeyQ') ? 1 : 0) - (keys.has('KeyE') ? 1 : 0);

  pitch = THREE.MathUtils.damp(pitch, pitchInput * .48, 2.4, dt);
  roll = THREE.MathUtils.damp(roll, rollInput * .72, 2.8, dt);
  heading += yawInput * dt * .45 - Math.sin(roll) * dt * .42;
  aircraftRoot.rotation.order = 'YXZ';
  aircraftRoot.rotation.set(pitch, heading, roll);

  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(aircraftRoot.quaternion);
  aircraftRoot.position.addScaledVector(forward, speed * dt);
  const lift = (speed / 220) * Math.max(0, Math.cos(pitch)) * .74;
  aircraftRoot.position.y += (pitchInput * speed * .42 + lift - .48) * dt;

  const ground = sampleHeight(aircraftRoot.position.x, aircraftRoot.position.z);
  if (aircraftRoot.position.y <= ground + 5) {
    if (isOnAnyRunway(aircraftRoot.position)) {
      aircraftRoot.position.y = ground + 5;
      if (speed < 100) speed = Math.max(0, speed - 28 * dt);
    } else {
      aircraftRoot.position.y = ground + 5;
      speed = Math.max(0, speed - 40 * dt);
      toast('Bodenkontakt — langsamer fliegen und wieder steigen.');
    }
  }

  for (const city of activeCities.values()) {
    for (const box of city.colliders) {
      if (aircraftRoot.position.x > box.min.x - 6 && aircraftRoot.position.x < box.max.x + 6
        && aircraftRoot.position.z > box.min.z - 6 && aircraftRoot.position.z < box.max.z + 6
        && aircraftRoot.position.y > box.min.y - 3 && aircraftRoot.position.y < box.max.y + 5) {
        speed = Math.max(0, speed - 45 * dt);
      }
    }
  }

  const desired = aircraftRoot.position.clone().add(new THREE.Vector3(0, 12, 38).applyQuaternion(aircraftRoot.quaternion));
  camera.position.lerp(desired, 1 - Math.exp(-3.3 * dt));
  camera.lookAt(aircraftRoot.position.clone().add(forward.multiplyScalar(34)));

  $('#speed').textContent = Math.round(speed * 3.6);
  $('#alt').textContent = Math.round(aircraftRoot.position.y * 3);
  $('#heading').textContent = (Math.round(THREE.MathUtils.radToDeg(heading) + 360) % 360).toString().padStart(3, '0');
}

function updateWorld(dt) {
  simulationTime += dt;
  frame++;
  interactionCooldown = Math.max(0, interactionCooldown - dt);
  updateTerrain();

  for (const plane of traffic) {
    const t = simulationTime * .15 + plane.userData.phase;
    plane.position.x = 384 + Math.sin(t) * 520;
    plane.position.y = plane.userData.baseY + Math.sin(t * 1.8) * 35;
    plane.position.z += dt * 55;
    if (plane.position.z > aircraftRoot.position.z + 1000) plane.position.z = aircraftRoot.position.z - 3000;
    plane.rotation.y = Math.sin(t) * .12;
    plane.rotation.z = Math.cos(t) * .09;
  }

  for (const place of places) {
    const target = place.doorOpen ? -1.12 : 0;
    place.doorPivot.rotation.y = THREE.MathUtils.damp(place.doorPivot.rotation.y, target, 8, dt);
  }

  showMessage(nearestInteractionText());
  if (mode === 'flight') updateFlight(dt);
  else updateWalking(dt);
}

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), .04);
  if (!paused) updateWorld(dt);
  renderer.render(scene, camera);
}

function resetGame() {
  paused = false;
  crashed = false;
  mode = 'flight';
  insidePlace = null;
  walker.group.visible = false;
  speed = 70;
  heading = pitch = roll = 0;
  aircraftRoot.position.set(384, primaryRunwayY + 9, 620);
  aircraftRoot.rotation.set(0, 0, 0);
  camera.position.set(384, primaryRunwayY + 25, 690);
  togglePause(false);
  $('#menu').classList.add('hidden');
  updateModeUI();
}

$('#start').addEventListener('click', () => {
  if (!worldReady) return;
  resetGame();
  requestMouseLock();
});
$('#reset').addEventListener('click', resetGame);
$('#pauseBtn').addEventListener('click', () => togglePause(!paused));
$('#resume').addEventListener('click', () => {
  togglePause(false);
  requestMouseLock();
});
$('#interactButton')?.addEventListener('click', interact);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
  renderer.setSize(innerWidth, innerHeight);
});

// The primary airport is the spawn point. The second model airport is added to the same world.
preloadWorld();
animate();
loadWorldAssets().then(() => {
  createTraffic();
  if (models.airport) {
    const secondary = cloneModel(models.airport, 340);
    if (secondary) {
      secondary.position.set(WORLD_RUNWAYS[1].x, WORLD_RUNWAYS[1].ground, WORLD_RUNWAYS[1].z);
      scene.add(secondary);
    }
  }
}).catch((error) => {
  console.error(error);
  if (status) status.textContent = 'WELT GELADEN · EINIGE 3D-ASSETS FEHLEN';
});
window.SKYBOUND_READY = true;
