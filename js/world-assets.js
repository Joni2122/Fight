const modelUrl = (file) => new URL(`../assets/models/${file}`, import.meta.url).href;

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
  treePine: modelUrl('tree-small.glb')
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
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
      if (object.material) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          if ('roughness' in material) material.roughness = Math.max(.28, material.roughness ?? .7);
        }
      }
    }
  });
  return model;
}

export async function installWorldModels(THREE, loader, world, onStatus = () => {}) {
  const entries = Object.entries(MODEL_URLS);
  const loaded = new Map();
  let finished = 0;
  const results = await Promise.all(entries.map(async ([name, url]) => {
    try {
      const gltf = await loader.loadAsync(url);
      loaded.set(name, gltf.scene);
    } catch (error) {
      console.warn('3D-Modell konnte nicht geladen werden:', name, error);
    } finally {
      finished++;
      onStatus(`3D-Modelle ${finished}/${entries.length} geladen …`);
    }
  }));

  let buildings = 0;
  for (const slot of world.buildingSlots || []) {
    const source = loaded.get(slot.asset);
    if (!source) continue;
    try {
      const model = cloneAndFit(THREE, source, { ...slot, x: 0, z: 0, ground: 0 });
      slot.fallback.visible = false;
      slot.group.add(model);
      buildings++;
    } catch (error) {
      console.warn('Gebäudemodell fehlgeschlagen:', slot.asset, error);
    }
  }

  let trees = 0;
  for (const slot of world.treeSlots || []) {
    const source = loaded.get(slot.asset);
    if (!source) continue;
    try {
      const model = cloneAndFit(THREE, source, {
        x: 0, z: 0, ground: 0, rotation: slot.rotation,
        width: slot.height * .72, depth: slot.height * .72,
        maxHeight: slot.height
      });
      // GLB trees are centered and fitted to the planted tree's target height.
      const bounds = new THREE.Box3().setFromObject(model);
      const center = bounds.getCenter(new THREE.Vector3());
      model.position.x -= center.x;
      model.position.z -= center.z;
      model.position.y -= bounds.min.y;
      slot.fallback.visible = false;
      slot.group.add(model);
      trees++;
    } catch (error) {
      console.warn('Baummodell fehlgeschlagen:', slot.asset, error);
    }
  }

  onStatus(`WELT BEREIT · ${buildings} 3D-GEBÄUDE · ${trees} 3D-BÄUME`);
  return { buildings, trees, loadedModels: loaded.size, failedModels: entries.length - loaded.size };
}
