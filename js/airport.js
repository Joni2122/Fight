import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js';
const concrete=new THREE.MeshStandardMaterial({color:0x343b40,roughness:.94}),paint=new THREE.MeshBasicMaterial({color:0xf2eee0}),glass=new THREE.MeshStandardMaterial({color:0x5c8799,metalness:.25,roughness:.28}),metal=new THREE.MeshStandardMaterial({color:0x66737b,metalness:.65,roughness:.42}),lampMat=new THREE.MeshBasicMaterial({color:0x8deaff});
export function createAirportChunk(cx,cz,tileSize=48,chunkSize=16,heightAt=()=>0){
 if(cx!==0||cz!==0)return null;
 const g=new THREE.Group(),span=tileSize*chunkSize,x=span/2,z=span/2,ground=heightAt(x,z);
 const shoulder=new THREE.Mesh(new THREE.BoxGeometry(68,.25,670),new THREE.MeshStandardMaterial({color:0x68716d,roughness:1}));shoulder.position.set(x,ground+.3,z);g.add(shoulder);
 const runway=new THREE.Mesh(new THREE.BoxGeometry(54,.7,650),concrete);runway.position.set(x,ground+.55,z);g.add(runway);
 for(let dz=-290;dz<=290;dz+=34){const mark=new THREE.Mesh(new THREE.BoxGeometry(1.2,.08,17),paint);mark.position.set(x,ground+.94,z+dz);g.add(mark)}
 for(const side of [-1,1])for(let dz=-300;dz<=300;dz+=40){const p=new THREE.Mesh(new THREE.CylinderGeometry(.55,.7,2,8),lampMat);p.position.set(x+side*32,ground+1.5,z+dz);g.add(p)}
 const taxi=new THREE.Mesh(new THREE.BoxGeometry(115,.3,18),concrete);taxi.position.set(x+78,ground+.35,z+220);g.add(taxi);
 const terminal=new THREE.Group(),base=new THREE.Mesh(new THREE.BoxGeometry(100,15,48),glass),roof=new THREE.Mesh(new THREE.BoxGeometry(108,2,54),metal);base.position.y=9.5;roof.position.y=18;terminal.add(base,roof);terminal.position.set(x+145,ground, z+210);g.add(terminal);
 for(let i=0;i<3;i++){const hangar=new THREE.Mesh(new THREE.BoxGeometry(38,15,32),new THREE.MeshStandardMaterial({color:0x87939a,roughness:.8}));hangar.position.set(x+110+i*44,ground+9,z+285);g.add(hangar)}
 return{group:g,runway:{x,z,ground,halfWidth:34,halfLength:325}};
}
export function isOnRunway(p){return Math.abs(p.x-384)<34&&Math.abs(p.z-384)<325}