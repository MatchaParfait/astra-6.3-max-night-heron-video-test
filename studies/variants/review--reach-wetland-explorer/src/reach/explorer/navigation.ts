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
 free:()=>boolean;floor:(x:number,z:number)=>number;treeAndBridge:()=>T.Object3D[];
 pick:(ndc:T.Vector2)=>void;showLock:(active:boolean)=>void;note:(message:string)=>void;
}){
 const keys=new Set<string>();
 let pitch=0,yaw=0,fov=42,pos=v(),wanted=v(),dir=v(),ray=new T.Raycaster(),delta=v();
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
 function teleport(where:Station){
  const place=description(where),original=reachCameraAt(place.frame);
  pos.set(...place.eye??original.eye);fit(pos);
  const target=v(...place.aim??original.aim);
  dir.copy(target).sub(pos).normalize();yaw=Math.atan2(-dir.x,-dir.z);
  pitch=Math.asin(clamp(dir.y,-1,1));fov=place.fov??original.fov;
  copy();
 }
 function blocked(from:T.Vector3,to:T.Vector3){
  const length=delta.copy(to).sub(from).length();
  if(length<1e-5)return false;
  ray.set(from,delta.normalize());ray.near=.006;ray.far=length+.17;
  return ray.intersectObjects(opts.treeAndBridge(),false).some(hit=>visible(hit.object));
 }
 function step(dt:number){
  if(opts.free()&&keys.size){
   const Z=Number(keys.has('KeyW'))-Number(keys.has('KeyS'));
   const X=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
   const Y=Number(keys.has('KeyQ'))-Number(keys.has('KeyE'));
   const speed=Math.min(dt,.09)*2.35;
   dir.set(X*Math.cos(yaw)-Z*Math.sin(yaw),Y*.80,-X*Math.sin(yaw)-Z*Math.cos(yaw)).clampLength(0,1).multiplyScalar(speed);
   // Take the axes in isolation so a bank/tree can block the forward
   // component without trapping lateral motion. Same logic for touch.
   wanted.copy(pos);wanted.x+=dir.x;fit(wanted);if(!blocked(pos,wanted))pos.copy(wanted);
   wanted.copy(pos);wanted.z+=dir.z;fit(wanted);if(!blocked(pos,wanted))pos.copy(wanted);
   wanted.copy(pos);wanted.y+=dir.y;fit(wanted);if(!blocked(pos,wanted))pos.copy(wanted);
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
 return {step,teleport,release,lock,isVisible:visible};
}
