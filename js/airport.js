import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js';
const concrete=new THREE.MeshStandardMaterial({color:0x343b40,roughness:.94});
const paint=new THREE.MeshBasicMaterial({color:0xf2eee0});
const glass=new THREE.MeshStandardMaterial({color:0x5c8799,metalness:.25,roughness:.28});
const metal=new THREE.MeshStandardMaterial({color:0x66737b,metalness:.65,roughness:.42});
const lampMat=new THREE.MeshBasicMaterial({color:0x8deaff});
export function createAirportChunk(cx,cz,tileSize=48,chunkSize=16){
 if(cx!==0||cz!==0)return null;
 const g=new THREE.Group(),span=tileSize*chunkSize,cxw=span/2,czw=span/2;
 const runway=new THREE.Mesh(new THREE.BoxGeometry(54,.7,650),concrete);runway.position.set(cxw,2.4,czw);g.add(runway);
 const shoulder=new THREE.Mesh(new THREE.BoxGeometry(68,.25,670),new THREE.MeshStandardMaterial({color:0x68716d,roughness:1}));shoulder.position.set(cxw,2.05,czw);g.add(shoulder);g.remove(runway);g.add(shoulder);runway.position.y=2.55;g.add(runway);
 for(let z=-290;z<=290;z+=34){const mark=new THREE.Mesh(new THREE.BoxGeometry(1.2,.08,17),paint);mark.position.set(cxw,2.94,czw+z);g.add(mark)}
 for(const x of [-32,32])for(let z=-300;z<=300;z+=40){const p=new THREE.Mesh(new THREE.CylinderGeometry(.55,.7,2,8),lampMat);p.position.set(cxw+x,3.2,czw+z);g.add(p)}
 const taxi=new THREE.Mesh(new THREE.BoxGeometry(115,.3,18),concrete);taxi.position.set(cxw+78,2.25,czw+220);g.add(taxi);
 const terminal=new THREE.Group();const base=new THREE.Mesh(new THREE.BoxGeometry(100,15,48),glass);base.position.y=9.5;terminal.add(base);const roof=new THREE.Mesh(new THREE.BoxGeometry(108,2,54),metal);roof.position.y=18;terminal.add(roof);terminal.position.set(cxw+145,0,czw+210);g.add(terminal);
 for(let i=0;i<3;i++){const hangar=new THREE.Mesh(new THREE.BoxGeometry(38,15,32),new THREE.MeshStandardMaterial({color:0x87939a,roughness:.8}));hangar.position.set(cxw+110+i*44,9,czw+285);g.add(hangar)}
 return {group:g,runway:{x:cxw,z:czw,halfWidth:34,halfLength:325}};
}
export function isOnRunway(p){return Math.abs(p.x-384)<34&&Math.abs(p.z-384)<325}
