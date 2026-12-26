import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js';
import { createCityChunk } from './city-world.js';

const $=s=>document.querySelector(s), canvas=$('#gameCanvas');
const scene=new THREE.Scene();scene.background=new THREE.Color(0x83b9d1);scene.fog=new THREE.Fog(0x83b9d1,1500,5600);
const camera=new THREE.PerspectiveCamera(68,innerWidth/innerHeight,.1,7000);
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=false;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;renderer.outputColorSpace=THREE.SRGBColorSpace;
scene.add(new THREE.HemisphereLight(0xc9eaff,0x243b32,2));const sun=new THREE.DirectionalLight(0xfff0d2,2.1);sun.position.set(-500,900,300);sun.castShadow=false;scene.add(sun);
const material=(c,m=0,r=.75)=>new THREE.MeshStandardMaterial({color:c,metalness:m,roughness:r});
const mats={jet:material(0x9baeb9,.7,.3),dark:material(0x172b3b,.5,.4),glass:new THREE.MeshStandardMaterial({color:0x42b9d8,metalness:.5,roughness:.12,transparent:true,opacity:.8})};
const jet=new THREE.Group();scene.add(jet);jet.position.set(0,650,0);const engineFlames=[];
function buildJet(){const fus=new THREE.Mesh(new THREE.CylinderGeometry(.48,.72,9,12),mats.jet);fus.rotation.x=Math.PI/2;fus.castShadow=true;jet.add(fus);const nose=new THREE.Mesh(new THREE.ConeGeometry(.48,2.6,12),mats.jet);nose.rotation.x=-Math.PI/2;nose.position.z=-5.4;jet.add(nose);const wings=new THREE.Mesh(new THREE.BoxGeometry(12,.18,2.8),mats.jet);wings.position.z=-.4;jet.add(wings);const tail=new THREE.Mesh(new THREE.BoxGeometry(4,.16,1.4),mats.dark);tail.position.set(0,.15,3.2);jet.add(tail);const fin=new THREE.Mesh(new THREE.BoxGeometry(.18,2,1.5),mats.dark);fin.position.set(0,1,3.2);jet.add(fin);const canopy=new THREE.Mesh(new THREE.SphereGeometry(.65,16,10),mats.glass);canopy.scale.set(.8,.55,2);canopy.position.set(0,.58,-1.7);jet.add(canopy);for(const x of [-.35,.35]){const glow=new THREE.PointLight(0x42dfff,1.3,18);glow.position.set(x,-.1,4.6);jet.add(glow);const flame=new THREE.Mesh(new THREE.ConeGeometry(.28,3.8,10),new THREE.MeshBasicMaterial({color:0x45dfff,transparent:true,opacity:.35,depthWrite:false}));flame.rotation.x=Math.PI/2;flame.position.set(x,-.05,6.1);jet.add(flame);engineFlames.push(flame)}const gearMat=material(0x283744,.65,.45);for(const x of [-1.4,1.4]){const strut=new THREE.Mesh(new THREE.CylinderGeometry(.07,.1,1.6,8),gearMat);strut.position.set(x,-.85,.7);jet.add(strut);const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.2,12),material(0x101820,.1,.9));wheel.rotation.z=Math.PI/2;wheel.position.set(x,-1.65,.7);jet.add(wheel)}const noseStrut=new THREE.Mesh(new THREE.CylinderGeometry(.06,.09,1.1,8),gearMat);noseStrut.position.set(0,-.8,-3.3);jet.add(noseStrut);const noseWheel=new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,.16,10),gearMat);noseWheel.rotation.z=Math.PI/2;noseWheel.position.set(0,-1.35,-3.3);jet.add(noseWheel)}buildJet();
const aircraft=[['FALCON',0x9baeb9,430],['VIPER',0x6b8f79,390],['PHANTOM',0x77718d,470],['SPECTRE',0x252b36,450]];let aircraftIndex=0;
function selectAircraft(n){aircraftIndex=(n+4)%4;jet.traverse(o=>{if(o.isMesh&&o.material===mats.jet)o.material.color.setHex(aircraft[aircraftIndex][1])});toast('AIRCRAFT: '+aircraft[aircraftIndex][0])}
const keys=new Set();addEventListener('keydown',e=>{keys.add(e.code);if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.code==='Escape'){$('#menu').classList.remove('hidden');paused=true}if(e.code==='KeyE'&&!e.repeat)toggleWalk();if(e.code.startsWith('Digit')&&+e.code.slice(5)>=1&&+e.code.slice(5)<=4)selectAircraft(+e.code.slice(5)-1)});addEventListener('keyup',e=>keys.delete(e.code));
document.querySelectorAll('[data-key]').forEach(b=>{const k=b.dataset.key;const on=e=>{e.preventDefault();keys.add(k)};const off=e=>{e.preventDefault();keys.delete(k)};b.addEventListener('pointerdown',on);['pointerup','pointercancel','pointerleave'].forEach(ev=>b.addEventListener(ev,off))});
let frameCount=0;let toastTimer;function toast(t){let el=$('#toast');if(!el){el=document.createElement('div');el.id='toast';el.style.cssText='position:fixed;left:50%;top:20%;transform:translateX(-50%);padding:10px 18px;background:#08263be8;border:1px solid #6be4ff;border-radius:8px;color:white;z-index:10;pointer-events:none';document.body.append(el)}el.textContent=t;el.style.opacity=1;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.style.opacity=0,1400)}
// The repository's JSONL files contain terrain metadata, not ready-made 3D geometry.
const world=new Map();
let worldReady=false;
function sampleHeight(x,z){const broad=Math.sin(x*.00115+Math.sin(z*.0007)*1.8)*Math.cos(z*.00105)*95;const hills=Math.sin(x*.0031+z*.0017)*Math.cos(z*.0028-x*.0012)*34;const ridge=Math.pow(Math.max(0,Math.sin((x+z*.72)*.00048)+Math.cos((z-x*.38)*.00036)*.55),2)*250;const detail=Math.sin(x*.012+Math.cos(z*.009))*Math.cos(z*.014)*5;return Math.max(2,22+broad+hills+ridge+detail)}
function generatedTile(x,z){
  const n=Math.abs(Math.sin(x*127.1+z*311.7)*43758.5453)%1;
  const wave=Math.sin(x*.075)*Math.cos(z*.061);
  const ridge=Math.max(0,Math.sin((x+z)*.035))**2;
  const water=n<.075;
  const elevation=water?0:Math.round(sampleHeight((x+.5)*TILE,(z+.5)*TILE)/.035);
  const biomes=['plains','forest','mountains','desert','tundra'];
  const biome=water?'ocean':elevation>900?'mountains':n>.78?'forest':n<.24?'desert':n<.38?'tundra':'plains';
  const cityDensity=!water&&elevation<700&&n>.66?Math.min(.9,(n-.66)*2.6):0;
  return {x,z,seed:Math.floor(n*4294967295),biome,elevation,cityDensity,roughness:.2+n*.7,water,poi:null};
}
function ensureWorldArea(cx,cz){
  for(let z=cz*CHUNK-9;z<=cz*CHUNK+24;z++)for(let x=cx*CHUNK-9;x<=cx*CHUNK+24;x++){
    const key=x+','+z;if(!world.has(key))world.set(key,generatedTile(x,z));
  }
}
function loadWorld(){
  const status=$('#worldStatus');
  try{
    const cx=Math.floor(jet.position.x/(TILE*CHUNK)),cz=Math.floor(jet.position.z/(TILE*CHUNK));
    ensureWorldArea(cx,cz);
    worldReady=true;
    updateTerrain(true);
    status.textContent='WELT BEREIT · prozedurale Umgebung aktiv';
    const startButton=$('#start');
    if(startButton){startButton.disabled=false;startButton.textContent='FLUG STARTEN'}
  }catch(err){
    console.error('SKYBOUND world generation failed:',err);
    status.textContent='Weltfehler: '+err.message;
    status.style.color='#ff8b7d';
  }
}
const TILE=48,CHUNK=16,activeChunks=new Map(),activeCities=new Map(),activeAirports=new Map();
import { createAirportChunk, isOnRunway } from './airport.js';
const chunkQueue=[];const queuedChunks=new Set();let initialWorldBuilt=false;
const biomeColors={desert:0xb69b62,mountains:0x777f82,forest:0x376b45,plains:0x78965c,ocean:0x286b91,tundra:0xaab9b5};
function tileAt(x,z){const key=x+','+z;if(!world.has(key))world.set(key,generatedTile(x,z));return world.get(key)}
function makeChunk(cx,cz,withCity=true){
  const segments=(Math.abs(cx-Math.floor(jet.position.x/(TILE*CHUNK)))+Math.abs(cz-Math.floor(jet.position.z/(TILE*CHUNK)))>1)?10:18,positions=[],colors=[],indices=[];
  for(let z=0;z<=segments;z++)for(let x=0;x<=segments;x++){
    const wx=cx*CHUNK*TILE+x/segments*CHUNK*TILE,wz=cz*CHUNK*TILE+z/segments*CHUNK*TILE,h=sampleHeight(wx,wz);
    positions.push(x/segments*CHUNK*TILE,h,z/segments*CHUNK*TILE);
    const variation=(Math.sin(wx*.0017)+Math.cos(wz*.0013))*.035;
    const latitude=Math.abs(Math.sin(wz*.00019));const c=new THREE.Color(h>285?0xe5edf0:h>220?0xb7c2c1:h>150?0x777e78:latitude>.83?0x8c9a70:h>85?0x587d50:0x78935e);c.offsetHSL(0,0,variation);colors.push(c.r,c.g,c.b);
  }
  for(let z=0;z<segments;z++)for(let x=0;x<segments;x++){const a=z*(segments+1)+x,b=a+1,c=a+segments+1,d=c+1;indices.push(a,c,b,b,c,d)}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));mesh.position.set(cx*CHUNK*TILE,0,cz*CHUNK*TILE);scene.add(mesh);
  if(withCity){const city=createCityChunk(cx,cz,world,TILE,CHUNK);scene.add(city.group);activeCities.set(cx+','+cz,city)}
  const airport=createAirportChunk(cx,cz,TILE,CHUNK);if(airport){scene.add(airport.group);activeAirports.set(cx+','+cz,airport)}
  return mesh;
}
function updateTerrain(force=false){
  if(!worldReady)return;
  const tx=Math.floor(jet.position.x/(TILE*CHUNK)),tz=Math.floor(jet.position.z/(TILE*CHUNK));
  for(let z=tz-2;z<=tz+2;z++)for(let x=tx-2;x<=tx+2;x++){
    const id=x+','+z;
    if(!activeChunks.has(id)&&!queuedChunks.has(id)){chunkQueue.push({x,z,id});queuedChunks.add(id)}
  }
  for(const [id,m] of activeChunks){
    const [x,z]=id.split(',').map(Number);
    if(Math.abs(x-tx)>2||Math.abs(z-tz)>2){
      scene.remove(m);m.geometry.dispose();m.material.dispose();activeChunks.delete(id);
      const city=activeCities.get(id);
      if(city){scene.remove(city.group);city.group.traverse(o=>{if(o.isMesh){o.geometry.dispose();if(o.userData.ownedMaterial&&o.material)o.material.dispose()}});activeCities.delete(id)}
      const airport=activeAirports.get(id);if(airport){scene.remove(airport.group);airport.group.traverse(o=>{if(o.isMesh){o.geometry.dispose();if(o.material&&!o.userData.shared) o.material.dispose()}});activeAirports.delete(id)}
    }
  }
  // Build at most one terrain/city chunk per frame to avoid freezing the browser.
  if(frameCount%3===0)chunkQueue.sort((a,b)=>Math.hypot(a.x-tx,a.z-tz)-Math.hypot(b.x-tx,b.z-tz));
  const next=frameCount%3===0?chunkQueue.shift():null;
  if(next){
    queuedChunks.delete(next.id);
    if(Math.abs(next.x-tx)<=3&&Math.abs(next.z-tz)<=3&&!activeChunks.has(next.id)){
      activeChunks.set(next.id,makeChunk(next.x,next.z,Math.abs(next.x-tx)<=1&&Math.abs(next.z-tz)<=1));
    }
  }
  if(!initialWorldBuilt&&activeChunks.size>0){
    initialWorldBuilt=true;
    const startButton=$('#start');
    if(startButton){startButton.disabled=false;startButton.textContent='FLUG STARTEN'}
  }
  const status=$('#worldStatus');
  if(status){
    if(!initialWorldBuilt)status.textContent='Welt wird aufgebaut …';
    else if(chunkQueue.length)status.textContent='WELT AKTIV · '+activeChunks.size+' GELÄNDE-CHUNKS · '+world.size.toLocaleString('de-DE')+' TILES';
    else status.textContent='WELT BEREIT · '+world.size.toLocaleString('de-DE')+' TILES';
  }
}
loadWorld();
const enemies=[],enemyMat=material(0xe56c4e,.45,.3);function spawnEnemy(){const e=new THREE.Group();e.add(new THREE.Mesh(new THREE.OctahedronGeometry(9,1),enemyMat));const w=new THREE.Mesh(new THREE.BoxGeometry(38,1.5,8),mats.dark);e.add(w);e.position.set((Math.random()-.5)*600,180+Math.random()*350,jet.position.z-700-Math.random()*1300);e.userData={hp:3,phase:Math.random()*6,alive:true};scene.add(e);enemies.push(e)}for(let i=0;i<10;i++)spawnEnemy();
const shots=[],missiles=[];let speed=180,heading=0,pitch=0,roll=0,score=0,health=100,lastFire=0,lastMissile=0,paused=false,walking=false,walkHeading=0,crashed=false,crashTimer=0,shake=0,previousY=240;const crashParticles=[];const walker=new THREE.Group();const body=new THREE.Mesh(new THREE.CapsuleGeometry(1.2,3,4,8),material(0x263e58));body.position.y=2.5;walker.add(body);scene.add(walker);walker.visible=false;
function toggleWalk(){if(!walking){if(jet.position.distanceTo(walker.position)<1){}walker.position.copy(jet.position);walker.position.y=Math.max(jet.position.y-5,3);walker.quaternion.copy(jet.quaternion);walking=true;jet.visible=false;walker.visible=true;$('#mode').textContent='WALK';toast('ON FOOT · E ZUM EINSTEIGEN')}else{jet.position.copy(walker.position);jet.position.y+=5;jet.quaternion.copy(walker.quaternion);walking=false;jet.visible=true;walker.visible=false;$('#mode').textContent='JET';toast('JET READY')}}
function fire(){const now=performance.now();if(now-lastFire<170)return;lastFire=now;const dir=new THREE.Vector3(0,0,-1).applyQuaternion(jet.quaternion).normalize(),start=jet.position.clone().addScaledVector(dir,7),end=start.clone().addScaledVector(dir,520);const beam=new THREE.Line(new THREE.BufferGeometry().setFromPoints([start,end]),new THREE.LineBasicMaterial({color:0x63f3ff}));scene.add(beam);shots.push({beam,life:.14});for(const e of enemies){if(!e.userData.alive)continue;const v=e.position.clone().sub(start),along=v.dot(dir);if(along>0&&along<520&&v.clone().addScaledVector(dir,-along).length()<26){damageEnemy(e,100);break}}}
function damageEnemy(e,points){e.userData.hp-=points;if(e.userData.hp<=0&&e.userData.alive){e.userData.alive=false;e.visible=false;score+=points===250?250:100;$('#score').textContent=score;setTimeout(()=>{e.userData.hp=3;e.visible=true;e.userData.alive=true;e.position.set((Math.random()-.5)*800,150+Math.random()*400,jet.position.z-900-Math.random()*1400)},1800)}}
function fireMissile(){const now=performance.now();if(now-lastMissile<1800)return;const dir=new THREE.Vector3(0,0,-1).applyQuaternion(jet.quaternion);let target=null,best=1400;for(const e of enemies){if(!e.userData.alive)continue;const v=e.position.clone().sub(jet.position),d=v.length();if(v.normalize().dot(dir)>.78&&d<best){best=d;target=e}}if(!target){toast('NO TARGET IN FRONT');return}lastMissile=now;const m=new THREE.Mesh(new THREE.ConeGeometry(1.8,9,8),new THREE.MeshStandardMaterial({color:0xffb34d,emissive:0xff4b12,emissiveIntensity:1.5}));m.position.copy(jet.position).addScaledVector(dir,8);m.quaternion.copy(jet.quaternion);scene.add(m);missiles.push({mesh:m,target,life:8});toast('TARGET LOCKED')}
function updateMissiles(dt){for(let i=missiles.length-1;i>=0;i--){const m=missiles[i];m.life-=dt;if(m.life<=0||!m.target.userData.alive){scene.remove(m.mesh);missiles.splice(i,1);continue}const desired=m.target.position.clone().sub(m.mesh.position).normalize(),forward=new THREE.Vector3(0,1,0).applyQuaternion(m.mesh.quaternion).lerp(desired,Math.min(1,dt*3)).normalize();m.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),forward);m.mesh.position.addScaledVector(forward,dt*520);if(m.mesh.position.distanceTo(m.target.position)<20){damageEnemy(m.target,250);scene.remove(m.mesh);missiles.splice(i,1)}}}
const clock=new THREE.Clock();
let mouseSteering=false,mouseX=0,mouseY=0;const mouseSensitivity=.0028;
canvas.addEventListener('click',()=>{if(!paused&&!crashed&&document.pointerLockElement!==canvas)canvas.requestPointerLock?.()});
document.addEventListener('pointerlockchange',()=>{mouseSteering=document.pointerLockElement===canvas;toast(mouseSteering?'MOUSE FLIGHT CONTROL · ESC ZUM FREIGEBEN':'MAUS FREIGEGEBEN')});
document.addEventListener('mousemove',e=>{if(!mouseSteering)return;mouseX=THREE.MathUtils.clamp(mouseX+e.movementX*mouseSensitivity,-1,1);mouseY=THREE.MathUtils.clamp(mouseY+e.movementY*mouseSensitivity,-1,1)});
addEventListener('keydown',e=>{if(e.code==='Escape'&&document.pointerLockElement===canvas)document.exitPointerLock?.()});
// Crash system: terrain impact, structural damage, debris, smoke and recovery.
const crashOverlay=document.createElement('section');crashOverlay.id='crashOverlay';crashOverlay.className='panel hidden';crashOverlay.innerHTML='<div class="eyebrow">FLIGHT RECORDER // INCIDENT</div><h1>JET LOST</h1><p id="crashMessage">Aufprall erkannt.</p><p id="crashStats"></p><button id="crashRestart" class="primary">NEU STARTEN</button>';document.body.append(crashOverlay);
$('#crashRestart').addEventListener('click',resetFlight);
const healthBox=document.createElement('div');healthBox.className='hudbox';healthBox.style.cssText='position:absolute;right:16px;top:150px;text-align:right';healthBox.innerHTML='AIRFRAME <b id="healthValue">100</b>%<div style="width:112px;height:5px;background:#33495a;margin-top:6px"><div id="healthBar" style="height:100%;width:100%;background:#63e6a4"></div></div>';$('#hud').append(healthBox);
const groundProbe=new THREE.Vector3();
function groundHeightAt(x,z){return sampleHeight(x,z)}
function checkBuildingCollision(){const p=jet.position;for(const city of activeCities.values())for(const b of city.colliders){if(Math.abs(p.x-b.center.x)>b.radius+8||Math.abs(p.z-b.center.z)>b.radius+8||p.y<b.min.y-7||p.y>b.max.y+7)continue;const qx=THREE.MathUtils.clamp(p.x,b.min.x,b.max.x),qy=THREE.MathUtils.clamp(p.y,b.min.y,b.max.y),qz=THREE.MathUtils.clamp(p.z,b.min.z,b.max.z);if((p.x-qx)**2+(p.y-qy)**2+(p.z-qz)**2<36)return b}return null}
function updateDamageUI(){const v=$('#healthValue'),bar=$('#healthBar');if(v)v.textContent=Math.max(0,Math.round(health));if(bar){bar.style.width=Math.max(0,health)+'%';bar.style.background=health<30?'#ff604f':health<60?'#ffc45c':'#63e6a4'}}
function spawnCrashBurst(position,intensity=1){const count=Math.round(24+intensity*34);for(let i=0;i<count;i++){const mesh=new THREE.Mesh(new THREE.TetrahedronGeometry(.8+Math.random()*2.2),new THREE.MeshStandardMaterial({color:[0xffa33b,0xff5d2e,0x697987,0x273b4d][i%4],emissive:i%4<2?0x9b2b08:0x000000,emissiveIntensity:.7}));mesh.position.copy(position).add(new THREE.Vector3((Math.random()-.5)*5,(Math.random()-.5)*4,(Math.random()-.5)*5));mesh.userData.velocity=new THREE.Vector3((Math.random()-.5)*32,8+Math.random()*34,(Math.random()-.5)*32);mesh.userData.spin=new THREE.Vector3(Math.random()*8,Math.random()*8,Math.random()*8);scene.add(mesh);crashParticles.push({mesh,life:2.5+Math.random()*2,kind:'debris'})}
for(let i=0;i<8;i++){const smoke=new THREE.Mesh(new THREE.SphereGeometry(2+Math.random()*2,8,8),new THREE.MeshBasicMaterial({color:0x454b50,transparent:true,opacity:.42,depthWrite:false}));smoke.position.copy(position).add(new THREE.Vector3((Math.random()-.5)*5,Math.random()*5,(Math.random()-.5)*5));scene.add(smoke);crashParticles.push({mesh:smoke,life:5+Math.random()*3,kind:'smoke'})}}
function updateCrashEffects(dt){for(let i=crashParticles.length-1;i>=0;i--){const p=crashParticles[i];p.life-=dt;if(p.life<=0){scene.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose();crashParticles.splice(i,1);continue}if(p.kind==='debris'){p.mesh.position.addScaledVector(p.mesh.userData.velocity,dt);p.mesh.userData.velocity.y-=26*dt;p.mesh.rotation.x+=p.mesh.userData.spin.x*dt;p.mesh.rotation.y+=p.mesh.userData.spin.y*dt}else{p.mesh.position.y+=dt*4;p.mesh.scale.multiplyScalar(1+dt*.35);p.mesh.material.opacity=Math.min(.48,p.life*.08)}}if(shake>0)shake=Math.max(0,shake-dt*2.8)}
function triggerCrash(reason){if(crashed)return;crashed=true;paused=false;health=0;updateDamageUI();spawnCrashBurst(jet.position,1.8);shake=2.2;jet.visible=true;$('#menu').classList.add('hidden');$('#pause').classList.add('hidden');$('#crashMessage').textContent=reason;$('#crashStats').textContent='Erreichte Punktzahl: '+score+' · Fluggeschwindigkeit: '+Math.round(speed*3.6)+' km/h';crashOverlay.classList.remove('hidden');toast('CRITICAL IMPACT')}
function resetFlight(){crashed=false;health=100;speed=180;heading=pitch=roll=0;jet.position.set(0,650,0);jet.rotation.set(0,0,0);previousY=650;jet.visible=true;walker.visible=false;walking=false;$('#mode').textContent='JET';$('#score').textContent='0';score=0;crashOverlay.classList.add('hidden');$('#menu').classList.add('hidden');$('#pause').classList.add('hidden');paused=false;updateDamageUI()}
function applyImpactDamage(amount,reason){if(crashed)return;health=Math.max(0,health-amount);updateDamageUI();shake=Math.min(2.4,shake+amount*.025);spawnCrashBurst(jet.position.clone(),Math.min(1.5,amount/65));toast('AIRFRAME DAMAGE -'+Math.round(amount)+'%');if(health<=0)triggerCrash(reason)}

