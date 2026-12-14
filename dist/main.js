import * as THREE from './vendor/three.module.min.js';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const viewport=$('#viewport'), btnEnter=$('#enter'), bgLabel=$('#enterLabel');
const query=new URLSearchParams(location.search);
const touch=matchMedia('(pointer:coarse)').matches;
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const read=(key,fallback)=>{try{return localStorage.getItem(key)??fallback}catch{return fallback}};
const save=(key,value)=>{try{localStorage.setItem(key,value)}catch{}};
const choices=['auto','low','medium','high'];
let style=(query.get('mode')??read('alley-style','ps2'))==='cinema'?'cinema':'ps2';
let quality=query.get('quality')??read('alley-quality','auto');
if(!choices.includes(quality))quality='auto';
let shake=read('alley-motion',reduced?'off':'on')==='on';
let walking=false,photo=false,view=0, yaw=0,pitch=0, dx=0,dz=0, phase=0, stride=0;
let engine, canvas, renderer, scene, camera, still;
const centerX=z=>{const t=-z;return 0.020*t+2.6*Math.sin(.055*t)+1.05*Math.sin(.089*t+.32)-.33};
const keys=new Set(), colliders=[], bounceLights=[];
const pos=new THREE.Vector3();
const look=new THREE.Euler(0,0,0,'YXZ');
const stops=[
 {z:3.5,x:-.34,targetZ:-29,targetX:.03,targetY:1.87},
 {z:-47,x:.52,targetZ:-72,targetX:.59,targetY:1.67},
 {z:-82,x:-.95,targetZ:-100,targetX:.45,targetY:1.42}
];
const joystick={id:null,x:0,y:0};
let phaseStep=0, movingAmount=0, stopLatch=-1, drag=null, audio=null, sound=false;
const clamp=THREE.MathUtils.clamp, lerp=THREE.MathUtils.lerp;
function goTo(i){
 i=clamp(i,0,stops.length-1); const s=stops[i];
 pos.set(centerX(s.z)+s.x,1.65,s.z);dx=dz=0;movingAmount=0;
 const ax=centerX(s.targetZ)+s.targetX-pos.x, az=s.targetZ-pos.z;
 yaw=Math.atan2(-ax,-az);
 pitch=Math.atan2(s.targetY-pos.y,Math.hypot(ax,az));
 selectStop(i);
}
function selectStop(i){view=i;$$('.positions button').forEach((b,k)=>b.setAttribute('aria-current',String(i===k)));showStill()}
function showStill(){
 if(!still)return;
 still.src='./previews/'+style+'-'+['front','bend','end'][view]+'.jpg';
 still.alt='Ảnh dựng '+(style==='ps2'?'PS2':'HDR')+' · '+['Đầu ngõ','Khúc cua','Cuối ngõ'][view];
}
function enableStills(){
 still=new Image();still.decoding='async';still.id='still';viewport.append(still);
 viewport.removeAttribute('role');viewport.removeAttribute('aria-label');
 document.body.classList.add('still-preview');
 $('#previewNotice').hidden=false;
 $('#guideText').textContent='Chọn 01 / 02 / 03 để đổi góc';
 $('#err').textContent='WebGL 2 không khả dụng. Bạn vẫn có thể xem ảnh dựng ở ba góc.';
 btnEnter.disabled=false;bgLabel.textContent='Xem ảnh dựng';showStill();
 if(query.get('walk')==='1'||query.get('photo')==='1')activate();
}
function collision(x,z){
 if(z>7.6||z<-114.4||Math.abs(x-centerX(z))>2.48)return true;
 for(const b of colliders)if((x-b.x)**2+(z-b.z)**2<(b.r+.24)**2)return true;
 return false;
}
function activate(){
 if(still){document.body.classList.add('walk');btnEnter.blur();return}
 if(!engine)return;
 walking=true;document.body.classList.add('walk');
 btnEnter.blur();$('#guideText').textContent=touch?'Dùng cần trái · Kéo để nhìn':'WASD để đi · Kéo để nhìn';
 $('#touchMove').hidden=!touch;canvas.focus({preventScroll:true});
}
function setStyle(s){
 style=s==='cinema'?'cinema':'ps2';save('alley-style',style);engine?.setStyle(style);showStill();
 $$('.segment button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.style===style)));
}
const flipStyle=()=>setStyle(style==='ps2'?'cinema':'ps2');
function setPhoto(flag){
 if(still)return;
 photo=flag;
 document.exitPointerLock?.();
 document.body.classList.toggle('photo-mode',flag);
 $('#showUi').hidden=!flag;$('#settings').hidden=true;$('#settingsBtn').setAttribute('aria-expanded','false');
}
function rotate(x,y){
 yaw-=x*.00275;pitch=clamp(pitch-y*.00255,-1.23,1.18);
}
function pointer(){
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 canvas.addEventListener('pointerdown',e=>{
   if(e.button!==0||drag||document.pointerLockElement===canvas)return;
   if(!walking)activate(); drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture?.(e.pointerId);
 });
 canvas.addEventListener('pointermove',e=>{
   if(!drag||drag.id!==e.pointerId||document.pointerLockElement===canvas)return;
   rotate(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;
 });
 for(const v of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(v,e=>{if(drag?.id===e.pointerId)drag=null});
 document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas)rotate(e.movementX,e.movementY)});
 document.addEventListener('pointerlockchange',()=>{
  document.body.classList.toggle('locked',document.pointerLockElement===canvas);
  $('#guideText').textContent=document.pointerLockElement===canvas?'WASD · Shift đi nhanh · Esc thả chuột':(touch?'Dùng cần trái · Kéo để nhìn':'WASD để đi · Kéo để nhìn');
 });
}
async function lockMouse(){
 activate();
 if(!canvas?.requestPointerLock){$('#guideText').textContent='Kéo chuột trên cảnh để nhìn';return;}
 try{await canvas.requestPointerLock()}catch{$('#guideText').textContent='Kéo chuột trên cảnh để nhìn'}
}
function bind(){
 btnEnter.addEventListener('click',activate);
 $('#lock').addEventListener('click',lockMouse);
 $$('.segment button').forEach(b=>b.addEventListener('click',()=>setStyle(b.dataset.style)));
 $$('.positions button').forEach(b=>b.addEventListener('click',()=>{goTo(+b.dataset.stop);if(walking)canvas?.focus()}));
 $('#settingsBtn').onclick=()=>{
  const panel=$('#settings');panel.hidden=!panel.hidden;
  $('#settingsBtn').setAttribute('aria-expanded',String(!panel.hidden));
 };
 $('#photo').onclick=()=>setPhoto(true);$('#showUi').onclick=()=>setPhoto(false);
 $('#help').onclick=()=>{walking=false;document.exitPointerLock?.();document.body.classList.remove('walk');$('#touchMove').hidden=true;$('#settings').hidden=true;$('#settingsBtn').setAttribute('aria-expanded','false')};
 $('#quality').value=quality;$('#quality').onchange=e=>{quality=e.target.value;save('alley-quality',quality);resize()};
 $('#motion').checked=shake;$('#motion').onchange=e=>{shake=e.target.checked;save('alley-motion',shake?'on':'off')};
 $('#sound').onclick=toggleSound;
 const mov=document.querySelector('#touchMove'), stick=mov.querySelector('.stick');
 const update=e=>{
  const r=mov.getBoundingClientRect();
  let x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
  const scale=34/Math.max(34,Math.hypot(x,y));x*=scale;y*=scale;
  joystick.x=x/34;joystick.y=-y/34;stick.style.transform='translate('+x+'px,'+y+'px)';
 };
 mov.onpointerdown=e=>{e.preventDefault();joystick.id=e.pointerId;mov.setPointerCapture(e.pointerId);update(e)};
 mov.onpointermove=e=>{if(joystick.id===e.pointerId)update(e)};
 for(const name of ['pointerup','pointercancel','lostpointercapture'])mov.addEventListener(name,e=>{
  if(joystick.id!==e.pointerId)return;joystick.id=null;joystick.x=joystick.y=0;stick.style.transform='none';
 });
 addEventListener('blur',()=>keys.clear());
 addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.target.matches?.('select,input,textarea'))return;
  const movement=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight'];
  if(!still&&movement.includes(e.code)){if(!walking)activate();if(walking){keys.add(e.code);e.preventDefault()}}
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')keys.add(e.code);
  if(e.repeat)return;
  if(e.code==='Digit1'||e.code==='Digit2'||e.code==='Digit3')goTo(Number(e.code.slice(-1))-1);
  if(e.code==='KeyP')flipStyle();
  if(e.code==='KeyM'&&!still)toggleSound();
  if(e.code==='KeyH')setPhoto(!photo);
  if(e.key==='?')$('#help').click();
  if(e.code==='Escape'&&!document.pointerLockElement){$('#settings').hidden=true;$('#settingsBtn').setAttribute('aria-expanded','false')}
 });
 addEventListener('keyup',e=>keys.delete(e.code));
 addEventListener('resize',resize);
}
function setupAudio(){
 const cls=window.AudioContext||window.webkitAudioContext;if(!cls)return null;
 const ctx=new cls(), sr=ctx.sampleRate, n=Math.floor(sr*3), noise=ctx.createBuffer(1,n,sr), data=noise.getChannelData(0);
 let s=0;for(let i=0;i<n;i++){s=.76*s+.24*(Math.random()*2-1);data[i]=s}
 // Crossfade sample edges before looping.
 for(let i=0;i<400;i++){const q=i/400;data[i]*=q;data[n-1-i]*=q}
 const out=ctx.createGain();out.gain.value=0;out.connect(ctx.destination);
 const bed=ctx.createBufferSource();bed.buffer=noise;bed.loop=true;
 const low=ctx.createBiquadFilter();low.type='lowpass';low.frequency.value=420;
 const hi=ctx.createBiquadFilter();hi.type='highpass';hi.frequency.value=115;
 const wind=ctx.createGain();wind.gain.value=.13;bed.connect(low).connect(hi).connect(wind).connect(out);bed.start();
 return {ctx,out,noise};
}
async function toggleSound(){
 try{
  audio??=setupAudio(); if(!audio)return;
  await audio.ctx.resume();sound=!sound;
  audio.out.gain.setTargetAtTime(sound?.42:0,audio.ctx.currentTime,.13);
  const b=$('#sound');b.setAttribute('aria-pressed',String(sound));b.setAttribute('aria-label',sound?'Tắt âm thanh':'Bật âm thanh');
 }catch{}
}
function footstep(){
 if(!sound||!audio)return;const {ctx,out,noise}=audio, t=ctx.currentTime;
 const src=ctx.createBufferSource(), gain=ctx.createGain(), lp=ctx.createBiquadFilter(), hp=ctx.createBiquadFilter();
 lp.type='lowpass';lp.frequency.value=650+Math.random()*550;hp.type='highpass';hp.frequency.value=105;
 src.buffer=noise;gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.14,t+.023);
 gain.gain.exponentialRampToValueAtTime(.001,t+.2);src.connect(lp).connect(hp).connect(gain).connect(out);
 src.start(t,Math.random()*2.5,.22);
}
let software=false;
function resize(){
 if(!renderer||!camera)return;
 const w=innerWidth,h=innerHeight, chosen=quality==='auto'?(software?'low':touch?'medium':'medium'):quality;
 const preset={high:[1560,900,1.15],medium:[1250,730,.96],low:[790,470,.82]}[chosen];
 const dpr=Math.min(devicePixelRatio||1,preset[2],preset[0]/w,preset[1]/h);
 renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);
 camera.aspect=w/h;camera.fov=w/h<1?68:61;camera.updateProjectionMatrix();
 engine?.setQuality?.(chosen);engine?.resize(w,h);
}
let savedTime=performance.now()*.001, last=undefined;
function frame(ms){
 requestAnimationFrame(frame);
 const t=ms*.001, dt=last===undefined?.016:clamp(t-last,.001,.06);last=t;
 if(document.hidden)return;
 const has=(...a)=>a.some(k=>keys.has(k))?1:0;
 let sx=0,sy=0;
 if(walking){
  sx=has('KeyD','ArrowRight')-has('KeyA','ArrowLeft')+joystick.x;
  sy=has('KeyW','ArrowUp')-has('KeyS','ArrowDown')+joystick.y;
 }
 const len=Math.max(1,Math.hypot(sx,sy));sx/=len;sy/=len;
 const speed=keys.has('ShiftLeft')||keys.has('ShiftRight')?3.0:1.65;
 const vx=(Math.cos(yaw)*sx-Math.sin(yaw)*sy)*speed,vz=(-Math.sin(yaw)*sx-Math.cos(yaw)*sy)*speed;
 const smooth=1-Math.exp(-18*dt);
 dx=lerp(dx,vx,smooth);dz=lerp(dz,vz,smooth);
 const oldx=pos.x,oldz=pos.z;
 if(!collision(pos.x+dx*dt,pos.z))pos.x+=dx*dt;else dx=0;
 if(!collision(pos.x,pos.z+dz*dt))pos.z+=dz*dt;else dz=0;
 const dist=Math.hypot(oldx-pos.x,oldz-pos.z);
 phase+=dist*10.4;stride+=dist;
 if(stride>.67){stride-=.67;footstep();phaseStep++;}
 movingAmount=lerp(movingAmount,Math.min(1,dist/dt/1.62),1-Math.exp(-9*dt));
 const b=shake?movingAmount:0;
 camera.position.set(pos.x+.011*Math.sin(phase*.5)*b,1.65+.022*Math.cos(phase)*b,pos.z);
 look.set(pitch+.005*Math.cos(phase)*b,yaw,-.0075*Math.sin(phase*.5)*b,'YXZ');
 camera.quaternion.setFromEuler(look);
 const loc=pos.z<-69?2:pos.z<-23?1:0;
 if(loc!==stopLatch){selectStop(loc);stopLatch=loc}
 try{engine.render(t-savedTime,dt)}catch(error){
  if(!document.body.classList.contains('render-error')){
   console.error(error);document.body.classList.add('render-error');
   $('#help').click();$('#err').textContent='Không thể dựng khung hình. Hãy tải lại hoặc thử trình duyệt có WebGL 2.';
  }
 }
}
async function start(){
 bind();setStyle(style);goTo(clamp(Math.trunc(Number(query.get('view'))||0),0,2));
 try{
  const [{setupRendering},{createMaterials,buildRoad},{buildArchitecture},{buildProps}]=await Promise.all([import('./rendering.js'),import('./road.js'),import('./architecture.js'),import('./props.js')]);
  try{renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,stencil:false,depth:true,powerPreference:'high-performance'})}
  catch(error){if(!/WebGL context/i.test(String(error)))throw error;enableStills();return}
  const gl=renderer.getContext(), dbg=gl.getExtension('WEBGL_debug_renderer_info');
  if(dbg)software=/swiftshader|llvmpipe|software/i.test(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL));
  canvas=renderer.domElement;canvas.tabIndex=0;canvas.setAttribute('aria-label','Cảnh 3D tương tác. Dùng WASD để đi, kéo chuột để nhìn.');
  viewport.append(canvas);scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(61,1,.07,215);
  engine=setupRendering({THREE,renderer,scene,camera});
  resize();engine.setStyle(style);
  const materials=createMaterials(THREE);
  const world={THREE,scene,centerX,materials,colliders,bounceLights};
  buildRoad({...world,reflection:engine.reflection});
  buildArchitecture(world);buildProps(world);
  for(const l of bounceLights)engine.addBounce?.(new THREE.Vector3(l.x,l.y,l.z),l.color,l.intensity,l.radius);
  engine.finalize?.();
  pointer();
  if(query.get('walk')==='1'||query.get('photo')==='1')activate();
  if(query.get('photo')==='1')setPhoto(true);
  btnEnter.disabled=false;bgLabel.textContent='Bắt đầu đi bộ';
  document.body.dataset.ready='true';
  requestAnimationFrame(frame);
 }catch(error){
  console.error(error);bgLabel.textContent='Không tải được cảnh';
  $('#err').textContent='Cảnh cần trình duyệt có WebGL 2. Nếu WebGL đã bật, thử tải lại trang.';
 }
}
start();
