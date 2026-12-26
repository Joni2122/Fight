import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js';

const palette=[0x697984,0x89949b,0xaaa79c,0x687d8b,0x8c796b,0x5d6872,0xb5b7b3];
const glass=new THREE.MeshStandardMaterial({color:0x8bc4d8,metalness:.38,roughness:.2,emissive:0x102c3b,emissiveIntensity:.12});
const roofMat=new THREE.MeshStandardMaterial({color:0x3c4852,roughness:.9});
const roadMat=new THREE.MeshStandardMaterial({color:0x252d33,roughness:.96});
const lineMat=new THREE.MeshBasicMaterial({color:0xe9dfbd});
const trunkMat=new THREE.MeshStandardMaterial({color:0x584331,roughness:1});
const leafMats=[0x294e37,0x386342,0x496d43,0x607a48].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:1}));
const detailMat=new THREE.MeshStandardMaterial({color:0x45535b,metalness:.45,roughness:.55});
for(const m of [glass,roofMat,roadMat,lineMat,trunkMat,detailMat,...leafMats])m.userData.shared=true;
const dummy=new THREE.Object3D();
function rand(seed){let x=seed|0;x^=x<<13;x^=x>>>17;x^=x<<5;return(x>>>0)/4294967295}
function hash(x,z,n=0){return Math.imul((x+8192)|0,374761393)^Math.imul((z+8192)|0,668265263)^Math.imul(n+1,1442695041)}
export function createCityChunk(cx,cz,world,tileSize=48,chunkSize=16){
 const group=new THREE.Group(),colliders=[],buildings=[],windows=[],roofs=[];
 for(let z=0;z<chunkSize;z++)for(let x=0;x<chunkSize;x++){
  const tx=cx*chunkSize+x,tz=cz*chunkSize+z,tile=world.get(tx+','+tz);
  if(!tile||tile.water||(tile.cityDensity||0)<.24)continue;
  const density=Math.min(1,(tile.cityDensity-.1)*2.1),count=density>.75&&rand(hash(tx,tz,4))>.62?2:1,ground=tile.elevation*.035;
  for(let i=0;i<count;i++){
   const seed=hash(tx,tz,i+11),a=rand(seed),b=rand(seed+17),c=rand(seed+39),d=rand(seed+71);
   const w=8+a*12,dep=8+b*12,h=12+Math.pow(c,1.3)*(25+tile.cityDensity*155);
   const wx=(tx+.5)*tileSize+(a-.5)*(tileSize-w-4),wz=(tz+.5)*tileSize+(b-.5)*(tileSize-dep-4);
   const rot=Math.floor(d*4)*Math.PI/2;
   buildings.push({x:wx,y:ground+h/2,z:wz,w,h,d:dep,rot,color:palette[Math.floor(rand(seed+93)*palette.length)]});
   roofs.push({x:wx,y:ground+h+.22,z:wz,w:w+1,d:dep+1,rot});
   colliders.push({min:new THREE.Vector3(wx-(rot%(Math.PI)===0?w:dep)/2,ground,wz-(rot%(Math.PI)===0?dep:w)/2),max:new THREE.Vector3(wx+(rot%(Math.PI)===0?w:dep)/2,ground+h,wz+(rot%(Math.PI)===0?dep:w)/2),center:new THREE.Vector3(wx,ground+h/2,wz),radius:Math.hypot(w,dep)*.5,top:ground+h});
   if(h>30)for(let f=3;f<h-3;f+=4)windows.push({x:wx,y:ground+f,z:wz,w:w*.8,d:dep*.8,rot});
  }
 }
 if(buildings.length){
  const geom=new THREE.BoxGeometry(1,1,1),mesh=new THREE.InstancedMesh(geom,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:.12}),buildings.length);
  buildings.forEach((b,i)=>{dummy.position.set(b.x,b.y,b.z);dummy.rotation.set(0,b.rot,0);dummy.scale.set(b.w,b.h,b.d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,new THREE.Color(b.color))});
  mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.castShadow=false;mesh.receiveShadow=false;group.add(mesh);
  const roof=new THREE.InstancedMesh(geom,roofMat,roofs.length);
  roofs.forEach((b,i)=>{dummy.position.set(b.x,b.y,b.z);dummy.rotation.set(0,b.rot,0);dummy.scale.set(b.w,.45,b.d);dummy.updateMatrix();roof.setMatrixAt(i,dummy.matrix)});
  roof.instanceMatrix.needsUpdate=true;group.add(roof);
  const winGeo=new THREE.BoxGeometry(1,1,1),win=new THREE.InstancedMesh(winGeo,glass,windows.length);
  windows.forEach((b,i)=>{dummy.position.set(b.x,b.y,b.z);dummy.rotation.set(0,b.rot,0);dummy.scale.set(b.w,.7,.08);dummy.updateMatrix();win.setMatrixAt(i,dummy.matrix)});
  win.instanceMatrix.needsUpdate=true;group.add(win);
 }
 // City streets and tree belts: few long meshes instead of hundreds of draw calls.
 const road=new THREE.Mesh(new THREE.BoxGeometry(chunkSize*tileSize,.16,7),roadMat);road.position.set(cx*chunkSize*tileSize+chunkSize*tileSize/2,1.2,cz*chunkSize*tileSize+chunkSize*tileSize/2);group.add(road);
 const stripe=new THREE.Mesh(new THREE.BoxGeometry(chunkSize*tileSize,.05,.22),lineMat);stripe.position.set(road.position.x,1.31,road.position.z);group.add(stripe);
 const trees=[];for(let i=0;i<42;i++){const seed=hash(cx*31+i,cz*19+i,8),x=rand(seed)*chunkSize*tileSize,z=rand(seed+3)*chunkSize*tileSize,tx=cx*chunkSize+Math.floor(x/tileSize),tz=cz*chunkSize+Math.floor(z/tileSize),t=world.get(tx+','+tz);if(!t||t.water||t.biome==='desert'||t.cityDensity>.3)continue;trees.push({x:cx*chunkSize*tileSize+x,y:t.elevation*.035,z:cz*chunkSize*tileSize+z,s:3+rand(seed+5)*5,c:Math.floor(rand(seed+7)*leafMats.length)})}
 if(trees.length){const trunk=new THREE.InstancedMesh(new THREE.CylinderGeometry(.18,.32,1,5),trunkMat,trees.length),canopy=new THREE.InstancedMesh(new THREE.ConeGeometry(.8,2.4,6),leafMats[0],trees.length);trees.forEach((t,i)=>{dummy.position.set(t.x,t.y+t.s*.35,t.z);dummy.scale.set(t.s*.12,t.s*.7,t.s*.12);dummy.updateMatrix();trunk.setMatrixAt(i,dummy.matrix);dummy.position.set(t.x,t.y+t.s*1.1,t.z);dummy.scale.set(t.s,t.s,t.s);dummy.updateMatrix();canopy.setMatrixAt(i,dummy.matrix);canopy.setColorAt(i,new THREE.Color([0x294e37,0x386342,0x496d43,0x607a48][t.c]))});trunk.instanceMatrix.needsUpdate=true;canopy.instanceMatrix.needsUpdate=true;group.add(trunk,canopy)}
 return{group,colliders};
}