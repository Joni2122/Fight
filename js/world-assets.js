const modelUrl = (file) => new URL('../assets/models/' + file, import.meta.url).href;

const MODEL_URLS = {
  houseSimple: modelUrl('house-simple.glb'),
  houseMedium: modelUrl('house-medium.glb'),
  townhouse: modelUrl('townhouse.glb'),
  houseTerrace: modelUrl('house-terrace.glb'),
  houseLuxury: modelUrl('house-luxury.glb'),
  houseHillside: modelUrl('house-hillside.glb'),
  houseTimber: modelUrl('house-timber.glb'),
  houseAttic: modelUrl('house-attic.glb'),
  apartmentTall: modelUrl('apartment-tall.glb'),
  apartmentBlock: modelUrl('apartment-block.glb'),
  officeTower: modelUrl('office.glb'),
  hotel: modelUrl('hotel.glb'),
  shopCorner: modelUrl('shop-corner.glb'),
  shopFront: modelUrl('shop-front.glb'),
  restaurant: modelUrl('restaurant.glb'),
  suburbanA: modelUrl('suburban-a.glb'),
  suburbanC: modelUrl('suburban-c.glb'),
  suburbanE: modelUrl('suburban-e.glb'),
  suburbanH: modelUrl('suburban-h.glb'),
  treeBroad: modelUrl('tree-large.glb'),
  treePine: modelUrl('tree-small.glb'),
  carSedan: modelUrl('car-sedan.glb'),
  carElectric: modelUrl('car-electric.glb'),
  carTaxi: modelUrl('car-taxi.glb'),
  carBus: modelUrl('car-bus.glb'),
  carTruck: modelUrl('car-truck.glb'),
  trainStation: modelUrl('train-station.glb'),
  busStop: modelUrl('bus-stop.glb')
};

function cloneAndFit(THREE, source, slot) {
  const model = source.clone(true);
  model.position.set(0, 0, 0);
  model.rotation.set(0, slot.rotation || 0, 0);
  model.scale.set(1, 1, 1);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const horizontalFit = Math.min(
    (slot.width || slot.height || size.x) / Math.max(size.x, .001),
    (slot.depth || slot.width || size.z) / Math.max(size.z, .001)
  );
  const verticalFit = slot.maxHeight ? slot.maxHeight / Math.max(size.y, .001) : Infinity;
  const scale = Math.max(.001, Math.min(horizontalFit, verticalFit));
  model.scale.setScalar(scale);
  const fitted = new THREE.Box3().setFromObject(model);
  const center = fitted.getCenter(new THREE.Vector3());
  model.position.x += (slot.x || 0) - center.x;
  model.position.y += (slot.ground || 0) - fitted.min.y;
  model.position.z += (slot.z || 0) - center.z;
  model.traverse((object) => {
    if (!object.isMesh) return;
    object.castShadow = true;
    object.receiveShadow = true;
    const list = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of list) {
      if ('roughness' in material) material.roughness = Math.max(.34, material.roughness ?? .75);
    }
  });
  return model;
}

function installTreeInstances(THREE, source, slots, scene) {
  if (!slots.length) return 0;
  source.updateMatrixWorld(true);
  const modelBounds = new THREE.Box3().setFromObject(source);
  const modelSize = modelBounds.getSize(new THREE.Vector3());
  const modelCenter = modelBounds.getCenter(new THREE.Vector3());
  const baseHeight = Math.max(.05, modelSize.y);
  const meshes = [];
  source.traverse((object) => {
    if (object.isMesh) meshes.push(object);
  });
  if (!meshes.length) return 0;

  const originShift = new THREE.Vector3(-modelCenter.x, -modelBounds.min.y, -modelCenter.z);
  for (const sourceMesh of meshes) {
    const geometry = sourceMesh.geometry.clone();
    geometry.applyMatrix4(sourceMesh.matrixWorld);
    geometry.translate(originShift.x, originShift.y, originShift.z);
    const instanced = new THREE.InstancedMesh(geometry, sourceMesh.material, slots.length);
    instanced.castShadow = true;
    instanced.receiveShadow = true;
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const matrix = new THREE.Matrix4();

    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      const factor = slot.height / baseHeight;
      position.set(slot.x, slot.ground, slot.z);
      quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), slot.rotation || 0);
      scale.set(factor, factor, factor);
      matrix.compose(position, quaternion, scale);
      instanced.setMatrixAt(i, matrix);
      if (slot.group) slot.group.visible = false;
    }
    instanced.count = slots.length;
    instanced.instanceMatrix.needsUpdate = true;
    instanced.computeBoundingSphere();
    scene.add(instanced);
  }
  return slots.length;
}

