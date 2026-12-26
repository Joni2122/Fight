import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js';
const asphalt=new THREE.MeshStandardMaterial({color:0x30363b,roughness:.96}),railMat=new THREE.MeshStandardMaterial({color:0x89949a,metalness:.8,roughness:.3}),wood=new THREE.MeshStandardMaterial({color:0x584633,roughness:1}),white=new THREE.MeshBasicMaterial({color:0xece9df}),carPaint=[0xc34c42,0x3d718d,0xc3c7c9,0x343b42].map(color=>new THREE.MeshStandardMaterial({color,metalness:.35,roughness:.38}));
for(const m of [asphalt,railMat,wood,white,...carPaint])m.userData.shared=true;
const dummy=new THREE.Object3D();
function rand(n){const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)}
export function createWorldDetails(cx,cz,tileSize,chunkSize,heightAt){
 const g=new THREE.Group(),span=tileSize*chunkSize,x0=cx*span,z0=cz*span,midX=x0+span/2,midZ=z0+span/2;
 // Road crossing the chunk with lane markings and compact traffic.
 const roadY=heightAt(midX,midZ)+1.2,road=new THREE.Mesh(new THREE.BoxGeometry(span,.45,10),asphalt);road.position.set(midX,roadY,midZ);g.add(road);
 const lane=new THREE.Mesh(new THREE.BoxGeometry(span,.08,.22),white);lane.position.set(midX,roadY+.27,midZ);g.add(lane);
 const cars=new THREE.Group();for(let i=0;i<5;i++){const x=x0+50+i*145,z=midZ+(i%2?2.8:-2.8),y=heightAt(x,z)+3;const body=new THREE.Mesh(new THREE.BoxGeometry(5,1.6,2.3),carPaint[(i+cx+cz+8)%carPaint.length]);body.position.set(x,y,z);cars.add(body);const cabin=new THREE.Mesh(new THREE.BoxGeometry(2.5,1.1,1.9),white);cabin.position.set(x,y+1.15,z);cars.add(cabin)}g.add(cars);
 // Rail line on a parallel corridor: rails, sleepers and overhead gantries.
 const rz=midZ+44,ry=heightAt(midX,rz)+.9;
 for(const dx of [-1.4,1.4]){const rail=new THREE.Mesh(new THREE.BoxGeometry(span,.22,.22),railMat);rail.position.set(midX,ry,rz+dx);g.add(rail)}
 const sleepers=new THREE.InstancedMesh(new THREE.BoxGeometry(2.4,.18,1.1),wood,Math.floor(span/8));for(let i=0;i<sleepers.count;i++){dummy.position.set(x0+i*8,ry-.14,rz);dummy.updateMatrix();sleepers.setMatrixAt(i,dummy.matrix)}sleepers.instanceMatrix.needsUpdate=true;g.add(sleepers);
 // A raised bridge deck when the generated river cuts through this chunk.
 const river=Math.abs(Math.sin(midX*.0009+midZ*.0013));if(river>.62){const bridge=new THREE.Mesh(new THREE.BoxGeometry(span,.9,18),new THREE.MeshStandardMaterial({color:0x707b83,metalness:.5,roughness:.55}));bridge.position.set(midX,heightAt(midX,midZ)+9,midZ-70);g.add(bridge);for(let x=x0+35;x<x0+span;x+=100){const pier=new THREE.Mesh(new THREE.BoxGeometry(4,16,4),railMat);pier.position.set(x,heightAt(x,midZ)-0,midZ-70);g.add(pier)}}
 return{group:g};
}