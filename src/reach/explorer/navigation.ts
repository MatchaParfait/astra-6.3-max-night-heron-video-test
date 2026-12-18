import * as T from 'three';
import {reachCameraAt} from '../route';
import {description,type Station} from './actions';
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const movekeys=new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE']);
const clamp=T.MathUtils.clamp;
const visible=(m:T.Object3D)=>{for(let o:T.Object3D|null=m;o;o=o.parent)if(!o.visible)return false;return true;};
const editable=(n:EventTarget|null)=>n instanceof HTMLElement&&
 ((['INPUT','SELECT','TEXTAREA'].includes(n.tagName))||n.isContentEditable);

export function createNavigation(canvas:HTMLCanvasElement,cam:T.PerspectiveCamera,opts:{
 free:()=>boolean;floor:(x:number,z:number)=>number;blocked:(a:T.Vector3,b:T.Vector3)=>boolean;
 pick:(ndc:T.Vector2)=>void;showLock:(active:boolean)=>void;note:(message:string)=>void;
}){
 const keys=new Set<string>();
 let pitch=0,yaw=0,fov=42,pos=v(),wanted=v(),dir=v();
 let pointer:number|null=null,offsetX=0,offsetY=0,moved=0;
 let lastX=0,lastY=0;
 const active=()=>document.pointerLockElement===canvas;
 const rel=(x:number,y:number)=>{
  const rect=canvas.getBoundingClientRect();
  opts.pick(new T.Vector2((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2));
 };
 function release(){
  keys.clear();canvas.dataset.drag='false';
  if(pointer!==null&&canvas.hasPointerCapture(pointer))canvas.releasePointerCapture(pointer);
  pointer=null;if(active())document.exitPointerLock();
 }
 function aim(dx:number,dy:number){
  yaw=(yaw-clamp(dx,-400,400)*.0048)%(Math.PI*2);
  pitch=clamp(pitch-clamp(dy,-400,400)*.0048,-1.50,1.50);
 }
 function copy(){
  cam.position.copy(pos);cam.rotation.set(pitch,yaw,0,'YXZ');
  if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix();}
  cam.updateMatrixWorld(true);
 }
 function fit(p:T.Vector3){
  p.x=clamp(p.x,-105,105);p.z=clamp(p.z,-60,60);
  p.y=clamp(p.y,opts.floor(p.x,p.z)+.33,18.5);return p;
 }
 function placeCamera(eye:T.Vector3,target:T.Vector3,w:number){
  pos.copy(eye);fit(pos);
  dir.copy(target).sub(pos).normalize();yaw=Math.atan2(-dir.x,-dir.z);
  pitch=Math.asin(clamp(dir.y,-1,1));fov=w;
  copy();
 }
 function teleport(where:Station){
  const place=description(where),original=reachCameraAt(place.frame);
  placeCamera(v(...place.eye??original.eye),v(...place.aim??original.aim),place.fov??original.fov);
 }
 function observeAdult(root:T.Vector3){
  // Only the viewer's explicit location shortcut moves this camera.
  // The dance button itself never calls placeCamera.
  placeCamera(root.clone().add(v(1.08,1.24,-4.43)),root.clone().add(v(.09,.75,-.08)),38);
 }
 function step(dt:number){
  if(opts.free()&&keys.size){
   const Z=Number(keys.has('KeyW'))-Number(keys.has('KeyS'));
   const X=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
   const Y=Number(keys.has('KeyQ'))-Number(keys.has('KeyE'));
   const elapsed=Math.min(dt,.18),n=Math.max(1,Math.ceil(elapsed/.045));
   const speed=elapsed/n*2.35;
   dir.set(X*Math.cos(yaw)-Z*Math.sin(yaw),Y*.80,-X*Math.sin(yaw)-Z*Math.cos(yaw)).clampLength(0,1).multiplyScalar(speed);
   // Bounded substeps retain the requested walking speed on ordinary slow
   // frames, without tunneling on a large RAF delta or raycasting zero axes.
   // Sliding beside a barrier is still legal in the untouched axis.
   for(let i=0;i<n;i++)for(const k of ['x','z','y'] as const){
    if(Math.abs(dir[k])<1e-7)continue;
    wanted.copy(pos);wanted[k]+=dir[k];fit(wanted);
    if(!opts.blocked(pos,wanted))pos.copy(wanted);
   }
  }
  copy();
 }
 canvas.tabIndex=0;
 canvas.setAttribute('aria-label','湿地场景。按 W A S D 移动，拖动转视角，滚轮缩放。');
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 canvas.addEventListener('pointerdown',e=>{
  if(!opts.free()||pointer!==null||e.button!==0)return;
  e.preventDefault();canvas.focus({preventScroll:true});
  if(active()){opts.pick(new T.Vector2());return;}
  pointer=e.pointerId;offsetX=lastX=e.clientX;offsetY=lastY=e.clientY;moved=0;
  canvas.dataset.drag='true';try{canvas.setPointerCapture(e.pointerId);}catch{}
 });
 canvas.addEventListener('pointermove',e=>{
  if(e.pointerId!==pointer||active())return;
  const dx=e.clientX-lastX,dy=e.clientY-lastY;
  lastX=e.clientX;lastY=e.clientY;moved+=Math.hypot(dx,dy);
  if(moved>2)aim(dx,dy);
 });
 function stop(e:PointerEvent){
  if(pointer!==e.pointerId)return;
  pointer=null;canvas.dataset.drag='false';
  if(e.type==='pointerup'&&moved<5&&opts.free())rel(offsetX,offsetY);
 }
 canvas.addEventListener('pointerup',stop);canvas.addEventListener('pointercancel',stop);
 canvas.addEventListener('lostpointercapture',stop);
 document.addEventListener('mousemove',e=>{
  if(opts.free()&&active())aim(e.movementX,e.movementY);
 });
 document.addEventListener('pointerlockchange',()=>{keys.clear();opts.showLock(active());});
 document.addEventListener('pointerlockerror',()=>{opts.note('鼠标锁定不可用；依然可以按住画面拖动。');});
 canvas.addEventListener('wheel',e=>{
  if(!opts.free())return;e.preventDefault();
  const amount=e.deltaY*(e.deltaMode===1?14:e.deltaMode===2?100:1);
  fov=clamp(fov*Math.exp(clamp(amount,-500,500)*.002),18,73);
 },{passive:false});
 window.addEventListener('keydown',e=>{
  if(e.code==='Escape'){release();return;}
  if(!opts.free()||editable(e.target)||e.altKey||e.ctrlKey||e.metaKey)return;
  if(movekeys.has(e.code)){keys.add(e.code);e.preventDefault();}
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)&&e.target===canvas){
   aim(e.code==='ArrowLeft'?-13:e.code==='ArrowRight'?13:0,e.code==='ArrowUp'?-13:e.code==='ArrowDown'?13:0);
   e.preventDefault();
  }
 });
 window.addEventListener('keyup',e=>keys.delete(e.code));
 window.addEventListener('blur',release);
 window.addEventListener('pagehide',release);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)release();});
 document.querySelectorAll<HTMLButtonElement>('[data-move]').forEach(b=>{
  const key=b.dataset.move!;
  b.onpointerdown=e=>{if(!opts.free())return;e.preventDefault();try{b.setPointerCapture(e.pointerId);}catch{}keys.add(key);};
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>{keys.delete(key);};
 });
 async function lock(){
  if(!opts.free())return;
  if(active()){document.exitPointerLock();return;}
  if(typeof canvas.requestPointerLock!=='function'){opts.note('浏览器不支持锁鼠标；仍可拖动。');return;}
  canvas.focus({preventScroll:true});
  try{await canvas.requestPointerLock();}catch{opts.note('点住画面拖动也能转向。');}
 }
 return {step,teleport,observeAdult,release,lock,isVisible:visible};
}
