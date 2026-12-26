import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js';
import {createCityChunk} from './city-world.js';
import {createAirportChunk,isOnRunway} from './airport.js';
import {createWorldDetails} from './world-details.js';

const $=s=>document.querySelector(s),canvas=$('#gameCanvas');
const scene=new THREE.Scene();scene.background=new THREE.Color(0x9bc7df);scene.fog=new THREE.Fog(0x9bc7df,2200,7800);
const camera=new THREE.PerspectiveCamera(68,innerWidth/innerHeight,.1,10000);
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.15));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=false;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;renderer.outputColorSpace=THREE.SRGBColorSpace;
scene.add(new THREE.HemisphereLight(0xd8efff,0x3b4b42,2.1));const sun=new THREE.DirectionalLight(0xffefcf,2.2);sun.position.set(-500,1200,400);scene.add(sun);
const mat=(c,m=0,r=.65)=>new THREE.MeshStandardMaterial({color:c,metalness:m,roughness:r});
const waterMaterial=new THREE.MeshStandardMaterial({color:0x397e9c,metalness:.2,roughness:.22,transparent:true,opacity:.78});waterMaterial.userData.shared=true;const waterGeometry=new THREE.PlaneGeometry(TILE*CHUNK,TILE*CHUNK);waterGeometry.userData.shared=true;
const jetMaterials={body:mat(0x9baeb9,.7,.28),dark:mat(0x1c2d3a,.45,.4),glass:new THREE.MeshStandardMaterial({color:0x53b9d8,metalness:.5,roughness:.12,transparent:true,opacity:.8}),glow:new THREE.MeshBasicMaterial({color:0x57dfff,transparent:true,opacity:.5})};
function buildJetModel(color=0x9baeb9,scale=1){
 const g=new THREE.Group(),body=jetMaterials.body.clone();body.color.setHex(color);g.userData.bodyMaterial=body;
 const add=(geo,material,pos,rot=[0,0,0],s=[1,1,1])=>{const m=new THREE.Mesh(geo,material);m.position.set(...pos);m.rotation.set(...rot);m.scale.set(...s);g.add(m);return m};
 // Fuselage, nose, swept wings, twin tails, engine nacelles and canopy.
 add(new THREE.CylinderGeometry(.52,.76,10.5,14),body,[0,0,0],[Math.PI/2,0,0]);
 add(new THREE.ConeGeometry(.52,3.2,14),body,[0,0,-6.5],[-Math.PI/2,0,0]);
 const wingShape=new THREE.Shape();wingShape.moveTo(-1.1,-1.7);wingShape.lineTo(1.1,-1.7);wingShape.lineTo(6.8,2.4);wingShape.lineTo(6.1,3.5);wingShape.lineTo(-6.1,3.5);wingShape.lineTo(-6.8,2.4);wingShape.closePath();
 const wing=new THREE.Mesh(new THREE.ExtrudeGeometry(wingShape,{depth:.16,bevelEnabled:false}),body);wing.rotation.x=-Math.PI/2;wing.position.y=-.12;g.add(wing);
 add(new THREE.BoxGeometry(4.4,.18,1.8),jetMaterials.dark,[0,.15,3.8]);
 for(const x of [-1.5,1.5]){add(new THREE.BoxGeometry(.16,2.1,1.8),jetMaterials.dark,[x,1.1,3.7],[0,0,x<0?-.08:.08]);add(new THREE.CylinderGeometry(.42,.55,4.6,12),jetMaterials.dark,[x,-.15,2.7],[Math.PI/2,0,0]);add(new THREE.CylinderGeometry(.26,.26,.15,12),jetMaterials.glow,[x,-.15,5.05],[Math.PI/2,0,0])}
 add(new THREE.SphereGeometry(.7,16,10),jetMaterials.glass,[0,.58,-1.6],[0,0,0],[.85,.56,2.05]);
 add(new THREE.BoxGeometry(2.8,.12,1.2),body,[0,-.08,-3.3]);
 for(const x of [-1.5,1.5]){add(new THREE.CylinderGeometry(.07,.1,1.5,8),jetMaterials.dark,[x,-.9,.8]);add(new THREE.CylinderGeometry(.36,.36,.18,12),jetMaterials.dark,[x,-1.65,.8],[0,0,Math.PI/2])}
 g.scale.setScalar(scale);return g;
}
const jet=buildJetModel();scene.add(jet);
const aircraft=[['FALCON',0x9baeb9,430],['VIPER',0x6b8f79,390],['PHANTOM',0x77718d,470],['SPECTRE',0x252b36,450]];let aircraftIndex=0;
function selectAircraft(n){aircraftIndex=(n+4)%4;jet.userData.bodyMaterial.color.setHex(aircraft[aircraftIndex][1]);toast('AIRCRAFT: '+aircraft[aircraftIndex][0])}
const TILE=48,CHUNK=16,activeChunks=new Map(),activeCities=new Map(),activeAirports=new Map(),activeDetails=new Map(),world=new Map();
const keys=new Set();document.querySelectorAll('[data-key]').forEach(button=>{const code=button.dataset.key;button.addEventListener('pointerdown',e=>{e.preventDefault();keys.add(code)});for(const type of ['pointerup','pointercancel','pointerleave'])button.addEventListener(type,e=>{e.preventDefault();keys.delete(code)})});addEventListener('keydown',e=>{keys.add(e.code);if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.code==='Escape'&&document.pointerLockElement===canvas){document.exitPointerLock();return}if(e.code==='Escape'){$('#menu').classList.remove('hidden');paused=true}if(e.code.startsWith('Digit')&&+e.code.slice(5)>=1&&+e.code.slice(5)<=4)selectAircraft(+e.code.slice(5)-1)});addEventListener('keyup',e=>keys.delete(e.code));
let toastTimer;function toast(t){let el=$('#toast');if(!el){el=document.createElement('div');el.id='toast';el.style.cssText='position:fixed;left:50%;top:18%;transform:translateX(-50%);padding:10px 18px;background:#08263be8;border:1px solid #6be4ff;border-radius:8px;color:white;z-index:10;pointer-events:none';document.body.append(el)}el.textContent=t;el.style.opacity=1;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.style.opacity=0,1500)}
const status=$('#worldStatus');let worldReady=false,frame=0;
function rawHeight(x,z){
 const broad=Math.sin(x*.0011+Math.sin(z*.0007)*1.8)*Math.cos(z*.001)*115;
 const hills=Math.sin(x*.0024+z*.0014)*Math.cos(z*.0027-x*.001)*52;
 const ridge=Math.pow(Math.max(0,Math.sin((x+z*.72)*.00043)+Math.cos((z-x*.38)*.00031)*.55),2)*480;
 const detail=Math.sin(x*.009+Math.cos(z*.007))*Math.cos(z*.011)*7;
 return Math.max(3,25+broad+hills+ridge+detail);
}
const runwayBase=rawHeight(384,384);
function sampleHeight(x,z){if(Math.abs(x-384)<48&&Math.abs(z-384)<340)return runwayBase;return rawHeight(x,z)}
function tileAt(x,z){const k=x+','+z;if(!world.has(k)){const n=Math.abs(Math.sin(x*127.1+z*311.7)*43758.5453)%1,h=sampleHeight((x+.5)*TILE,(z+.5)*TILE);world.set(k,{x,z,elevation:h/.035,water:n<.055,biome:h>330?'snow':h>235?'alpine':n<.055?'ocean':n>.78?'forest':n<.28?'desert':'plains',cityDensity:h<210&&n>.72?Math.min(.9,(n-.72)*4):0,roughness:.2+n*.7})}return world.get(k)}
function colorForHeight(h,x,z){if(h>350)return new THREE.Color(0xe9f0f3);if(h>270)return new THREE.Color(0xb9c8ce);if(h>190)return new THREE.Color(0x747f7c);if(Math.abs(Math.sin(x*.00055+z*.00035))<.035)return new THREE.Color(0x3c7890);if(h<70)return new THREE.Color(0x9b9567);return new THREE.Color(0x688454)}
function makeChunk(cx,cz){
 const far=Math.abs(cx-Math.floor(jet.position.x/(TILE*CHUNK)))+Math.abs(cz-Math.floor(jet.position.z/(TILE*CHUNK)))>1,segments=far?10:18,positions=[],colors=[],indices=[];
 for(let z=0;z<=segments;z++)for(let x=0;x<=segments;x++){const wx=cx*CHUNK*TILE+x/segments*CHUNK*TILE,wz=cz*CHUNK*TILE+z/segments*CHUNK*TILE,h=sampleHeight(wx,wz);positions.push(x/segments*CHUNK*TILE,h,z/segments*CHUNK*TILE);const c=colorForHeight(h,wx,wz);colors.push(c.r,c.g,c.b)}
 for(let z=0;z<segments;z++)for(let x=0;x<segments;x++){const a=z*(segments+1)+x,b=a+1,c=a+segments+1,d=c+1;indices.push(a,c,b,b,c,d)}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();
 const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));mesh.position.set(cx*CHUNK*TILE,0,cz*CHUNK*TILE);const water=new THREE.Mesh(waterGeometry,waterMaterial);water.rotation.x=-Math.PI/2;water.position.set(CHUNK*TILE/2,4,CHUNK*TILE/2);mesh.add(water);scene.add(mesh);
 const id=cx+','+cz,city=createCityChunk(cx,cz,world,TILE,CHUNK);scene.add(city.group);activeCities.set(id,city);
 const details=createWorldDetails(cx,cz,TILE,CHUNK,sampleHeight);scene.add(details.group);activeDetails.set(id,details);
 const airport=createAirportChunk(cx,cz,TILE,CHUNK,sampleHeight);if(airport){scene.add(airport.group);activeAirports.set(id,airport)}
 return mesh;
}
function disposeGroup(group){scene.remove(group);group.traverse(o=>{if(o.isMesh){o.geometry?.dispose();if(o.material&&!o.material.userData.shared)o.material.dispose()}})}
const queue=[],queued=new Set();
function updateTerrain(){
 const tx=Math.floor(jet.position.x/(TILE*CHUNK)),tz=Math.floor(jet.position.z/(TILE*CHUNK));
 for(let z=tz-1;z<=tz+1;z++)for(let x=tx-1;x<=tx+1;x++){const id=x+','+z;if(!activeChunks.has(id)&&!queued.has(id)){queue.push({x,z,id});queued.add(id)}}
 for(const [id,m]of activeChunks){const [x,z]=id.split(',').map(Number);if(Math.abs(x-tx)>1||Math.abs(z-tz)>1){scene.remove(m);m.geometry.dispose();m.material.dispose();activeChunks.delete(id);for(const map of [activeCities,activeDetails,activeAirports]){const item=map.get(id);if(item){disposeGroup(item.group);map.delete(id)}}}}
 if(queue.length){queue.sort((a,b)=>Math.hypot(a.x-tx,a.z-tz)-Math.hypot(b.x-tx,b.z-tz));const q=queue.shift();queued.delete(q.id);if(Math.abs(q.x-tx)<=1&&Math.abs(q.z-tz)<=1&&!activeChunks.has(q.id))activeChunks.set(q.id,makeChunk(q.x,q.z))}
 if(activeChunks.size>0&&!worldReady){worldReady=true;status.textContent='WELT BEREIT · 3D-UMGEBUNG AKTIV';$('#start').disabled=false}
 if(status&&worldReady)status.textContent='WELT AKTIV · '+activeChunks.size+' GELÄNDE-CHUNKS';
}
function preloadWorld(){const cx=Math.floor(jet.position.x/(TILE*CHUNK)),cz=Math.floor(jet.position.z/(TILE*CHUNK));for(let z=cz-1;z<=cz+1;z++)for(let x=cx-1;x<=cx+1;x++){for(let tz=z*CHUNK-2;tz<=(z+1)*CHUNK+2;tz++)for(let tx=x*CHUNK-2;tx<=(x+1)*CHUNK+2;tx++)tileAt(tx,tz)}updateTerrain()}
const airportY=sampleHeight(384,384);jet.position.set(384,airportY+10,620);let speed=85,heading=0,pitch=0,roll=0,score=0,paused=true,crashed=false,health=100,shake=0,mouseSteer=false,mousePitch=0,mouseRoll=0,lastY=jet.position.y;
const traffic=[];
function addTraffic(){
 const colors=[0x526d83,0x8b8d95,0x627c6d,0x88796b];
 for(let i=0;i<5;i++){const plane=buildJetModel(colors[i%colors.length],.72);plane.position.set(384+(i-2)*180,airportY+240+i*70,-500-i*320);plane.userData={phase:i*1.7,baseY:plane.position.y,offset:i*140};scene.add(plane);traffic.push(plane)}
}
addTraffic();
const clouds=[];const cloudMat=new THREE.MeshStandardMaterial({color:0xf2f6f7,roughness:1,transparent:true,opacity:.7});for(let i=0;i<28;i++){const c=new THREE.Group();for(let j=0;j<4;j++){const puff=new THREE.Mesh(new THREE.SphereGeometry(28+Math.random()*24,8,6),cloudMat);puff.position.set((j-1.5)*35,Math.random()*12,Math.random()*16);puff.scale.set(1,.38,.65);c.add(puff)}c.position.set((Math.random()-.5)*4200,650+Math.random()*700,(Math.random()-.5)*4200);scene.add(c);clouds.push(c)}
function lockMouse(){if(!paused&&!crashed)canvas.requestPointerLock?.()}
canvas.addEventListener('click',lockMouse);
document.addEventListener('pointerlockchange',()=>{mouseSteer=document.pointerLockElement===canvas;toast(mouseSteer?'MAUSSTEUERUNG AKTIV · ESC ZUM FREIGEBEN':'MAUS FREI')});
document.addEventListener('mousemove',e=>{if(!mouseSteer)return;mouseRoll=THREE.MathUtils.clamp(mouseRoll+e.movementX*.0022,-.8,.8);mousePitch=THREE.MathUtils.clamp(mousePitch+e.movementY*.0018,-.55,.55)});
function damageUI(){const v=$('#healthValue'),b=$('#healthBar');if(v)v.textContent=Math.round(health);if(b){b.style.width=health+'%';b.style.background=health<30?'#ff604f':health<60?'#ffc45c':'#63e6a4'}}
function crash(reason){if(crashed)return;crashed=true;paused=true;$('#crashMessage').textContent=reason;$('#crashStats').textContent='Punktzahl '+score+' · Geschwindigkeit '+Math.round(speed*3.6)+' km/h';$('#crashOverlay').classList.remove('hidden');document.exitPointerLock?.();toast('FLUG BEENDET')}
function reset(){crashed=false;paused=false;health=100;speed=85;heading=pitch=roll=0;jet.position.set(384,sampleHeight(384,620)+10,620);jet.rotation.set(0,0,0);lastY=jet.position.y;$('#crashOverlay').classList.add('hidden');$('#menu').classList.add('hidden');damageUI()}
function update(dt){
 frame++;if(paused||crashed)return;
 // Mouse displacement is spring-centred so a long session never gets stuck at full deflection.
 mouseRoll=THREE.MathUtils.damp(mouseRoll,0,.7,dt);mousePitch=THREE.MathUtils.damp(mousePitch,0,.7,dt);
 const accel=(keys.has('KeyR')||keys.has('Equal')||keys.has('NumpadAdd')?1:0)-(keys.has('KeyF')||keys.has('Minus')||keys.has('NumpadSubtract')?1:0);speed=THREE.MathUtils.clamp(speed+accel*48*dt-(accel===0&&!keys.has('ShiftLeft')&&!keys.has('ShiftRight')?1.5*dt:0),0,aircraft[aircraftIndex][2]);if(keys.has('ShiftLeft')||keys.has('ShiftRight'))speed=Math.min(aircraft[aircraftIndex][2],speed+55*dt);
 const pi=mouseSteer?mousePitch:(keys.has('ArrowDown')||keys.has('KeyS')?1:0)-(keys.has('ArrowUp')||keys.has('KeyW')?1:0),ri=mouseSteer?mouseRoll:(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)-(keys.has('KeyD')||keys.has('ArrowRight')?1:0),yi=(keys.has('KeyQ')?1:0)-(keys.has('KeyE')?1:0);
 pitch=THREE.MathUtils.damp(pitch,pi*.55,2.4,dt);roll=THREE.MathUtils.damp(roll,ri*.82,3,dt);heading+=yi*dt*.55+Math.sin(roll)*dt*.48;jet.rotation.order='YXZ';jet.rotation.set(pitch,heading,roll);
 const forward=new THREE.Vector3(0,0,-1).applyQuaternion(jet.quaternion);jet.position.addScaledVector(forward,speed*dt);const lift=(speed/230)*Math.max(0,Math.cos(pitch))*.75;jet.position.y+=(pi*speed*.5+lift-.52)*dt;
 const ground=sampleHeight(jet.position.x,jet.position.z);if(jet.position.y<=ground+5){if(isOnRunway(jet.position)){jet.position.y=ground+5;if(speed<112)speed=Math.max(0,speed-25*dt)}else crash('Bodenkontakt · Geschwindigkeit und Flughöhe prüfen.')}
 lastY=jet.position.y;
 for(const city of activeCities.values())for(const b of city.colliders){if(jet.position.x>b.min.x-5&&jet.position.x<b.max.x+5&&jet.position.z>b.min.z-5&&jet.position.z<b.max.z+5&&jet.position.y>b.min.y-4&&jet.position.y<b.max.y+5)crash('Gebäudekollision')}
 if(crashed)return;
 for(let i=0;i<traffic.length;i++){const p=traffic[i],t=performance.now()*.00012;p.position.x=384+Math.sin(t+i*1.7)*520;p.position.y=p.userData.baseY+Math.sin(t*1.8+i)*45;p.position.z+=dt*(75+i*7);if(p.position.z>jet.position.z+900)p.position.z=jet.position.z-2600;p.rotation.y=Math.sin(t+i)*.18;p.rotation.z=Math.cos(t+i)*.12}
 for(const c of clouds){if(c.position.z>jet.position.z+2200)c.position.z=jet.position.z-4800}
 updateTerrain();
 const desired=jet.position.clone().add(new THREE.Vector3(0,15,48).applyQuaternion(jet.quaternion));camera.position.lerp(desired,1-Math.exp(-3.2*dt));if(shake>0)shake=Math.max(0,shake-dt*2);camera.lookAt(jet.position.clone().add(forward.multiplyScalar(40)));
 $('#speed').textContent=Math.round(speed*3.6);$('#alt').textContent=Math.round(jet.position.y*3);$('#heading').textContent=(Math.round(THREE.MathUtils.radToDeg(heading)+360)%360).toString().padStart(3,'0');
}
const crashOverlay=document.createElement('section');crashOverlay.id='crashOverlay';crashOverlay.className='panel hidden';crashOverlay.innerHTML='<div class="eyebrow">FLIGHT RECORDER</div><h1>FLIGHT ENDED</h1><p id="crashMessage"></p><p id="crashStats"></p><button id="crashRestart" class="primary">NEU STARTEN</button>';document.body.append(crashOverlay);$('#crashRestart').onclick=reset;
const healthBox=document.createElement('div');healthBox.className='hudbox';healthBox.style.cssText='position:absolute;right:16px;top:150px;text-align:right';healthBox.innerHTML='AIRFRAME <b id="healthValue">100</b>%<div style="width:112px;height:5px;background:#33495a;margin-top:6px"><div id="healthBar" style="height:100%;width:100%;background:#63e6a4"></div></div>';$('#hud').append(healthBox);
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);update(dt);renderer.render(scene,camera)}
const clock=new THREE.Clock();preloadWorld();animate();selectAircraft(0);damageUI();
$('#start').onclick=()=>{paused=false;$('#menu').classList.add('hidden');canvas.requestPointerLock?.()};$('#reset').onclick=reset;$('#resume').onclick=()=>{paused=false;$('#pause').classList.add('hidden')};$('#pauseBtn').onclick=()=>{paused=!paused;$('#pause').classList.toggle('hidden',!paused);if(paused)document.exitPointerLock?.()};
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,1.15));renderer.setSize(innerWidth,innerHeight)});
window.SKYBOUND_READY=true;