function update(dt){frameCount++;updateCrashEffects(dt);if(crashed)return;if(paused)return;if(walking){const move=(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0),turn=(keys.has('KeyA')?1:0)-(keys.has('KeyD')?1:0);walkHeading+=turn*dt*1.8;walker.rotation.y=walkHeading;walker.position.x-=Math.sin(walkHeading)*move*dt*28;walker.position.z-=Math.cos(walkHeading)*move*dt*28;walker.position.y=Math.max(2,walker.position.y);camera.position.lerp(walker.position.clone().add(new THREE.Vector3(0,8,17).applyQuaternion(walker.quaternion)),1-Math.exp(-4*dt));camera.lookAt(walker.position.clone().add(new THREE.Vector3(0,2,-12).applyQuaternion(walker.quaternion)));$('#speed').textContent=Math.round(move*28*3.6);$('#alt').textContent=Math.round(walker.position.y*3);return}
const boost=keys.has('ShiftLeft')||keys.has('ShiftRight');for(const flame of engineFlames){flame.visible=boost;flame.scale.setScalar(boost?1+Math.random()*.32:.01)}const target=keys.has('ControlLeft')?75:keys.has('AltLeft')?320:keys.has('KeyC')?Math.max(75,speed-1):keys.has('KeyX')?Math.min(aircraft[aircraftIndex][2],speed+1):boost?aircraft[aircraftIndex][2]:220;speed=THREE.MathUtils.damp(speed,target,1.2,dt);const mousePi=mouseSteering?THREE.MathUtils.clamp(mouseY*.75,-.55,.55):0,mouseRi=mouseSteering?THREE.MathUtils.clamp(mouseX*.95,-.85,.85):0;const pi=mouseSteering?mousePi:(keys.has('ArrowDown')||keys.has('KeyS')?1:0)-(keys.has('ArrowUp')||keys.has('KeyW')?1:0),ri=mouseSteering?mouseRi:(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)-(keys.has('KeyD')||keys.has('ArrowRight')?1:0),yi=(keys.has('KeyQ')?1:0)-(keys.has('KeyE')?1:0);pitch=THREE.MathUtils.damp(pitch,pi*.48,2.2,dt);roll=THREE.MathUtils.damp(roll,ri*.85,2.8,dt);heading+=yi*dt*.65+Math.sin(roll)*dt*.42;jet.rotation.order='YXZ';jet.rotation.set(pitch,heading,roll);const forward=new THREE.Vector3(0,0,-1).applyQuaternion(jet.quaternion);jet.position.addScaledVector(forward,speed*dt);const lift=(speed/220)*Math.max(0,Math.cos(pitch))*.7;jet.position.y=Math.max(-20,jet.position.y+(pi*speed*.55+lift-0.7)*dt);const ground=groundHeightAt(jet.position.x,jet.position.z);if(jet.position.y<=ground+5){const descent=Math.max(0,(previousY-jet.position.y)/Math.max(dt,.001));if(isOnRunway(jet.position)&&speed<112&&descent<12){jet.position.y=ground+5;speed=0;paused=true;toast('LANDUNG ERFOLGREICH · RUNWAY');$('#pause').classList.remove('hidden')}else triggerCrash(speed>125||descent>18?'Bodenkollision · zu hohe Geschwindigkeit oder Sinkrate.':'Bodenkontakt · nutze eine Landebahn und reduziere die Geschwindigkeit.');}previousY=jet.position.y;if(checkBuildingCollision())triggerCrash('Gebäudekollision · Flugzeugstruktur zerstört.');if(crashed)return;if(keys.has('Space'))fire();if(keys.has('KeyF'))fireMissile();updateMissiles(dt);for(const e of enemies){if(!e.userData.alive)continue;e.userData.phase+=dt;e.position.x+=Math.sin(e.userData.phase)*dt*22;e.position.z+=dt*(speed*.12);if(e.position.z>jet.position.z+100)e.position.z=jet.position.z-1400}for(let i=shots.length-1;i>=0;i--){shots[i].life-=dt;if(shots[i].life<=0){scene.remove(shots[i].beam);shots[i].beam.geometry.dispose();shots[i].beam.material.dispose();shots.splice(i,1)}}updateTerrain();const desired=jet.position.clone().add(new THREE.Vector3(0,14,42).applyQuaternion(jet.quaternion));camera.position.lerp(desired,1-Math.exp(-3*dt));if(shake>0){camera.position.x+=(Math.random()-.5)*shake;camera.position.y+=(Math.random()-.5)*shake}camera.lookAt(jet.position.clone().add(forward.multiplyScalar(35)));$('#speed').textContent=Math.round(speed*3.6);$('#alt').textContent=Math.round(jet.position.y*3);$('#heading').textContent=(Math.round(THREE.MathUtils.radToDeg(heading)+360)%360).toString().padStart(3,'0')}
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);update(dt);renderer.render(scene,camera)}animate();
$('#start').onclick=()=>{$('#menu').classList.add('hidden');paused=false};$('#resume').onclick=()=>{paused=false;$('#pause').classList.add('hidden')};$('#pauseBtn').onclick=()=>{paused=!paused;$('#pause').classList.toggle('hidden',!paused)};$('#reset').onclick=resetFlight;
selectAircraft(0);updateDamageUI();addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight)});

window.SKYBOUND_READY=true;
