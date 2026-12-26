import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js';

const palette = [0x89949b,0x9d978c,0x6d7f8a,0xb0a99b,0x747b82,0x9b806f];
const shared = {
  glass: new THREE.MeshStandardMaterial({color:0x9bc7d7,metalness:.45,roughness:.22,emissive:0x172b38,emissiveIntensity:.18}),
  roof: new THREE.MeshStandardMaterial({color:0x4b555d,roughness:.88}),
  detail: new THREE.MeshStandardMaterial({color:0x29343b,metalness:.55,roughness:.55})
};
function random01(seed) {
  let x = seed | 0;
  x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
  return (x >>> 0) / 4294967295;
}
function hash(x,z,n=0) {
  return Math.imul((x+8192)|0,374761393) ^ Math.imul((z+8192)|0,668265263) ^ Math.imul(n+1,1442695041);
}
export function createCityChunk(cx,cz,world,tileSize=48,chunkSize=16) {
  const group = new THREE.Group();
  group.name = 'city-chunk-'+cx+'-'+cz;
  const colliders = [];
  for (let lz=0;lz<chunkSize;lz++) for (let lx=0;lx<chunkSize;lx++) {
    const tx=cx*chunkSize+lx-8, tz=cz*chunkSize+lz-8;
    const tile=world.get(tx+','+tz);
    if (!tile || tile.water || (tile.cityDensity||0)<.13) continue;
    const density=Math.min(1,Math.max(0,(tile.cityDensity-.10)*2.1));
    const count=1+Math.floor(random01(hash(tx,tz,4))*Math.min(3,1+density*2));
    const ground=tile.elevation*.035;
    for(let i=0;i<count;i++) {
      const seed=hash(tx,tz,i+11), r1=random01(seed),r2=random01(seed+17),r3=random01(seed+39),r4=random01(seed+71);
      const width=7+r1*10, depth=7+r2*10;
      const height=11+Math.pow(r3,1.35)*(22+tile.cityDensity*120);
      const wx=(cx*chunkSize+lx)*tileSize+(r1-.5)*(tileSize-width-5);
      const wz=(cz*chunkSize+lz)*tileSize+(r2-.5)*(tileSize-depth-5);
      const bodyMat=new THREE.MeshStandardMaterial({color:palette[Math.floor(r4*palette.length)],roughness:.82,metalness:.08});
      const building=new THREE.Group();
      building.position.set(wx,ground,wz);
      building.rotation.y=(Math.floor(r1*4)*Math.PI/2);
      const body=new THREE.Mesh(new THREE.BoxGeometry(width,height,depth),bodyMat);
      body.position.y=height/2;body.castShadow=true;body.receiveShadow=true;body.userData.ownedMaterial=true;building.add(body);
      const roof=new THREE.Mesh(new THREE.BoxGeometry(width+0.5,0.65,depth+0.5),shared.roof);
      roof.position.y=height+.32;roof.castShadow=true;building.add(roof);
      const floors=Math.max(2,Math.floor(height/3.5));
      for(let f=0;f<floors;f++) {
        const y=2.2+f*3.35;
        const windowStrip=new THREE.Mesh(new THREE.BoxGeometry(width*.78,.95,.07),shared.glass);
        windowStrip.position.set(0,y,depth/2+.045);building.add(windowStrip);
        const sideStrip=new THREE.Mesh(new THREE.BoxGeometry(.07,.95,depth*.72),shared.glass);
        sideStrip.position.set(width/2+.045,y,0);building.add(sideStrip);
      }
      if(height>24) {
        const hvac=new THREE.Mesh(new THREE.BoxGeometry(width*.25,1.8,depth*.22),shared.detail);
        hvac.position.set(width*.2,height+1.2,-depth*.18);hvac.castShadow=true;building.add(hvac);
      }
      group.add(building);
      const center=new THREE.Vector3(wx,ground+height/2,wz);
      const quarterTurn=Math.round(building.rotation.y/(Math.PI/2))%2===1;const half=new THREE.Vector3((quarterTurn?depth:width)/2,height/2,(quarterTurn?width:depth)/2);
      // Conservative world-space AABB; rotation is snapped to quarter turns.
      colliders.push({min:center.clone().sub(half),max:center.clone().add(half),center,radius:Math.hypot(width,depth)*.5,top:ground+height});
    }
  }
  return {group,colliders};
}
