import { createHandcraftedWorld } from './world-map.js';

const REGION = {
  south: 48.68,
  north: 48.79,
  west: 9.20,
  east: 9.40,
  centerLat: 48.735,
  centerLon: 9.30
};
const METERS_PER_LAT = 111320;
const METERS_PER_LON = 111320 * Math.cos(REGION.centerLat * Math.PI / 180);
const LIMITS = {
  minX: (REGION.west - REGION.centerLon) * METERS_PER_LON,
  maxX: (REGION.east - REGION.centerLon) * METERS_PER_LON,
  minZ: -(REGION.north - REGION.centerLat) * METERS_PER_LAT,
  maxZ: -(REGION.south - REGION.centerLat) * METERS_PER_LAT
};

function localPoint(lat, lon) {
  return {
    x: (lon - REGION.centerLon) * METERS_PER_LON,
    z: -(lat - REGION.centerLat) * METERS_PER_LAT
  };
}
function tilePoint(lat, lon, zoom) {
  const scale = Math.pow(2, zoom);
  const x = (lon + 180) / 360 * scale;
  const sin = Math.sin(lat * Math.PI / 180);
  const y = (1 - Math.log((1 + sin) / (1 - sin)) / (2 * Math.PI)) / 2 * scale;
  return { x, y };
}
function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const timeout = setTimeout(() => {
      img.src = '';
      reject(new Error('Zeitüberschreitung beim Laden eines Höhentiles.'));
    }, 12000);
    img.crossOrigin = 'anonymous';
    img.onload = () => { clearTimeout(timeout); resolve(img); };
    img.onerror = () => { clearTimeout(timeout); reject(new Error('Höhentile konnte nicht geladen werden: ' + url)); };
    img.src = url;
  });
}
async function loadTerrariumDem() {
  const zoom = 12;
  const nw = tilePoint(REGION.north, REGION.west, zoom);
  const se = tilePoint(REGION.south, REGION.east, zoom);
  const minTileX = Math.floor(nw.x), maxTileX = Math.floor(se.x);
  const minTileY = Math.floor(nw.y), maxTileY = Math.floor(se.y);
  const columns = maxTileX - minTileX + 1;
  const rows = maxTileY - minTileY + 1;
  const images = await Promise.all(Array.from({ length: columns * rows }, async (_, index) => {
    const tx = minTileX + index % columns;
    const ty = minTileY + Math.floor(index / columns);
    const url = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/' + zoom + '/' + tx + '/' + ty + '.png';
    return { tx, ty, image: await loadImage(url) };
  }));
  const canvas = document.createElement('canvas');
  canvas.width = columns * 256;
  canvas.height = rows * 256;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  for (const tile of images) {
    context.drawImage(tile.image, (tile.tx - minTileX) * 256, (tile.ty - minTileY) * 256, 256, 256);
  }
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  function sample(lat, lon) {
    const p = tilePoint(lat, lon, zoom);
    const px = Math.max(0, Math.min(canvas.width - 1.001, (p.x - minTileX) * 256));
    const py = Math.max(0, Math.min(canvas.height - 1.001, (p.y - minTileY) * 256));
    const x0 = Math.floor(px), y0 = Math.floor(py);
    const x1 = Math.min(canvas.width - 1, x0 + 1);
    const y1 = Math.min(canvas.height - 1, y0 + 1);
    const fx = px - x0, fy = py - y0;
    function elevation(x, y) {
      const i = (y * canvas.width + x) * 4;
      return pixels[i] * 256 + pixels[i + 1] + pixels[i + 2] / 256 - 32768;
    }
    const a = elevation(x0, y0) * (1 - fx) + elevation(x1, y0) * fx;
    const b = elevation(x0, y1) * (1 - fx) + elevation(x1, y1) * fx;
    return a * (1 - fy) + b * fy;
  }
  return (x, z) => sample(REGION.centerLat - z / METERS_PER_LAT, REGION.centerLon + x / METERS_PER_LON);
}
function getOverpassQuery() {
  const box = REGION.south + ',' + REGION.west + ',' + REGION.north + ',' + REGION.east;
  return '[out:json][timeout:12];(' +
    'way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|service|living_street|pedestrian|track)$"](' + box + ');' +
    'way["building"](' + box + ');' +
    'relation["building"](' + box + ');' +
    'way["waterway"~"^(river|stream|canal|drain)$"](' + box + ');' +
    'relation["waterway"~"^(river|stream|canal|drain)$"](' + box + ');' +
    'way["natural"~"^(water|wood|wetland|scrub)$"](' + box + ');' +
    'relation["natural"~"^(water|wood|wetland|scrub)$"](' + box + ');' +
    'way["landuse"~"^(forest|grass|meadow|farmland|grassland|reservoir|orchard)$"](' + box + ');' +
    'relation["landuse"~"^(forest|grass|meadow|farmland|grassland|reservoir|orchard)$"](' + box + ');' +
    'way["leisure"~"^(park|garden|golf_course)$"](' + box + ');' +
    'relation["leisure"~"^(park|garden|golf_course)$"](' + box + ');' +
    'way["railway"~"^(rail|light_rail|tram|subway)$"](' + box + ');' +
    'way["aeroway"~"^(runway|taxiway|apron)$"](' + box + ');' +
    'node["railway"="station"](' + box + ');' +
    'way["railway"="station"](' + box + ');' +
    'node["highway"="bus_stop"](' + box + ');' +
    ');out body geom;';
}
async function loadOSMData() {
  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter'
  ];
  let lastError = null;
  for (const endpoint of endpoints) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: 'data=' + encodeURIComponent(getOverpassQuery()),
        signal: controller.signal,
        mode: 'cors'
      });
      if (!response.ok) throw new Error('OpenStreetMap-Server antwortet mit HTTP ' + response.status);
      const data = await response.json();
      if (!Array.isArray(data.elements) || !data.elements.length) throw new Error('OpenStreetMap lieferte keine Kartenelemente.');
      return data.elements;
    } catch (error) {
      lastError = error;
    } finally {
      clearTimeout(timeout);
    }
  }
  throw lastError || new Error('OpenStreetMap-Daten sind gerade nicht erreichbar.');
}
function seeded(a, b, c) {
  let n = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2246822519);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function distanceToSegment(px, pz, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const len2 = dx * dx + dz * dz;
  const t = len2 > .001 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / len2)) : 0;
  const x = a.x + dx * t, z = a.z + dz * t;
  return { distance: Math.hypot(px - x, pz - z), x, z, t, dx, dz };
}
function pointInPolygon(x, z, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    const crosses = ((a.z > z) !== (b.z > z))
      && (x < (b.x - a.x) * (z - a.z) / ((b.z - a.z) || .000001) + a.x);
    if (crosses) inside = !inside;
  }
  return inside;
}
function wayPoints(element) {
  if (element.type === 'node') return Number.isFinite(element.lat) ? [localPoint(element.lat, element.lon)] : [];
  return (element.geometry || []).map(p => localPoint(p.lat, p.lon));
}
function relationOuterRings(element) {
  const members = (element.members || [])
    .filter(member => member.type === 'way' && member.role !== 'inner' && Array.isArray(member.geometry) && member.geometry.length > 1)
    .map(member => member.geometry.map(point => localPoint(point.lat, point.lon)));
  const unused = members.slice();
  const rings = [];
  const same = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 2;
  while (unused.length) {
    let ring = unused.pop().slice();
    let joined = true, attempts = 0;
    while (joined && !same(ring[0], ring[ring.length - 1]) && attempts++ < 3000) {
      joined = false;
      for (let i = 0; i < unused.length; i++) {
        const candidate = unused[i];
        if (same(ring[ring.length - 1], candidate[0])) {
          ring.push(...candidate.slice(1));
        } else if (same(ring[ring.length - 1], candidate[candidate.length - 1])) {
          ring.push(...candidate.slice(0, -1).reverse());
        } else if (same(ring[0], candidate[candidate.length - 1])) {
          ring = candidate.slice(0, -1).concat(ring);
        } else if (same(ring[0], candidate[0])) {
          ring = candidate.slice(1).reverse().concat(ring);
        } else {
          continue;
        }
        unused.splice(i, 1);
        joined = true;
        break;
      }
    }
    if (ring.length >= 4 && same(ring[0], ring[ring.length - 1])) rings.push(ring);
  }
  return rings;
}
function resampleLine(points, maxStep = 22) {
  if (points.length < 2) return points.slice();
  const output = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(length / maxStep));
    for (let step = 1; step <= steps; step++) {
      const t = step / steps;
      output.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    }
  }
  return output;
}
function pathLength(points) {
  let length = 0;
  for (let i = 1; i < points.length; i++) length += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  return length;
}
function buildConnectedRoadRoutes(sourceWays, maximumRoutes = 10) {
  const candidates = sourceWays.filter(way => pathLength(way.points) > 260)
    .slice().sort((a, b) => pathLength(b.points) - pathLength(a.points)).slice(0, 320);
  const used = new Set();
  const routes = [];
  for (let start = 0; start < candidates.length && routes.length < maximumRoutes; start++) {
    if (used.has(start)) continue;
    const seed = candidates[start];
    let chain = seed.points.slice();
    used.add(start);
    let extended = true, joins = 0;
    while (extended && joins++ < 36) {
      extended = false;
      const head = chain[0], tail = chain[chain.length - 1];
      let best = null, bestEnd = '', bestDistance = 4.5;
      for (let i = 0; i < candidates.length; i++) {
        if (used.has(i)) continue;
        const candidate = candidates[i].points;
        const first = candidate[0], last = candidate[candidate.length - 1];
        const distances = [
          { end: 'tail-first', value: Math.hypot(tail.x - first.x, tail.z - first.z) },
          { end: 'tail-last', value: Math.hypot(tail.x - last.x, tail.z - last.z) },
          { end: 'head-last', value: Math.hypot(head.x - last.x, head.z - last.z) },
          { end: 'head-first', value: Math.hypot(head.x - first.x, head.z - first.z) }
        ];
        for (const option of distances) {
          if (option.value < bestDistance) {
            bestDistance = option.value;
            best = i;
            bestEnd = option.end;
          }
        }
      }
      if (best !== null) {
        const points = candidates[best].points;
        if (bestEnd === 'tail-first') chain.push(...points.slice(1));
        else if (bestEnd === 'tail-last') chain.push(...points.slice(0, -1).reverse());
        else if (bestEnd === 'head-last') chain = points.slice(0, -1).concat(chain);
        else chain = points.slice(1).reverse().concat(chain);
        used.add(best);
        extended = true;
      }
    }
    if (pathLength(chain) > 700) routes.push(resampleLine(chain, 20));
  }
  return routes;
}
function roadWidth(tags) {
  const type = tags.highway;
  const lanes = Number.parseFloat(tags.lanes);
  if (Number.isFinite(lanes) && lanes > 0) return Math.max(3, Math.min(22, lanes * 3.25));
  if (type === 'motorway' || type === 'trunk') return 15;
  if (type === 'primary') return 11.5;
  if (type === 'secondary') return 9.5;
  if (type === 'tertiary') return 8;
  if (type === 'residential' || type === 'unclassified' || type === 'living_street') return 6.3;
  if (type === 'service') return 4.5;
  return 3;
}
function createRibbon(THREE, scene, points, width, material, heightAt, offset = .25) {
  if (points.length < 2) return null;
  const positions = [], indices = [];
  for (let i = 0; i < points.length; i++) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    let dx = next.x - prev.x, dz = next.z - prev.z;
    const length = Math.max(.001, Math.hypot(dx, dz));
    const nx = -dz / length, nz = dx / length;
    const p = points[i];
    for (const side of [-1, 1]) {
      const x = p.x + nx * width * .5 * side;
      const z = p.z + nz * width * .5 * side;
      positions.push(x, heightAt(x, z) + offset, z);
    }
    if (i < points.length - 1) {
      const k = i * 2;
      indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.material.side = THREE.DoubleSide;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return { mesh, geometry, width, points };
}
function addPolygon(THREE, scene, points, color, heightAt, yOffset = .16, opacity = 1) {
  if (points.length < 4) return null;
  const shape = new THREE.Shape();
  shape.moveTo(points[0].x, -points[0].z);
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i].x, -points[i].z);
  const geometry = new THREE.ShapeGeometry(shape);
  geometry.rotateX(-Math.PI / 2);
  const attr = geometry.getAttribute('position');
  for (let i = 0; i < attr.count; i++) {
    const x = attr.getX(i), z = attr.getZ(i);
    attr.setY(i, heightAt(x, z) + yOffset);
  }
  attr.needsUpdate = true;
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({
    color, roughness: .96, transparent: opacity < 1, opacity,
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}
function smoothTerrain(raw, x, z, tunnelGrid) {
  let h = raw(x, z);
  const cell = 100;
  const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
  for (let gx = cx - 1; gx <= cx + 1; gx++) {
    for (let gz = cz - 1; gz <= cz + 1; gz++) {
      const nearby = tunnelGrid.get(gx + ':' + gz);
      if (!nearby) continue;
      for (const segment of nearby) {
        const near = distanceToSegment(x, z, segment.a, segment.b);
        const radius = segment.radius || 5;
        const blend = Math.max(0, Math.min(1, (near.distance - radius) / 18));
        const smooth = blend * blend * (3 - 2 * blend);
        h -= (radius + .25) * (1 - smooth);
      }
    }
  }
  return h;
}
function createTreeFallbackInstances(THREE, scene, slots) {
  const fallbacks = {};
  const dummy = new THREE.Object3D();
  for (const asset of ['treeBroad', 'treePine']) {
    const group = slots.filter(slot => slot.asset === asset);
    if (!group.length) continue;
    const trunk = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(.18, .27, 1, 7),
      new THREE.MeshStandardMaterial({ color: 0x684a32, roughness: 1 }),
      group.length
    );
    const foliage = new THREE.InstancedMesh(
      new THREE.ConeGeometry(.28, .76, 8),
      new THREE.MeshStandardMaterial({ color: asset === 'treePine' ? 0x315b3b : 0x4c7846, roughness: 1 }),
      group.length
    );
    for (let i = 0; i < group.length; i++) {
      const slot = group[i];
      dummy.position.set(slot.x, slot.ground + slot.height * .14, slot.z);
      dummy.rotation.set(0, slot.rotation, 0);
      dummy.scale.set(1, slot.height * .28, 1);
      dummy.updateMatrix();
      trunk.setMatrixAt(i, dummy.matrix);
      dummy.position.set(slot.x, slot.ground + slot.height * .57, slot.z);
      dummy.scale.setScalar(slot.height);
      dummy.updateMatrix();
      foliage.setMatrixAt(i, dummy.matrix);
    }
    trunk.instanceMatrix.needsUpdate = true;
    foliage.instanceMatrix.needsUpdate = true;
    trunk.castShadow = true;
    foliage.castShadow = true;
    scene.add(trunk, foliage);
    fallbacks[asset] = [trunk, foliage];
  }
  return fallbacks;
}

