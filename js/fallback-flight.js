// Standalone fallback flight mode. Runs only if the Three.js module did not start.
(() => {
  const canvas=document.getElementById('gameCanvas');
  const status=document.getElementById('worldStatus');
  const menu=document.getElementById('menu');
  const start=document.getElementById('start');
  const hud=document.getElementById('hud');
  const keys=new Set();
  let active=false,heading=0,pitch=0,roll=0,speed=220,altitude=1200,last=performance.now();
  addEventListener('keydown',e=>{keys.add(e.code);if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault()});
  addEventListener('keyup',e=>keys.delete(e.code));
  function resize(){const d=Math.min(devicePixelRatio||1,2);canvas.width=Math.floor(innerWidth*d);canvas.height=Math.floor(innerHeight*d);canvas.style.width=innerWidth+'px';canvas.style.height=innerHeight+'px'}
  addEventListener('resize',resize);resize();
  function startFallback(){
    if(window.SKYBOUND_READY||active)return;
    active=true;menu.classList.add('hidden');if(hud)hud.style.display='block';
    if(status){status.textContent='ARCADE-FLUGMODUS AKTIV · 3D-ENGINE NICHT ERREICHBAR';status.style.color='#ffd27a'}
    requestAnimationFrame(frame);
  }
  if(start)start.addEventListener('click',()=>{if(!window.SKYBOUND_READY)startFallback()});
  setTimeout(()=>{if(!window.SKYBOUND_READY)startFallback()},4500);
  function frame(now){
    if(!active)return;
    const dt=Math.min((now-last)/1000,.04);last=now;
    const p=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
    const r=(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)-(keys.has('KeyD')||keys.has('ArrowRight')?1:0);
    const y=(keys.has('KeyQ')?1:0)-(keys.has('KeyE')?1:0);
    pitch+=(p*.9-pitch*.7)*dt;roll+=(r*.9-roll*.7)*dt;heading+= (y+roll*.65)*dt;
    speed=Math.max(80,Math.min(520,speed+((keys.has('ShiftLeft')?190:0)-speed*.08)*dt));
    altitude=Math.max(40,Math.min(9000,altitude+(pitch*speed*.42-2)*dt));
    const ctx=canvas.getContext('2d');const w=canvas.width,h=canvas.height,dpr=Math.min(devicePixelRatio||1,2);
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);
    const horizon=h*.48+pitch*h*.18;
    const sky=ctx.createLinearGradient(0,0,0,horizon);sky.addColorStop(0,'#367ca7');sky.addColorStop(1,'#c1d9e3');ctx.fillStyle=sky;ctx.fillRect(0,0,w,horizon);
    const ground=ctx.createLinearGradient(0,horizon,0,h);ground.addColorStop(0,'#748e62');ground.addColorStop(1,'#263f35');ctx.fillStyle=ground;ctx.fillRect(0,horizon,w,h-horizon);
    ctx.save();ctx.translate(w/2,horizon);ctx.rotate(-roll*.65);
    ctx.strokeStyle='rgba(235,247,255,.55)';ctx.lineWidth=2*dpr;
    for(let i=1;i<9;i++){const y=i*i*5*dpr;ctx.beginPath();ctx.moveTo(-w,y);ctx.lineTo(w,y);ctx.stroke()}
    for(let i=-12;i<=12;i++){ctx.beginPath();ctx.moveTo(i*w/12,0);ctx.lineTo(i*w/3,h);ctx.stroke()}
    ctx.restore();
    // Fixed aircraft silhouette and aiming reticle.
    ctx.save();ctx.translate(w/2,h*.57);ctx.rotate(-roll*.22);ctx.fillStyle='#182b39';ctx.beginPath();ctx.moveTo(0,-38*dpr);ctx.lineTo(9*dpr,10*dpr);ctx.lineTo(76*dpr,28*dpr);ctx.lineTo(78*dpr,36*dpr);ctx.lineTo(8*dpr,31*dpr);ctx.lineTo(5*dpr,58*dpr);ctx.lineTo(24*dpr,68*dpr);ctx.lineTo(23*dpr,74*dpr);ctx.lineTo(0,67*dpr);ctx.lineTo(-23*dpr,74*dpr);ctx.lineTo(-24*dpr,68*dpr);ctx.lineTo(-5*dpr,58*dpr);ctx.lineTo(-8*dpr,31*dpr);ctx.lineTo(-78*dpr,36*dpr);ctx.lineTo(-76*dpr,28*dpr);ctx.lineTo(-9*dpr,10*dpr);ctx.closePath();ctx.fill();ctx.restore();
    const speedEl=document.getElementById('speed'),altEl=document.getElementById('alt'),headingEl=document.getElementById('heading');
    if(speedEl)speedEl.textContent=Math.round(speed*1.852);if(altEl)altEl.textContent=Math.round(altitude*.3048);if(headingEl)headingEl.textContent=String((Math.round(heading*57.2958)+360)%360).padStart(3,'0');
    requestAnimationFrame(frame);
  }
})();