export async function installWorldModels(THREE, loader, world, onStatus = () => {}, scene) {
  const buildingSlots = world.buildingSlots || [];
  const treeSlots = world.treeSlots || [];
  const stationSlots = world.stationSlots || [];
  const busStopSlots = world.busStopSlots || [];
  const required = new Set([
    ...buildingSlots.map(slot => slot.asset),
    ...treeSlots.map(slot => slot.asset),
    ...stationSlots.map(slot => slot.asset),
    ...busStopSlots.map(slot => slot.asset),
    ...(world.vehicleModelNames || [])
  ]);
  const entries = Array.from(required).filter(name => MODEL_URLS[name]).map(name => [name, MODEL_URLS[name]]);
  const loaded = new Map();
  let finished = 0;
  await Promise.all(entries.map(async ([name, url]) => {
    try {
      const gltf = await loader.loadAsync(url);
      loaded.set(name, gltf.scene);
    } catch (error) {
      console.warn('3D-Modell konnte nicht geladen werden:', name, error);
    } finally {
      finished++;
      onStatus('3D-Modelle ' + finished + '/' + entries.length + ' geladen …');
    }
  }));

  let buildings = 0;
  for (const slot of buildingSlots) {
    const source = loaded.get(slot.asset);
    if (!source) continue;
    try {
      const model = cloneAndFit(THREE, source, { ...slot, x: 0, z: 0, ground: 0 });
      if (slot.fallback) slot.fallback.visible = false;
      slot.group.add(model);
      buildings++;
    } catch (error) {
      console.warn('Gebäudemodell fehlgeschlagen:', slot.asset, error);
    }
  }

  let stations = 0;
  for (const slot of [...stationSlots, ...busStopSlots]) {
    const source = loaded.get(slot.asset);
    if (!source) continue;
    try {
      const model = cloneAndFit(THREE, source, { ...slot, x: 0, z: 0, ground: 0 });
      if (slot.fallback) slot.fallback.visible = false;
      slot.group.add(model);
      stations++;
    } catch (error) {
      console.warn('Haltestellenmodell fehlgeschlagen:', slot.asset, error);
    }
  }

  let trees = 0;
  for (const asset of ['treeBroad', 'treePine']) {
    const source = loaded.get(asset);
    const slots = treeSlots.filter(slot => slot.asset === asset);
    if (!source || !slots.length) continue;
    try {
      trees += installTreeInstances(THREE, source, slots, scene || world.scene);
    } catch (error) {
      console.warn('Baummodell fehlgeschlagen:', asset, error);
    }
  }

  world.vehicleModelSources = {};
  for (const asset of world.vehicleModelNames || []) {
    if (loaded.has(asset)) world.vehicleModelSources[asset] = loaded.get(asset);
  }

  if (world.treeFallbackMeshes) {
    for (const asset of ['treeBroad', 'treePine']) {
      if (!loaded.has(asset)) continue;
      for (const mesh of world.treeFallbackMeshes[asset] || []) mesh.visible = false;
    }
  }
  onStatus('WELT BEREIT · ' + buildings + ' 3D-GEBÄUDE · ' + stations + ' BAHNHOFSMODELLE · ' + trees + ' INSTANZIERTE 3D-BÄUME');
  return { buildings, stations, trees, loadedModels: loaded.size, failedModels: entries.length - loaded.size };
}
