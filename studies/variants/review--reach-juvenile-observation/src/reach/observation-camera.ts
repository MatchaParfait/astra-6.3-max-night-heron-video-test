import * as T from 'three';

export const OBSERVATION_IN=235.02, OBSERVATION_HOLD=236.19;
const SWEEP_MS=1040, TURN=18*Math.PI/180;
const up=new T.Vector3(0,1,0), math=T.MathUtils;
type Mode='director'|'lead'|'sweep'|'free';
type Hooks={
 request:()=>void;
 jump:(t:number)=>void;
 ground:(x:number,z:number)=>number;
};
const field=<E extends HTMLElement>(id:string)=>document.getElementById(id) as E;

/**
 * One real camera per draw, not a second scene or a video. The complete
 * director transform is the zero of this orbit, rather than a fresh lookAt.
 * The input clock only moves the camera; the film clock owns all world poses.
 */
export function makeReachObservation(canvas:HTMLCanvasElement,hooks:Hooks){
 const hand=field<HTMLButtonElement>('observe-hand'),original=field<HTMLButtonElement>('observe-original');
 const status=field('observe-status'),badge=field('observe-badge'),tour=field<HTMLButtonElement>('observe-tour');
 const inspection=new T.PerspectiveCamera();
 const frame=new T.PerspectiveCamera();
 const center=new T.Vector3(),frameFocus=new T.Vector3(),basePosition=new T.Vector3(),baseQ=new T.Quaternion();
 const offset=new T.Vector3(),side=new T.Vector3(),bearing=new T.Vector3(),qYaw=new T.Quaternion(),
   qTurn=new T.Quaternion(),qLift=new T.Quaternion(),directionFrom=new T.Vector3(),directionTo=new T.Vector3();
 const slide=new T.Vector3(),right=new T.Vector3(),polarData=new T.Spherical();
 let mode:Mode='director',lead=0,sweep=0,captured=false,haveFrame=false;
 let yaw=0,pitch=0,scale=1;
 let pointer:number|null=null,px=0,py=0,dragPan=false;
 const running=()=>mode==='lead'||mode==='sweep';
 function change(value:Mode){
   mode=value;
   canvas.dataset.view=mode;
   canvas.setAttribute('aria-label',mode==='free'?'自由视角。方向键旋转，加减键缩放。':'导演视角。点击自由观察或拖动接手。');
   hand.setAttribute('aria-pressed',String(mode==='free'));
   tour.setAttribute('aria-pressed',String(running()));
   const captions={
     director:['导演镜头','拖动接手'],
     lead:['正在播放原镜头，可随时拖动接手','沿水 / 导演镜头'],
     sweep:['动作定格在 03:56.19。拖动可随时接手。','03:56.19 / 同一帧'],
     free:['自由视角。拖动环绕，滚轮缩放，Shift + 拖动平移。','自由视角'],
   } as const;
   [status.textContent,badge.textContent]=captions[value];
 }
 function reset(){
   captured=false;yaw=0;pitch=0;scale=1;slide.set(0,0,0);
 }
 function capture(camera:T.PerspectiveCamera,focus:T.Vector3){
   inspection.copy(camera,false);
   basePosition.copy(camera.position);baseQ.copy(camera.quaternion);
   center.copy(focus);
   offset.copy(basePosition).sub(center);
   captured=true;
 }
 function apply(){
   inspection.aspect=frame.aspect;
   inspection.updateProjectionMatrix();
   if(yaw===0&&pitch===0&&scale===1&&slide.lengthSq()===0){
     inspection.position.copy(basePosition);
     inspection.quaternion.copy(baseQ);
   }else{
     polarData.setFromVector3(offset);
     const tilt=math.clamp(polarData.phi+pitch,.16,1.59)-polarData.phi;
     qYaw.setFromAxisAngle(up,yaw);
     bearing.copy(offset).applyQuaternion(qYaw);
     side.crossVectors(up,bearing).normalize();
     qTurn.setFromAxisAngle(side,tilt).multiply(qYaw);
     inspection.position.copy(offset).applyQuaternion(qTurn)
       .multiplyScalar(scale).add(center).add(slide);
     inspection.quaternion.copy(qTurn).multiply(baseQ);
     const floor=Math.max(.21,hooks.ground(inspection.position.x,inspection.position.z)+.26);
     if(inspection.position.y<floor){
       directionFrom.copy(center).add(slide).sub(inspection.position).normalize();
       inspection.position.y=floor;
       directionTo.copy(center).add(slide).sub(inspection.position).normalize();
       inspection.quaternion.premultiply(qLift.setFromUnitVectors(directionFrom,directionTo));
     }
   }
   inspection.updateMatrixWorld(true);
 }
 function view(director:T.PerspectiveCamera,focus:T.Vector3,ms:number){
   frame.copy(director,false);frameFocus.copy(focus);haveFrame=true;
   if(mode==='director'||mode==='lead')return director;
   if(!captured)capture(director,focus);
   if(mode==='sweep'){
     const u=math.clamp((ms-sweep)/SWEEP_MS,0,1);
     yaw=TURN*u*u*(3-2*u);
     if(u===1)change('free');
   }
   apply();
   return inspection;
 }
 function free(){
   if(mode==='free')return;
   // During the sweep, keep the actual last drawn transform. On direct
   // handoff, use the last displayed geometry, not a newly sampled time.
   if(mode!=='sweep'){
     reset();
     if(haveFrame)capture(frame,frameFocus);
   }
   change('free');hooks.request();
 }
 function hold(){
   if(mode==='lead')change('director');
   else if(mode==='sweep')change('free');
 }
 function begin(){
   reset();
   lead=performance.now();
   change('lead');hooks.jump(OBSERVATION_IN);
 }
 function tourTime(now:number,current:number){
   if(mode==='sweep')return OBSERVATION_HOLD;
   if(mode!=='lead')return current;
   const t=OBSERVATION_IN+Math.max(0,now-lead)/1000;
   if(t<OBSERVATION_HOLD-1e-9)return t;
   sweep=now;
   reset();change('sweep');
   return OBSERVATION_HOLD;
 }
 function fitZoom(factor:number){
   const distance=captured?offset.length():3.5;
   scale=math.clamp(scale*factor,Math.min(1,1.4/distance),Math.max(1,17/distance));
 }
 function orbit(dx:number,dy:number){
   const range=Math.max(180,canvas.clientHeight);
   if(dragPan){
     const rangeWorld=(captured?offset.length():3.5)*scale;
     right.set(1,0,0).applyQuaternion(inspection.quaternion);right.y=0;right.normalize();
     slide.addScaledVector(right,-dx*rangeWorld/range);
     slide.y+=dy*rangeWorld/range;
     slide.y=math.clamp(slide.y,-.35,1.6);
     slide.clampLength(0,4.2);
   }else{
     yaw=(yaw-dx*2.8/range)%(2*Math.PI);
     const natural=captured?polarData.setFromVector3(offset).phi:1.22;
     pitch=math.clamp(pitch-dy*2.1/range,.16-natural,1.59-natural);
   }
 }
 tour.addEventListener('click',begin);
 hand.addEventListener('click',free);
 original.addEventListener('click',()=>{reset();change('director');hooks.request();});
 canvas.tabIndex=0;
 canvas.addEventListener('pointerdown',e=>{
   if(pointer!==null||(e.button!==0&&e.button!==2))return;
   e.preventDefault();
   canvas.focus({preventScroll:true});
   free();pointer=e.pointerId;px=e.clientX;py=e.clientY;dragPan=e.shiftKey||e.button===2;
   canvas.dataset.dragging='true';
   if(!canvas.hasPointerCapture(e.pointerId)){
     // Synthetic diagnostic events are not active DOM pointers.
     try{canvas.setPointerCapture(e.pointerId);}catch{}
   }
 });
 canvas.addEventListener('pointermove',e=>{
   if(pointer!==e.pointerId)return;
   const dx=e.clientX-px,dy=e.clientY-py;
   px=e.clientX;py=e.clientY;
   if(dx||dy){orbit(dx,dy);hooks.request();}
 });
 const finish=(e:PointerEvent)=>{
   if(e.pointerId!==pointer)return;
   pointer=null;dragPan=false;delete canvas.dataset.dragging;
 };
 canvas.addEventListener('pointerup',finish);canvas.addEventListener('pointercancel',finish);
 canvas.addEventListener('lostpointercapture',finish);
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 canvas.addEventListener('wheel',e=>{
   e.preventDefault();
   free();
   const px=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?120:1);
   fitZoom(Math.exp(math.clamp(px,-180,180)*.003));
   hooks.request();
 },{passive:false});
 canvas.addEventListener('keydown',e=>{
   if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','+','=','-','_'].includes(e.key))return;
   e.preventDefault();
   free();
   if(e.key==='ArrowUp')orbit(0,16);
   else if(e.key==='ArrowDown')orbit(0,-16);
   else if(e.key==='ArrowLeft')orbit(16,0);
   else if(e.key==='ArrowRight')orbit(-16,0);
   else fitZoom(e.key==='+'||e.key==='='?.88:1/.88);
   hooks.request();
 });
 change('director');
 return {view,running,hold,tourTime, read:(director:T.PerspectiveCamera)=>{
   const cam=mode==='director'||mode==='lead'||!captured?director:inspection;
   return {mode,eye:cam.position.toArray(),rotation:cam.quaternion.toArray(),fov:cam.fov,
     projection:cam.projectionMatrix.elements.slice(),view:cam.matrixWorld.elements.slice(),
     center:(captured?center:frameFocus).toArray(),yaw,pitch,scale};
 }};
}