function createTreeFallback(THREE, scene, slot) {
  const group = new THREE.Group();
  group.position.set(slot.x, slot.ground, slot.z);
  group.rotation.y = slot.rotation;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(.17, .27, slot.height * .28, 7),
    new THREE.MeshStandardMaterial({ color: 0x62452e, roughness: 1 })
  );
  trunk.position.y = slot.height * .14;
  trunk.castShadow = true;
  group.add(trunk);
  const leaf = new THREE.Mesh(
    new THREE.ConeGeometry(slot.height * .27, slot.height * .76, 8),
    new THREE.MeshStandardMaterial({ color: slot.asset === 'treePine' ? 0x315e3d : 0x477849, roughness: 1 })
  );
  leaf.position.y = slot.height * .57;
  leaf.castShadow = true;
  group.add(leaf);
  scene.add(group);
  slot.group = group;
  slot.fallback = group;
}
function makeAirportRunway(THREE, scene, runway, heightAt) {
  if (!runway) return;
  const group = new THREE.Group();
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x343b40, roughness: .96 });
  const concrete = new THREE.MeshStandardMaterial({ color: 0x72787a, roughness: 1 });
  const paint = new THREE.MeshStandardMaterial({ color: 0xc3bca5, roughness: .9 });
  const length = runway.halfLength * 2, width = runway.halfWidth * 2;
  const yaw = runway.yaw;
  const plane = new THREE.Mesh(new THREE.BoxGeometry(width, .22, length), concrete);
  plane.position.set(runway.x, runway.y - .02, runway.z);
  plane.rotation.y = yaw;
  plane.receiveShadow = true;
  group.add(plane);
  const top = new THREE.Mesh(new THREE.BoxGeometry(width - 5, .12, length - 10), asphalt);
  top.position.set(runway.x, runway.y + .12, runway.z);
  top.rotation.y = yaw;
  top.receiveShadow = true;
  group.add(top);
  const centerLine = new THREE.Mesh(new THREE.BoxGeometry(.42, .035, length - 46), paint);
  centerLine.position.set(runway.x, runway.y + .21, runway.z);
  centerLine.rotation.y = yaw;
  group.add(centerLine);
  for (const side of [-1, 1]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(.38, .035, length - 22), paint);
    edge.position.set(runway.x + Math.cos(yaw) * side * (width / 2 - 3.4), runway.y + .21, runway.z - Math.sin(yaw) * side * (width / 2 - 3.4));
    edge.rotation.y = yaw;
    group.add(edge);
  }
  scene.add(group);
}
function makeTunnel(THREE, scene, points, width, heightAt) {
  if (points.length < 2) return;
  const stations = Math.max(2, Math.ceil(pathLength(points) / 7));
  const sampled = [];
  let total = 0;
  const lengths = [];
  for (let i = 1; i < points.length; i++) {
    const n = Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
    lengths.push(n); total += n;
  }
  for (let s = 0; s <= stations; s++) {
    let d = total * s / stations, segment = 0;
    while (segment < lengths.length - 1 && d > lengths[segment]) d -= lengths[segment++];
    const a = points[segment], b = points[segment + 1];
    const t = d / Math.max(.001, lengths[segment]);
    const cx = a.x + (b.x - a.x) * t, cz = a.z + (b.z - a.z) * t;
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.max(.001, Math.hypot(dx, dz));
    sampled.push({ x: cx, z: cz, nx: -dz / len, nz: dx / len, y: heightAt(cx, cz) + .25 });
  }
  const radius = Math.max(width * .52 + 1.1, 4.6);
  const steps = 10, vertices = [], indices = [];
  for (let i = 0; i < sampled.length; i++) {
    const p = sampled[i];
    for (let j = 0; j <= steps; j++) {
      const angle = Math.PI * j / steps;
      vertices.push(
        p.x + p.nx * Math.cos(angle) * radius,
        p.y + Math.sin(angle) * radius,
        p.z + p.nz * Math.cos(angle) * radius
      );
      if (i < sampled.length - 1 && j < steps) {
        const a = i * (steps + 1) + j;
        const b = a + steps + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const wall = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0x55595a, roughness: .96, side: THREE.DoubleSide }));
  wall.receiveShadow = true;
  scene.add(wall);
  for (const end of [sampled[0], sampled[sampled.length - 1]]) {
    const portal = new THREE.Mesh(
      new THREE.TorusGeometry(radius * .94, .42, 8, 24, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x777b79, roughness: .9 })
    );
    portal.position.set(end.x, end.y, end.z);
    portal.rotation.set(Math.PI / 2, 0, Math.atan2(end.nx, end.nz));
    scene.add(portal);
  }
}

function mergePositionGeometries(THREE, geometries) {
  if (!geometries.length) return null;
  let vertexCount = 0, indexCount = 0;
  for (const geometry of geometries) {
    vertexCount += geometry.getAttribute('position').count;
    indexCount += geometry.index ? geometry.index.count : geometry.getAttribute('position').count;
  }
  const positions = new Float32Array(vertexCount * 3);
  const indices = new Uint32Array(indexCount);
  let vertexOffset = 0, indexOffset = 0;
  for (const geometry of geometries) {
    const position = geometry.getAttribute('position');
    positions.set(position.array, vertexOffset * 3);
    if (geometry.index) {
      const sourceIndex = geometry.index.array;
      for (let i = 0; i < sourceIndex.length; i++) indices[indexOffset++] = sourceIndex[i] + vertexOffset;
    } else {
      for (let i = 0; i < position.count; i++) indices[indexOffset++] = vertexOffset + i;
    }
    vertexOffset += position.count;
    geometry.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  return merged;
}
function rendererMaxAnisotropy(THREE) {
  // A conservative cap keeps satellite textures affordable on mobile GPUs.
  return 8;
}

export async function createOSMWorld(THREE, scene, statusNode = null) {
  const report = (message) => { if (statusNode) statusNode.textContent = message; };
  report('ECHTE KARTE: OpenStreetMap und Geländedaten werden geladen …');
  try {
    report('KARTENDATEN: OpenStreetMap wird abgefragt …');
    const osmTimeout = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('OpenStreetMap hat innerhalb von 15 Sekunden nicht geantwortet.')), 15000);
    });
    const [elements, demLoader] = await Promise.all([
      Promise.race([loadOSMData(), osmTimeout]),
      loadTerrariumDem().catch((error) => {
        console.warn('Höhendaten nicht erreichbar – Ersatzhöhen werden verwendet:', error);
        return null;
      })
    ]);
    report('KARTENDATEN GELADEN · 3D-LANDSCHAFT WIRD AUFGEBAUT …');
    const coords = new Map();
    const ways = [];
    const nodes = [];
    for (const element of elements) {
      const points = wayPoints(element);
      if (points.length) coords.set(element.id, points);
      if (element.type === 'way' && points.length >= 2) ways.push({ id: element.id, tags: element.tags || {}, points });
      if (element.type === 'relation') {
        const rings = relationOuterRings(element);
        for (let ringIndex = 0; ringIndex < rings.length; ringIndex++) {
          ways.push({ id: String(element.id) + '-' + ringIndex, tags: element.tags || {}, points: rings[ringIndex] });
        }
      }
      if (element.type === 'node') nodes.push(element);
    }

    const buildingWays = ways.filter(w => w.tags.building && w.points.length >= 4
      && Math.hypot(w.points[0].x - w.points[w.points.length - 1].x, w.points[0].z - w.points[w.points.length - 1].z) < 14);
    const roadWays = ways.filter(w => w.tags.highway);
    const roadWaySegments = [];
    for (const road of roadWays) {
      const width = roadWidth(road.tags);
      for (let i = 1; i < road.points.length; i++) {
        roadWaySegments.push({
          x1: road.points[i - 1].x, z1: road.points[i - 1].z,
          x2: road.points[i].x, z2: road.points[i].z, width,
          yOffset: road.tags.bridge === 'yes' ? 1.1 : .22
        });
      }
    }
    const gridCellSize = 140;
    const roadGrid = new Map();
    const buildingGrid = new Map();
    const gridKey = (x, z) => Math.floor(x / gridCellSize) + ':' + Math.floor(z / gridCellSize);
    function addGridItem(grid, item, minX, maxX, minZ, maxZ, padding = 0) {
      const left = Math.floor((minX - padding) / gridCellSize);
      const right = Math.floor((maxX + padding) / gridCellSize);
      const top = Math.floor((minZ - padding) / gridCellSize);
      const bottom = Math.floor((maxZ + padding) / gridCellSize);
      for (let gx = left; gx <= right; gx++) {
        for (let gz = top; gz <= bottom; gz++) {
          const key = gx + ':' + gz;
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push(item);
        }
      }
    }
    for (const segment of roadWaySegments) {
      addGridItem(
        roadGrid, segment,
        Math.min(segment.x1, segment.x2), Math.max(segment.x1, segment.x2),
        Math.min(segment.z1, segment.z2), Math.max(segment.z1, segment.z2),
        segment.width / 2 + 7
      );
    }
    for (const building of buildingWays) {
      const xs = building.points.map(p => p.x), zs = building.points.map(p => p.z);
      building.bounds = {
        minX: Math.min(...xs), maxX: Math.max(...xs),
        minZ: Math.min(...zs), maxZ: Math.max(...zs)
      };
      addGridItem(buildingGrid, building, building.bounds.minX, building.bounds.maxX,
        building.bounds.minZ, building.bounds.maxZ, 9);
    }
    const railWays = ways.filter(w => w.tags.railway && ['rail', 'light_rail', 'tram', 'subway'].includes(w.tags.railway));
    const waterWays = ways.filter(w => w.tags.waterway && ['river', 'stream', 'canal', 'drain'].includes(w.tags.waterway));
    const tunnelWays = ways.filter(w => (w.tags.highway || w.tags.railway)
      && (w.tags.tunnel === 'yes' || w.tags.tunnel === 'building_passage' || w.tags.covered === 'yes'));
    const waterCutGrid = new Map();
    function waterChannelShape(way) {
      if (way.tags.waterway === 'river') return { halfWidth: 10.5, depth: 5.2 };
      if (way.tags.waterway === 'canal') return { halfWidth: 6, depth: 3.2 };
      return { halfWidth: 2.4, depth: 1.5 };
    }
    for (const way of waterWays) {
      const shape = waterChannelShape(way);
      for (let i = 1; i < way.points.length; i++) {
        const a = way.points[i - 1], b = way.points[i];
        const segment = { a, b, halfWidth: shape.halfWidth, depth: shape.depth };
        addGridItem(waterCutGrid, segment,
          Math.min(a.x, b.x), Math.max(a.x, b.x),
          Math.min(a.z, b.z), Math.max(a.z, b.z), shape.halfWidth + 32);
      }
    }
    const railBridgeGrid = new Map();
    const railSurfaceGrid = new Map();
    for (const rail of railWays) {
      const railWidth = rail.tags.railway === 'rail' ? 5 : 3.2;
      for (let i = 1; i < rail.points.length; i++) {
        const a = rail.points[i - 1], b = rail.points[i];
        const segment = { a, b, width: railWidth, bridge: rail.tags.bridge === 'yes' };
        addGridItem(railSurfaceGrid, segment,
          Math.min(a.x, b.x), Math.max(a.x, b.x),
          Math.min(a.z, b.z), Math.max(a.z, b.z), railWidth / 2 + 7);
        if (segment.bridge) {
          addGridItem(railBridgeGrid, segment,
            Math.min(a.x, b.x), Math.max(a.x, b.x),
            Math.min(a.z, b.z), Math.max(a.z, b.z), railWidth / 2 + 7);
        }
      }
    }
    const forestWays = ways.filter(w =>
      (w.tags.landuse === 'forest' || w.tags.natural === 'wood' || w.tags.natural === 'scrub')
      && w.points.length >= 4
      && Math.hypot(w.points[0].x - w.points[w.points.length - 1].x, w.points[0].z - w.points[w.points.length - 1].z) < 14);
    const meadowWays = ways.filter(w =>
      ['grass', 'meadow', 'farmland', 'grassland', 'orchard'].includes(w.tags.landuse)
      || w.tags.leisure === 'park' || w.tags.leisure === 'garden');

    const runwayWays = ways.filter(w => w.tags.aeroway === 'runway' && pathLength(w.points) > 500);
    let runway = null;
    if (runwayWays.length) {
      const way = runwayWays.sort((a, b) => pathLength(b.points) - pathLength(a.points))[0];
      let total = 0, x = 0, z = 0;
      for (let i = 1; i < way.points.length; i++) {
        const p = way.points[i - 1], q = way.points[i];
        const d = Math.hypot(q.x - p.x, q.z - p.z);
        total += d; x += (p.x + q.x) * .5 * d; z += (p.z + q.z) * .5 * d;
      }
      const a = way.points[0], b = way.points[way.points.length - 1];
      const widthTag = Number.parseFloat(way.tags.width);
      runway = {
        x: x / Math.max(total, 1), z: z / Math.max(total, 1),
        yaw: Math.atan2(-(b.x - a.x), -(b.z - a.z)),
        halfWidth: Math.max(18, Math.min(42, Number.isFinite(widthTag) ? widthTag / 2 : 27)),
        halfLength: Math.min(3200, total / 2),
        source: 'OpenStreetMap'
      };
    }

    const rawHeight = demLoader || ((x, z) => 285 + Math.sin(x * .00065) * 22 + Math.cos(z * .00075) * 17);
    const tunnelGrid = new Map();
    const tunnelCell = 100;
    for (const way of tunnelWays.slice(0, 120)) {
      const corridorWidth = way.tags.railway ? 5 : roadWidth(way.tags);
      const tunnelRadius = Math.max(corridorWidth * .52 + 1.1, 4.6);
      for (let i = 1; i < way.points.length; i++) {
        const segment = { a: way.points[i - 1], b: way.points[i], radius: tunnelRadius };
        const padding = tunnelRadius + 20;
        const minX = Math.floor((Math.min(segment.a.x, segment.b.x) - padding) / tunnelCell);
        const maxX = Math.floor((Math.max(segment.a.x, segment.b.x) + padding) / tunnelCell);
        const minZ = Math.floor((Math.min(segment.a.z, segment.b.z) - padding) / tunnelCell);
        const maxZ = Math.floor((Math.max(segment.a.z, segment.b.z) + padding) / tunnelCell);
        for (let gx = minX; gx <= maxX; gx++) {
          for (let gz = minZ; gz <= maxZ; gz++) {
            const key = gx + ':' + gz;
            if (!tunnelGrid.has(key)) tunnelGrid.set(key, []);
            tunnelGrid.get(key).push(segment);
          }
        }
      }
    }
    const naturalHeight = (x, z) => smoothTerrain(rawHeight, x, z, tunnelGrid);
    function waterBedHeight(x, z) {
      let cut = 0;
      for (const segment of waterCutGrid.get(gridKey(x, z)) || []) {
        const distance = distanceToSegment(x, z, segment.a, segment.b).distance;
        const t = THREE.MathUtils.clamp((distance - segment.halfWidth) / 32, 0, 1);
        const smooth = t * t * (3 - 2 * t);
        cut = Math.max(cut, segment.depth * (1 - smooth));
      }
      return naturalHeight(x, z) - cut;
    }
    if (runway) runway.y = naturalHeight(runway.x, runway.z);
    else runway = { x: 0, z: 0, yaw: 0, y: naturalHeight(0, 0), halfWidth: 28, halfLength: 180, source: 'Ersatz-Rollfeld' };
    const heightAt = (x, z) => {
      let terrainHeight = waterBedHeight(x, z);
      for (const road of roadGrid.get(gridKey(x, z)) || []) {
        const near = distanceToSegment(x, z, { x: road.x1, z: road.z1 }, { x: road.x2, z: road.z2 });
        if (near.distance <= road.width / 2 + .6) {
          const base = road.yOffset > .5 ? naturalHeight(x, z) : waterBedHeight(x, z);
          terrainHeight = Math.max(terrainHeight, base + road.yOffset);
        }
      }
      for (const rail of railSurfaceGrid.get(gridKey(x, z)) || []) {
        const near = distanceToSegment(x, z, rail.a, rail.b);
        if (near.distance <= rail.width / 2 + .5) {
          const base = rail.bridge ? naturalHeight(x, z) : waterBedHeight(x, z);
          terrainHeight = Math.max(terrainHeight, base + .14);
        }
      }
      const dx = x - runway.x, dz = z - runway.z;
      const along = dx * -Math.sin(runway.yaw) + dz * -Math.cos(runway.yaw);
      const across = dx * Math.cos(runway.yaw) - dz * Math.sin(runway.yaw);
      const sideT = THREE.MathUtils.clamp((Math.abs(across) - runway.halfWidth - 14) / 85, 0, 1);
      const endT = THREE.MathUtils.clamp((Math.abs(along) - runway.halfLength - 18) / 100, 0, 1);
      const smoothSide = sideT * sideT * (3 - 2 * sideT);
      const smoothEnd = endT * endT * (3 - 2 * endT);
      const blend = 1 - Math.max(smoothSide, smoothEnd);
      return terrainHeight * (1 - blend) + runway.y * blend;
    };

    const bounds = { ...LIMITS };
    const terrainPositions = [], terrainColors = [], terrainIndices = [], terrainUvs = [];
    const columns = 220, rows = 176;
    const satelliteZoom = 13;
    const satelliteNorthWest = tilePoint(REGION.north, REGION.west, satelliteZoom);
    const satelliteSouthEast = tilePoint(REGION.south, REGION.east, satelliteZoom);
    const satelliteMinTileX = Math.floor(satelliteNorthWest.x);
    const satelliteMinTileY = Math.floor(satelliteNorthWest.y);
    const satelliteColumns = Math.floor(satelliteSouthEast.x) - satelliteMinTileX + 1;
    const satelliteRows = Math.floor(satelliteSouthEast.y) - satelliteMinTileY + 1;
    const grassColor = new THREE.Color(0x697b50);
    const hillColor = new THREE.Color(0x56684c);
    const rockColor = new THREE.Color(0x7b7d73);
    const snowColor = new THREE.Color(0xdce5e8);
    for (let zIndex = 0; zIndex <= rows; zIndex++) {
      const z = bounds.minZ + (bounds.maxZ - bounds.minZ) * zIndex / rows;
      for (let xIndex = 0; xIndex <= columns; xIndex++) {
        const x = bounds.minX + (bounds.maxX - bounds.minX) * xIndex / columns;
        const h = heightAt(x, z);
        terrainPositions.push(x, h, z);
        const geoLat = REGION.centerLat - z / METERS_PER_LAT;
        const geoLon = REGION.centerLon + x / METERS_PER_LON;
        const satellitePoint = tilePoint(geoLat, geoLon, satelliteZoom);
        terrainUvs.push(
          (satellitePoint.x - satelliteMinTileX) / satelliteColumns,
          1 - (satellitePoint.y - satelliteMinTileY) / satelliteRows
        );
        let shade = grassColor.clone();
        if (h > 420) shade.lerp(rockColor, Math.min(.9, (h - 420) / 300));
        if (h > 485) shade.lerp(snowColor, Math.min(1, (h - 485) / 130));
        if (h < 250) shade.lerp(hillColor, .18);
        const noise = .94 + seeded(xIndex, zIndex, 31) * .12;
        shade.multiplyScalar(noise);
        terrainColors.push(shade.r, shade.g, shade.b);
        if (zIndex < rows && xIndex < columns) {
          const a = zIndex * (columns + 1) + xIndex;
          terrainIndices.push(a, a + columns + 1, a + 1, a + 1, a + columns + 1, a + columns + 2);
        }
      }
    }
    const terrainGeometry = new THREE.BufferGeometry();
    terrainGeometry.setAttribute('position', new THREE.Float32BufferAttribute(terrainPositions, 3));
    terrainGeometry.setAttribute('color', new THREE.Float32BufferAttribute(terrainColors, 3));
    terrainGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(terrainUvs, 2));
    terrainGeometry.setIndex(terrainIndices);
    terrainGeometry.computeVertexNormals();
    const terrainMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    const terrain = new THREE.Mesh(terrainGeometry, terrainMaterial);
    terrain.receiveShadow = true;
    scene.add(terrain);

    // Satellite imagery is an optional visual layer: it never blocks the game from starting.
    report('3D-GELÄNDE FERTIG · SATELLITENBILDER WERDEN GELADEN …');
    const satelliteCanvas = document.createElement('canvas');
    satelliteCanvas.width = satelliteColumns * 256;
    satelliteCanvas.height = satelliteRows * 256;
    const satelliteContext = satelliteCanvas.getContext('2d');
    satelliteContext.fillStyle = '#687b55';
    satelliteContext.fillRect(0, 0, satelliteCanvas.width, satelliteCanvas.height);
    let satelliteTilesLoaded = 0;
    const satelliteTiles = [];
    for (let ty = 0; ty < satelliteRows; ty++) {
      for (let tx = 0; tx < satelliteColumns; tx++) satelliteTiles.push({ tx, ty });
    }
    const satellitePromises = satelliteTiles.map(async ({ tx, ty }) => {
      const tileX = satelliteMinTileX + tx;
      const tileY = satelliteMinTileY + ty;
      const url = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/'
        + satelliteZoom + '/' + tileY + '/' + tileX;
      try {
        const image = await loadImage(url);
        satelliteContext.drawImage(image, tx * 256, ty * 256, 256, 256);
        satelliteTilesLoaded++;
      } catch (error) {
        console.warn('Satellitenkachel nicht geladen:', tileX, tileY, error);
      }
    });
    Promise.all(satellitePromises).then(() => {
      if (!satelliteTilesLoaded) {
        report('ECHTE KARTE GELADEN · SATELLITENBILD NICHT ERREICHBAR');
        return;
      }
      const satelliteTexture = new THREE.CanvasTexture(satelliteCanvas);
      satelliteTexture.colorSpace = THREE.SRGBColorSpace;
      satelliteTexture.anisotropy = Math.min(2, rendererMaxAnisotropy(THREE));
      satelliteTexture.generateMipmaps = true;
      satelliteTexture.minFilter = THREE.LinearMipmapLinearFilter;
      satelliteTexture.magFilter = THREE.LinearFilter;
      terrainMaterial.map = satelliteTexture;
      terrainMaterial.vertexColors = false;
      terrainMaterial.color.set(0xffffff);
      terrainMaterial.needsUpdate = true;
      report('ECHTE KARTE GELADEN · SATELLITENBILD AKTIV · ' + satelliteTilesLoaded + '/' + satelliteTiles.length + ' KACHELN');
    });

    const mat = {
      asphalt: new THREE.MeshStandardMaterial({ color: 0x3c4144, roughness: .97 }),
      secondary: new THREE.MeshStandardMaterial({ color: 0x4a4b47, roughness: 1 }),
      gravel: new THREE.MeshStandardMaterial({ color: 0x77766c, roughness: 1 }),
      concrete: new THREE.MeshStandardMaterial({ color: 0x858780, roughness: .94 }),
      water: new THREE.MeshStandardMaterial({ color: 0x397d91, roughness: .18, metalness: .12, transparent: true, opacity: .94 }),
      riverBank: new THREE.MeshStandardMaterial({ color: 0x58694a, roughness: 1 }),
      rail: new THREE.MeshStandardMaterial({ color: 0x90999c, roughness: .31, metalness: .78 }),
      ballast: new THREE.MeshStandardMaterial({ color: 0x555752, roughness: 1 }),
      white: new THREE.MeshStandardMaterial({ color: 0xb9b7a9, roughness: .9 }),
      tunnel: new THREE.MeshStandardMaterial({ color: 0x4d5050, roughness: .98 })
    };

    const forestGeometryBatch = [];
    const meadowGeometryBatch = [[], []];
    for (const forest of forestWays.slice(0, 800)) {
      const mesh = addPolygon(THREE, scene, forest.points, 0x526c46, heightAt, .12, .78);
      if (mesh) {
        scene.remove(mesh);
        mesh.material.dispose();
        forestGeometryBatch.push(mesh.geometry);
      }
    }
    for (const meadow of meadowWays.slice(0, 900)) {
      const colorIndex = meadow.tags.landuse === 'farmland' ? 0 : 1;
      const mesh = addPolygon(THREE, scene, meadow.points, colorIndex === 0 ? 0x8c8854 : 0x82915f, heightAt, .09, .7);
      if (mesh) {
        scene.remove(mesh);
        mesh.material.dispose();
        meadowGeometryBatch[colorIndex].push(mesh.geometry);
      }
    }
    const forestMerged = mergePositionGeometries(THREE, forestGeometryBatch);
    if (forestMerged) {
      const forestMesh = new THREE.Mesh(forestMerged, new THREE.MeshStandardMaterial({ color: 0x526c46, roughness: 1, side: THREE.DoubleSide }));
      forestMesh.receiveShadow = true;
      scene.add(forestMesh);
    }
    for (let i = 0; i < meadowGeometryBatch.length; i++) {
      const merged = mergePositionGeometries(THREE, meadowGeometryBatch[i]);
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({
        color: i === 0 ? 0x8c8854 : 0x82915f, roughness: 1, side: THREE.DoubleSide
      }));
      mesh.receiveShadow = true;
      scene.add(mesh);
    }

    const solids = [], treeColliders = [], treeSlots = [], enterableBuildings = [];
    const buildingSlots = [];
    const buildingPalette = [
      0xb4a894, 0xbdb7a6, 0x9f9b8e, 0xd0c8b7, 0xa39e92, 0xb6aaa0, 0xaaa99e
    ];
    const buildingBatches = buildingPalette.map(() => []);
    const roofRecords = [];
    let buildingCount = 0, buildingIndex = 0;
    const windowRecords = [];
    for (const way of buildingWays) {
      if (buildingIndex++ > 5200) break;
      const pts = way.points.slice(0, -1);
      if (pts.length < 3) continue;
      const xs = pts.map(p => p.x), zs = pts.map(p => p.z);
      const minX = Math.min(...xs), maxX = Math.max(...xs);
      const minZ = Math.min(...zs), maxZ = Math.max(...zs);
      const width = maxX - minX, depth = maxZ - minZ;
      if (width < 2.8 || depth < 2.8 || width > 220 || depth > 220) continue;
      const centerX = (minX + maxX) / 2, centerZ = (minZ + maxZ) / 2;
      const ground = heightAt(centerX, centerZ);
      const explicitHeight = Number.parseFloat(String(way.tags.height || '').replace(',', '.'));
      const levels = Number.parseFloat(way.tags['building:levels'] || way.tags.levels || '');
      const height = Math.max(3.2, Math.min(115, Number.isFinite(explicitHeight)
        ? explicitHeight : Number.isFinite(levels) ? levels * 3.05 : /apartments|commercial|office|retail|industrial/.test(way.tags.building) ? 13 : 7.6));
      const floors = Math.max(1, Math.min(32, Number.isFinite(levels) ? Math.round(levels) : Math.max(1, Math.round(height / 3.05))));
      const isHome = ['house', 'residential', 'apartments', 'detached', 'semidetached_house', 'terrace'].includes(way.tags.building);
      const isShop = Boolean(way.tags.shop || way.tags.amenity === 'cafe' || way.tags.building === 'retail');
      const isOffice = Boolean(way.tags.office || way.tags.building === 'commercial');
      const enterable = (isHome || isShop || isOffice) && enterableBuildings.length < 55
        && (buildingIndex % 71 === 0 || (isShop && buildingIndex % 11 === 0));
      const paletteIndex = Math.floor(seeded(way.id, 9, 2) * buildingPalette.length);
      const houseAssets = ['houseLuxury', 'houseHillside', 'houseTimber', 'houseAttic'];
      const shopAssets = ['shopCorner', 'shopFront', 'restaurant'];
      let modelAsset = null;
      if (isHome && width > 7 && depth > 7) modelAsset = houseAssets[Math.floor(seeded(way.id, 13, 5) * houseAssets.length)];
      else if (isShop) modelAsset = shopAssets[Math.floor(seeded(way.id, 17, 7) * shopAssets.length)];
      else if (height > 22 && /apartments|commercial|office/.test(way.tags.building || '')) {
        modelAsset = height > 40 ? 'apartmentTall' : 'apartmentBlock';
      } else if (isOffice) modelAsset = 'officeTower';
      else if (way.tags.tourism === 'hotel') modelAsset = 'hotel';
      const useDetailedModel = Boolean(modelAsset) && buildingSlots.length < 230
        && (enterable || buildingIndex % 23 === 0 || height > 28);

      if (!useDetailedModel) {
        let signedArea = 0;
        for (let edge = 0; edge < pts.length; edge++) {
          const a = pts[edge], b = pts[(edge + 1) % pts.length];
          signedArea += a.x * b.z - b.x * a.z;
        }
        const facing = signedArea >= 0 ? 1 : -1;
        for (let edge = 0; edge < pts.length && windowRecords.length < 56000; edge++) {
          const a = pts[edge], b = pts[(edge + 1) % pts.length];
          const dx = b.x - a.x, dz = b.z - a.z, edgeLength = Math.hypot(dx, dz);
          if (edgeLength < 3.5) continue;
          const nx = dz / edgeLength * facing, nz = -dx / edgeLength * facing;
          const angle = Math.atan2(nx, nz);
          for (let along = 2.1; along < edgeLength - 1.4 && windowRecords.length < 56000; along += 4.1) {
            const t = along / edgeLength;
            for (let floor = 0; floor < floors && windowRecords.length < 56000; floor++) {
              windowRecords.push({
                x: a.x + dx * t + nx * .12,
                y: ground + 1.65 + floor * 3.05,
                z: a.z + dz * t + nz * .12,
                angle
              });
            }
          }
        }
      }

      const shape = new THREE.Shape();
      shape.moveTo(pts[0].x - centerX, -(pts[0].z - centerZ));
      for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i].x - centerX, -(pts[i].z - centerZ));
      shape.closePath();
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, steps: 1, curveSegments: 1 });
      geometry.rotateX(-Math.PI / 2);
      const solid = { minX, maxX, minZ, maxZ, bottom: ground, top: ground + height, kind: 'building' };

      let exterior = null;
      if (useDetailedModel || enterable) {
        exterior = new THREE.Group();
        exterior.position.set(centerX, ground, centerZ);
        const fallback = new THREE.Group();
        const facade = new THREE.MeshStandardMaterial({ color: buildingPalette[paletteIndex], roughness: .88, metalness: .02 });
        const building = new THREE.Mesh(geometry, facade);
        building.castShadow = true;
        building.receiveShadow = true;
        fallback.add(building);
        const roof = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(2, width * .7), .13, Math.max(2, depth * .7)),
          new THREE.MeshStandardMaterial({ color: 0x77766f, roughness: .94 })
        );
        roof.position.set(0, height + .07, 0);
        roof.castShadow = true;
        fallback.add(roof);
        exterior.add(fallback);
        scene.add(exterior);
        if (useDetailedModel) {
          buildingSlots.push({
            group: exterior, fallback, asset: modelAsset,
            x: centerX, z: centerZ, ground, width: Math.min(38, width),
            depth: Math.min(38, depth), maxHeight: Math.min(78, Math.max(6, height * 1.2)), rotation: 0
          });
        }
      } else {
        geometry.translate(centerX, ground, centerZ);
        buildingBatches[paletteIndex].push(geometry);
        roofRecords.push({
          x: centerX, y: ground + height + .07, z: centerZ,
          width: Math.max(2, width * .7), depth: Math.max(2, depth * .7)
        });
      }

      if (enterable) {
        enterableBuildings.push({
          x: centerX, z: centerZ, ground, width: Math.max(10, Math.min(24, width)),
          depth: Math.max(10, Math.min(24, depth)),
          kind: way.tags.amenity === 'cafe' ? 'cafe' : isShop ? 'shop' : isOffice ? 'office' : 'house',
          name: way.tags.name || (isShop ? 'Laden' : isOffice ? 'Büro' : 'Wohnhaus'),
          exterior
        });
      } else {
        solids.push(solid);
      }
      buildingCount++;
    }

    for (let i = 0; i < buildingBatches.length; i++) {
      const merged = mergePositionGeometries(THREE, buildingBatches[i]);
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({
        color: buildingPalette[i], roughness: .88, metalness: .02
      }));
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
    if (roofRecords.length) {
      const roofs = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1, .13, 1),
        new THREE.MeshStandardMaterial({ color: 0x77766f, roughness: .94 }),
        roofRecords.length
      );
      const roofDummy = new THREE.Object3D();
      for (let i = 0; i < roofRecords.length; i++) {
        const roof = roofRecords[i];
        roofDummy.position.set(roof.x, roof.y, roof.z);
        roofDummy.scale.set(roof.width, 1, roof.depth);
        roofDummy.rotation.set(0, 0, 0);
        roofDummy.updateMatrix();
        roofs.setMatrixAt(i, roofDummy.matrix);
      }
      roofs.instanceMatrix.needsUpdate = true;
      roofs.castShadow = true;
      scene.add(roofs);
    }

    if (windowRecords.length) {
      const windowMesh = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1.35, 1.42, .12),
        new THREE.MeshStandardMaterial({
          color: 0x456372, roughness: .24, metalness: .18,
          emissive: 0x0b1c22, emissiveIntensity: .12
        }),
        windowRecords.length
      );
      const windowDummy = new THREE.Object3D();
      for (let i = 0; i < windowRecords.length; i++) {
        const window = windowRecords[i];
        windowDummy.position.set(window.x, window.y, window.z);
        windowDummy.rotation.set(0, window.angle, 0);
        windowDummy.scale.set(1, 1, 1);
        windowDummy.updateMatrix();
        windowMesh.setMatrixAt(i, windowDummy.matrix);
      }
      windowMesh.instanceMatrix.needsUpdate = true;
      windowMesh.castShadow = true;
      scene.add(windowMesh);
    }

    const grassMaterial = new THREE.MeshStandardMaterial({ color: 0x81945c, roughness: 1 });
    const grassBlade = new THREE.ConeGeometry(.15, .55, 3);
    const grassCount = 12000;
    const grassInstances = new THREE.InstancedMesh(grassBlade, grassMaterial, grassCount);
    const dummy = new THREE.Object3D();
    let grassIndex = 0;
    const grassZones = meadowWays.filter(w => w.tags.landuse !== 'farmland').slice(0, 500);
    for (let i = 0; i < grassCount * 2 && grassIndex < grassCount; i++) {
      if (!grassZones.length) break;
      const zone = grassZones[i % grassZones.length].points;
      const xs = zone.map(p => p.x), zs = zone.map(p => p.z);
      const x = Math.min(...xs) + seeded(i, 2, 9) * (Math.max(...xs) - Math.min(...xs));
      const z = Math.min(...zs) + seeded(i, 8, 3) * (Math.max(...zs) - Math.min(...zs));
      if (!pointInPolygon(x, z, zone)) continue;
      dummy.position.set(x, heightAt(x, z) + .24, z);
      dummy.rotation.y = seeded(i, 7, 1) * Math.PI * 2;
      const scale = .65 + seeded(i, 8, 5) * 1.2;
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      grassInstances.setMatrixAt(grassIndex++, dummy.matrix);
    }
    grassInstances.count = grassIndex;
    grassInstances.instanceMatrix.needsUpdate = true;
    scene.add(grassInstances);

    let treeIndex = 0;
    const forestSpacing = 30;
    for (let regionIndex = 0; regionIndex < forestWays.length && treeIndex < 4800; regionIndex++) {
      const forest = forestWays[regionIndex];
      const pts = forest.points.slice(0, -1);
      if (pts.length < 3) continue;
      const minX = Math.min(...pts.map(p => p.x)), maxX = Math.max(...pts.map(p => p.x));
      const minZ = Math.min(...pts.map(p => p.z)), maxZ = Math.max(...pts.map(p => p.z));
      const step = forestSpacing * (.82 + seeded(regionIndex, 4, 2) * .42);
      for (let z = minZ; z < maxZ && treeIndex < 4800; z += step) {
        for (let x = minX; x < maxX && treeIndex < 4800; x += step) {
          const tx = x + (seeded(Math.round(x), regionIndex, 6) - .5) * 24;
          const tz = z + (seeded(Math.round(z), regionIndex, 8) - .5) * 24;
          if (!pointInPolygon(tx, tz, pts)) continue;
          const key = gridKey(tx, tz);
          const nearbyRoads = roadGrid.get(key) || [];
          if (nearbyRoads.some(road => distanceToSegment(tx, tz,
            { x: road.x1, z: road.z1 }, { x: road.x2, z: road.z2 }).distance < road.width / 2 + 5)) continue;
          const nearbyBuildings = buildingGrid.get(key) || [];
          if (nearbyBuildings.some(building => {
            const box = building.bounds;
            return tx >= box.minX - 7 && tx <= box.maxX + 7
              && tz >= box.minZ - 7 && tz <= box.maxZ + 7;
          })) continue;
          const y = heightAt(tx, tz);
          const height = 11 + seeded(treeIndex, 17, 7) * 8;
          const slot = {
            x: tx, z: tz, ground: y, height,
            rotation: seeded(treeIndex, 3, 5) * Math.PI * 2,
            asset: seeded(treeIndex, 9, 4) > .3 ? 'treeBroad' : 'treePine'
          };
          slot.group = null;
          slot.fallback = null;
          treeSlots.push(slot);
          treeColliders.push({ x: tx, z: tz, radius: 2.0, bottom: y, top: y + height });
          treeIndex++;
        }
      }
    }

    const treeFallbackMeshes = createTreeFallbackInstances(THREE, scene, treeSlots);

    // Real taxiways and apron shapes connect the runway to the terminal area.
    const taxiwayMaterial = new THREE.MeshStandardMaterial({ color: 0x646a6b, roughness: .97, side: THREE.DoubleSide });
    const taxiwayGeometries = [];
    for (const taxiway of ways.filter(way => way.tags.aeroway === 'taxiway' && pathLength(way.points) > 25)) {
      const widthTag = Number.parseFloat(String(taxiway.tags.width || '').replace(',', '.'));
      const width = Number.isFinite(widthTag) ? Math.min(42, Math.max(5, widthTag)) : 13;
      const ribbon = createRibbon(THREE, scene, resampleLine(taxiway.points, 14), width, taxiwayMaterial, heightAt, .19);
      if (ribbon) taxiwayGeometries.push(ribbon.geometry);
    }
    const taxiwayMerged = mergePositionGeometries(THREE, taxiwayGeometries);
    if (taxiwayMerged) {
      const taxiwayMesh = new THREE.Mesh(taxiwayMerged, taxiwayMaterial);
      taxiwayMesh.receiveShadow = true;
      scene.add(taxiwayMesh);
    }
    for (const apron of ways.filter(way => way.tags.aeroway === 'apron' && way.points.length >= 4).slice(0, 20)) {
      addPolygon(THREE, scene, apron.points, 0x747a7a, heightAt, .15, .95);
    }

    const roadMaterial = new THREE.MeshStandardMaterial({ color: 0x3e4243, roughness: .97, side: THREE.DoubleSide });
    const residentialMaterial = new THREE.MeshStandardMaterial({ color: 0x575853, roughness: 1, side: THREE.DoubleSide });
    const gravelMaterial = new THREE.MeshStandardMaterial({ color: 0x79796e, roughness: 1, side: THREE.DoubleSide });
    const roadSegments = roadWaySegments, carSpawns = [];
    const trafficRoads = roadWays.filter(road =>
      ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified'].includes(road.tags.highway));
    const trafficRoutes = buildConnectedRoadRoutes(trafficRoads);
    const roadGeometryBatches = [[], [], []];
    const sortedRoads = roadWays.filter(w => pathLength(w.points) > 110)
      .sort((a, b) => pathLength(b.points) - pathLength(a.points));
    for (let index = 0; index < sortedRoads.length; index++) {
      const road = sortedRoads[index];
      const width = roadWidth(road.tags);
      const materialIndex = ['motorway', 'trunk', 'primary', 'secondary'].includes(road.tags.highway)
        ? 0 : road.tags.highway === 'track' ? 2 : 1;
      const roadPoints = resampleLine(road.points, 20);
      const roadHeightAt = road.tags.bridge === 'yes' ? naturalHeight : waterBedHeight;
      const roadOffset = road.tags.bridge === 'yes' ? 1.1 : .22;
      const ribbon = createRibbon(THREE, scene, roadPoints, width, [roadMaterial, residentialMaterial, gravelMaterial][materialIndex], roadHeightAt, roadOffset);
      if (ribbon) roadGeometryBatches[materialIndex].push(ribbon.geometry);
      if (carSpawns.length < 10 && pathLength(road.points) > 260
        && ['primary', 'secondary', 'tertiary', 'residential', 'unclassified'].includes(road.tags.highway)) {
        const p = road.points[Math.floor(road.points.length * .45)];
        const a = road.points[Math.max(0, Math.floor(road.points.length * .45) - 1)];
        const b = road.points[Math.min(road.points.length - 1, Math.floor(road.points.length * .45) + 1)];
        carSpawns.push({ x: p.x, z: p.z, yaw: Math.atan2(-(b.x - a.x), -(b.z - a.z)) });
      }
    }
    for (let i = 0; i < roadGeometryBatches.length; i++) {
      const merged = mergePositionGeometries(THREE, roadGeometryBatches[i]);
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, [roadMaterial, residentialMaterial, gravelMaterial][i]);
      mesh.receiveShadow = true;
      scene.add(mesh);
    }

    const railRoutes = [];
    const railMaterial = mat.rail, ballastMaterial = mat.ballast;
    const sleeperGeometry = new THREE.BoxGeometry(3.3, .18, .8);
    for (const rail of railWays) {
      if (rail.points.length < 2) continue;
      const width = rail.tags.railway === 'rail' ? 5 : 3.2;
      const railHeightAt = rail.tags.bridge === 'yes' ? naturalHeight : heightAt;
      const ballast = createRibbon(THREE, scene, resampleLine(rail.points, 14), width, ballastMaterial, rail.tags.bridge === 'yes' ? naturalHeight : waterBedHeight, .14);
      if (ballast) scene.add(ballast.mesh);
      const detailedRailPoints = resampleLine(rail.points, 14);
      const points3 = detailedRailPoints.map(p => new THREE.Vector3(p.x, railHeightAt(p.x, p.z) + .52, p.z));
      const curve = new THREE.CatmullRomCurve3(points3);
      for (const offset of [-1.25, 1.25]) {
        const sidePoints = points3.map((p, index) => {
          const prev = points3[Math.max(0, index - 1)], next = points3[Math.min(points3.length - 1, index + 1)];
          const dx = next.x - prev.x, dz = next.z - prev.z, len = Math.max(.001, Math.hypot(dx, dz));
          return new THREE.Vector3(p.x - dz / len * offset, p.y, p.z + dx / len * offset);
        });
        const sideCurve = new THREE.CatmullRomCurve3(sidePoints);
        const railMesh = new THREE.Mesh(new THREE.TubeGeometry(sideCurve, Math.max(20, rail.points.length * 3), .12, 8, false), railMaterial);
        railMesh.castShadow = true;
        scene.add(railMesh);
      }
      const trackLength = pathLength(rail.points);
      const sleeperCount = Math.max(1, Math.floor(trackLength / 8));
      const sleepers = new THREE.InstancedMesh(
        sleeperGeometry,
        new THREE.MeshStandardMaterial({ color: 0x544536, roughness: 1 }),
        sleeperCount
      );
      const sleeperDummy = new THREE.Object3D();
      let distance = 0;
      let sleeperIndex = 0;
      while (distance < trackLength && sleeperIndex < sleeperCount) {
        let remain = distance, segment = 0;
        while (segment < rail.points.length - 2) {
          const length = Math.hypot(rail.points[segment + 1].x - rail.points[segment].x, rail.points[segment + 1].z - rail.points[segment].z);
          if (remain <= length) break;
          remain -= length; segment++;
        }
        const a = rail.points[segment], b = rail.points[Math.min(rail.points.length - 1, segment + 1)];
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        const t = Math.min(1, remain / Math.max(.001, length));
        const sx = a.x + (b.x - a.x) * t, sz = a.z + (b.z - a.z) * t;
        sleeperDummy.position.set(sx, heightAt(sx, sz) + .24, sz);
        sleeperDummy.rotation.set(0, Math.atan2(b.x - a.x, b.z - a.z), 0);
        sleeperDummy.updateMatrix();
        sleepers.setMatrixAt(sleeperIndex++, sleeperDummy.matrix);
        distance += 8;
      }
      sleepers.count = sleeperIndex;
      sleepers.instanceMatrix.needsUpdate = true;
      scene.add(sleepers);
      if (rail.tags.railway === 'rail' && trackLength > 900) railRoutes.push({ points: rail.points, length: trackLength });
    }
    railRoutes.sort((a, b) => b.length - a.length);
    function stitchRailRoute(sourceWays) {
      const segments = sourceWays.filter(way => way.points.length > 1)
        .slice().sort((a, b) => pathLength(b.points) - pathLength(a.points));
      let best = segments[0]?.points || [];
      let bestLength = pathLength(best);
      for (let startIndex = 0; startIndex < Math.min(segments.length, 24); startIndex++) {
        const used = new Set([startIndex]);
        let chain = segments[startIndex].points.slice();
        let extended = true;
        while (extended && used.size < segments.length) {
          extended = false;
          const head = chain[0], tail = chain[chain.length - 1];
          for (let i = 0; i < segments.length; i++) {
            if (used.has(i)) continue;
            const candidate = segments[i].points;
            const first = candidate[0], last = candidate[candidate.length - 1];
            if (Math.hypot(tail.x - first.x, tail.z - first.z) < 4) {
              chain.push(...candidate.slice(1)); used.add(i); extended = true; break;
            }
            if (Math.hypot(tail.x - last.x, tail.z - last.z) < 4) {
              chain.push(...candidate.slice(0, -1).reverse()); used.add(i); extended = true; break;
            }
            if (Math.hypot(head.x - last.x, head.z - last.z) < 4) {
              chain = candidate.slice(0, -1).concat(chain); used.add(i); extended = true; break;
            }
            if (Math.hypot(head.x - first.x, head.z - first.z) < 4) {
              chain = candidate.slice(1).reverse().concat(chain); used.add(i); extended = true; break;
            }
          }
        }
        const length = pathLength(chain);
        if (length > bestLength) { best = chain; bestLength = length; }
      }
      return best;
    }
    const stitchedRail = stitchRailRoute(railWays.filter(way => way.tags.railway === 'rail'));
    const primaryRail = railRoutes[0]?.points || [];
    const trainRoute = resampleLine(
      pathLength(stitchedRail) > pathLength(primaryRail) ? stitchedRail : primaryRail,
      16
    );

    const stations = [];
    const stationSlots = [];
    const busStopSlots = [];
    for (const element of elements) {
      const isStation = element.type === 'node'
        ? element.tags?.railway === 'station' || element.tags?.public_transport === 'station'
        : element.tags?.railway === 'station';
      if (!isStation) continue;
      const points = element.type === 'relation'
        ? relationOuterRings(element).flat()
        : wayPoints(element);
      if (!points.length) continue;
      const x = points.reduce((sum, p) => sum + p.x, 0) / points.length;
      const z = points.reduce((sum, p) => sum + p.z, 0) / points.length;
      const y = heightAt(x, z);
      let stationYaw = 0, stationTrackDistance = Infinity;
      for (let i = 1; i < trainRoute.length; i++) {
        const a = trainRoute[i - 1], b = trainRoute[i];
        const near = distanceToSegment(x, z, a, b);
        if (near.distance < stationTrackDistance) {
          stationTrackDistance = near.distance;
          stationYaw = Math.atan2(-(b.x - a.x), -(b.z - a.z));
        }
      }
      const stationRoot = new THREE.Group();
      stationRoot.position.set(x, y, z);
      stationRoot.rotation.y = stationYaw + Math.PI / 2;
      const platform = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(72, .6, 9), mat.concrete);
      base.position.set(0, .3, 0);
      base.receiveShadow = true;
      platform.add(base);
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(34, .4, 8),
        new THREE.MeshStandardMaterial({ color: 0x59666c, metalness: .45, roughness: .55 })
      );
      roof.position.set(0, 5.3, 0);
      platform.add(roof);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(30, 3.8, .25),
        new THREE.MeshStandardMaterial({ color: 0x648896, metalness: .1, roughness: .25 }));
      glass.position.set(0, 2.6, -3.7);
      platform.add(glass);
      stationRoot.add(platform);
      scene.add(stationRoot);
      stationSlots.push({
        group: stationRoot, fallback: platform, asset: 'trainStation',
        x, z, ground: y, width: 72, depth: 24, maxHeight: 17, rotation: 0
      });
      stations.push({ x, z, y, yaw: stationYaw, name: element.tags?.name || 'Bahnhof' });
    }
    const busStopNodes = elements.filter(element => element.type === 'node' && element.tags?.highway === 'bus_stop');
    for (const element of busStopNodes.slice(0, 100)) {
      const point = localPoint(element.lat, element.lon);
      const group = new THREE.Group();
      group.position.set(point.x, heightAt(point.x, point.z), point.z);
      scene.add(group);
      busStopSlots.push({
        group, fallback: null, asset: 'busStop',
        x: point.x, z: point.z, ground: heightAt(point.x, point.z),
        width: 7, depth: 4, maxHeight: 6, rotation: seeded(element.id, 4, 8) * Math.PI * 2
      });
    }

    const waterMeshes = [];
    const waterGeometryBatch = [];
    for (const water of waterWays) {
      const width = water.tags.waterway === 'river' ? 21 : water.tags.waterway === 'canal' ? 12 : 4.8;
      const waterLayer = createRibbon(THREE, scene, resampleLine(water.points, 16), width, mat.water, waterBedHeight, .28);
      if (waterLayer) waterGeometryBatch.push(waterLayer.geometry);
    }
    const mergedWater = mergePositionGeometries(THREE, waterGeometryBatch);
    if (mergedWater) {
      const waterMesh = new THREE.Mesh(mergedWater, mat.water);
      waterMesh.receiveShadow = true;
      scene.add(waterMesh);
      waterMeshes.push(mergedWater);
    }
    const tunnelMat = new THREE.MeshStandardMaterial({ color: 0x474b4d, roughness: .97, side: THREE.DoubleSide });
    for (const tunnel of tunnelWays) makeTunnel(THREE, scene, tunnel.points, tunnel.tags.railway ? 5 : Math.max(5, roadWidth(tunnel.tags)), heightAt);

    makeAirportRunway(THREE, scene, runway, heightAt);
    const controlTower = new THREE.Group();
    const towerX = runway.x + Math.cos(runway.yaw) * 82 - Math.sin(runway.yaw) * 95;
    const towerZ = runway.z - Math.sin(runway.yaw) * 82 - Math.cos(runway.yaw) * 95;
    const airportTowerBase = new THREE.Mesh(new THREE.BoxGeometry(13, 19, 13),
      new THREE.MeshStandardMaterial({ color: 0x9a9a8d, roughness: .8 }));
    airportTowerBase.position.set(towerX, runway.y + 9.5, towerZ);
    controlTower.add(airportTowerBase);
    const towerGlass = new THREE.Mesh(new THREE.BoxGeometry(16, 5, 16),
      new THREE.MeshStandardMaterial({ color: 0x436d7d, metalness: .15, roughness: .2 }));
    towerGlass.position.set(towerX, runway.y + 21.5, towerZ);
    controlTower.add(towerGlass);
    scene.add(controlTower);
    solids.push({
      minX: towerX - 10, maxX: towerX + 10, minZ: towerZ - 10, maxZ: towerZ + 10,
      bottom: runway.y, top: runway.y + 27, kind: 'tower'
    });

    const waterEntries = waterWays.slice().sort((a, b) => pathLength(b.points) - pathLength(a.points)).slice(0, 500);
    const waterGrid = new Map();
    for (const way of waterEntries) {
      const halfWidth = way.tags.waterway === 'river' ? 10.5 : way.tags.waterway === 'canal' ? 6 : 2.4;
      for (let i = 1; i < way.points.length; i++) {
        const a = way.points[i - 1], b = way.points[i];
        const segment = { a, b, halfWidth };
        addGridItem(waterGrid, segment,
          Math.min(a.x, b.x), Math.max(a.x, b.x),
          Math.min(a.z, b.z), Math.max(a.z, b.z), halfWidth + 3);
      }
    }
    function waterAt(x, z) {
      let nearest = null, nearestDistance = Infinity;
      const roadBridges = roadGrid.get(gridKey(x, z)) || [];
      for (const bridge of roadBridges) {
        if (bridge.yOffset <= .5) continue;
        if (distanceToSegment(x, z, { x: bridge.x1, z: bridge.z1 }, { x: bridge.x2, z: bridge.z2 }).distance <= bridge.width / 2 + 2) return null;
      }
      for (const bridge of railBridgeGrid.get(gridKey(x, z)) || []) {
        if (distanceToSegment(x, z, bridge.a, bridge.b).distance <= bridge.width / 2 + 2) return null;
      }
      for (const segment of waterGrid.get(gridKey(x, z)) || []) {
        const near = distanceToSegment(x, z, segment.a, segment.b);
        if (near.distance < segment.halfWidth && near.distance < nearestDistance) {
          nearestDistance = near.distance;
          nearest = waterBedHeight(near.x, near.z) + .28;
        }
      }
      return nearest;
    }

    // One spatial index powers walking, driving and aircraft collision checks.
    const collisionGrid = new Map();
    function addCollision(item, minX, maxX, minZ, maxZ, padding = 22) {
      addGridItem(collisionGrid, item, minX, maxX, minZ, maxZ, padding);
    }
    for (const box of solids) addCollision({ type: 'solid', item: box }, box.minX, box.maxX, box.minZ, box.maxZ);
    for (const tree of treeColliders) addCollision({
      type: 'tree', item: tree
    }, tree.x, tree.x, tree.z, tree.z, tree.radius + 22);
    for (const building of enterableBuildings) addCollision({
      type: 'enterable', item: building
    }, building.x - building.width / 2, building.x + building.width / 2,
      building.z - building.depth / 2, building.z + building.depth / 2);

    function getCollisionCandidates(x, z) {
      return collisionGrid.get(gridKey(x, z)) || [];
    }
    function collidesGround(x, z, radius = .8) {
      for (const entry of getCollisionCandidates(x, z)) {
        const object = entry.item;
        if (entry.type === 'tree') {
          if (Math.hypot(x - object.x, z - object.z) <= object.radius + radius) return true;
          continue;
        }
        if (entry.type === 'enterable') {
          const maxZ = object.z + object.depth / 2;
          const atDoor = Math.abs(x - object.x) < 2.2
            && z >= maxZ - 2.8 && z <= maxZ + 3.2;
          if (atDoor) continue;
        }
        const minX = entry.type === 'enterable' ? object.x - object.width / 2 : object.minX;
        const maxX = entry.type === 'enterable' ? object.x + object.width / 2 : object.maxX;
        const minZ = entry.type === 'enterable' ? object.z - object.depth / 2 : object.minZ;
        const maxZ = entry.type === 'enterable' ? object.z + object.depth / 2 : object.maxZ;
        const cx = Math.max(minX, Math.min(x, maxX));
        const cz = Math.max(minZ, Math.min(z, maxZ));
        if (Math.hypot(x - cx, z - cz) <= radius) return true;
      }
      return false;
    }
    function querySolid(x, y, z, radius = 6, halfHeight = 3) {
      if (x < bounds.minX + 10 || x > bounds.maxX - 10 || z < bounds.minZ + 10 || z > bounds.maxZ - 10) return { type: 'map-edge' };
      for (const entry of getCollisionCandidates(x, z)) {
        const object = entry.item;
        if (entry.type === 'tree') {
          if (y + halfHeight < object.bottom || y - halfHeight > object.top) continue;
          if (Math.hypot(x - object.x, z - object.z) <= object.radius + radius) return { type: 'tree', object };
        } else {
          const bottom = entry.type === 'enterable' ? object.ground : object.bottom;
          const top = entry.type === 'enterable' ? object.ground + 16 : object.top;
          if (y + halfHeight < bottom || y - halfHeight > top) continue;
          const minX = entry.type === 'enterable' ? object.x - object.width / 2 : object.minX;
          const maxX = entry.type === 'enterable' ? object.x + object.width / 2 : object.maxX;
          const minZ = entry.type === 'enterable' ? object.z - object.depth / 2 : object.minZ;
          const maxZ = entry.type === 'enterable' ? object.z + object.depth / 2 : object.maxZ;
          const cx = Math.max(minX, Math.min(x, maxX));
          const cz = Math.max(minZ, Math.min(z, maxZ));
          if (Math.hypot(x - cx, z - cz) <= radius) return { type: entry.type === 'enterable' ? 'building' : object.kind || 'building', object };
        }
      }
      return null;
    }
    function findNearestRoad(x, z) {
      let best = null, bestDistance = Infinity;
      const visited = new Set();
      const cx = Math.floor(x / gridCellSize), cz = Math.floor(z / gridCellSize);
      for (let ring = 0; ring <= 2; ring++) {
        for (let gx = cx - ring; gx <= cx + ring; gx++) {
          for (let gz = cz - ring; gz <= cz + ring; gz++) {
            if (Math.max(Math.abs(gx - cx), Math.abs(gz - cz)) !== ring) continue;
            const key = gx + ':' + gz;
            for (const road of roadGrid.get(key) || []) {
              if (visited.has(road)) continue;
              visited.add(road);
              const near = distanceToSegment(x, z, { x: road.x1, z: road.z1 }, { x: road.x2, z: road.z2 });
              if (near.distance < bestDistance) {
                bestDistance = near.distance;
                best = {
                  x: near.x, z: near.z, distance: near.distance, width: road.width,
                  height: heightAt(near.x, near.z),
                  yaw: Math.atan2(-(road.x2 - road.x1), -(road.z2 - road.z1))
                };
              }
            }
          }
        }
      }
      return best;
    }
    const servedStations = stations.filter(station => {
      if (trainRoute.length < 2) return false;
      for (let i = 1; i < trainRoute.length; i++) {
        if (distanceToSegment(station.x, station.z, trainRoute[i - 1], trainRoute[i]).distance < 110) return true;
      }
      return false;
    });
    report('ECHTE KARTE GELADEN · ' + buildingCount + ' GEBÄUDE · ' + treeIndex + ' BÄUME · ' + roadSegments.length + ' STRASSENSEGMENTE');
    function animateWater(time) {
      for (const geometry of waterMeshes) {
        const attribute = geometry.getAttribute('position');
        for (let i = 0; i < attribute.count; i++) {
          const x = attribute.getX(i), z = attribute.getZ(i);
          attribute.setY(i, waterBedHeight(x, z) + .28 + Math.sin(z * .018 + time * 1.25) * .11 + Math.cos(x * .02 - time) * .06);
        }
        attribute.needsUpdate = true;
        geometry.computeVertexNormals();
      }
    }
    return {
      bounds, solids, treeColliders, buildingSlots, stationSlots, busStopSlots, treeSlots, enterableBuildings,
      roadSegments, trafficRoutes, carSpawns, runway, heightAt, waterAt, querySolid, collidesGround, animateWater,
      stations: servedStations, trainRoute, findNearestRoad, treeFallbackMeshes, scene,
      vehicleModelNames: ['carSedan', 'carElectric', 'carTaxi', 'carBus', 'carTruck'],
      mapSource: 'OpenStreetMap'
    };
  } catch (error) {
    console.warn('Echte OpenStreetMap-Welt konnte nicht geladen werden:', error);
    report('ECHTE KARTE NICHT ERREICHBAR · LOKALE ERSATZKARTE WIRD GELADEN');
    return createHandcraftedWorld(THREE, scene);
  }
}
