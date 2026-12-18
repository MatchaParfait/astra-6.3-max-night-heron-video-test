import * as T from 'three';
import {makeHeron} from './bird';
import {makeYoungHeron} from './young-heron';
import type {Pose} from './pose';

const find=(id:string)=>document.getElementById(id)!;
const main=document.querySelector('main')!,status=find('status');
const frames=[...Array.from(main.querySelectorAll('figure'))];
const neck=find('neck') as HTMLInputElement,length=find('length') as HTMLOutputElement;
const angles:Record<string,[number,number]>={
 side:[-Math.PI*.5,.053],hero:[-1.04,.121],front:[0,.062],back:[-2.55,.38],face:[-1.34,.087]
};

function review(){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.13;
 const canvas=renderer.domElement;canvas.setAttribute('aria-label','拖动同步旋转夜鹭模型');main.append(canvas);
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-2,2,1,-1,.02,80);
 scene.add(new T.HemisphereLight(0xe3eff8,0x978c79,1.76));
 for(const [color,intensity,x,y,z] of [[0xfff1de,2.59,-3,5,4],[0xcee9ff,2.73,2,4,-4],[0xe3fcff,.43,-4,.5,-2]]){
  const l=new T.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l);
 }
 const V=()=>new T.Vector3();
 const birds=[makeYoungHeron(scene,V(),0),makeHeron(scene,V(),0,1,0)];
 const pair=find('pair'),solo=find('solo'),adult=find('adult');
 const views=document.querySelectorAll<HTMLButtonElement>('button[data-view]');
 const poses=document.querySelectorAll<HTMLButtonElement>('button[data-pose]');
 let view='hero',pose='tuck',both=true,close=false,queued=false;
 let [yaw,elevation]=angles[view];
 let lastPose='';
 // Fit to the union of the two projected silhouettes, not to each bird
 // independently. Sample the current morph (except the flat contact shadow).
 function frame(aspect:number){
  camera.position.set(Math.sin(yaw)*Math.cos(elevation),Math.sin(elevation),Math.cos(yaw)*Math.cos(elevation));
  camera.lookAt(0,0,0);
  const inverse=camera.quaternion.clone().invert(),box=new T.Box3(),p=V();
  for(const b of birds){
   b.root.visible=true;b.root.updateMatrixWorld(true);
   b.root.traverseVisible(m=>{
    if(!(m instanceof T.Mesh)||m.material.isShaderMaterial)return;
    const count=m.geometry.getAttribute('position').count;
    for(let i=0;i<count;i+=count>1400?11:3){
     m.getVertexPosition(i,p);box.expandByPoint(p.applyMatrix4(m.matrixWorld).applyQuaternion(inverse));
    }
   });
  }
  const dimensions=box.getSize(V());
  const centre=close?birds[0].head.localToWorld(new T.Vector3(0,-.052,.18)):box.getCenter(V()).applyQuaternion(camera.quaternion);
  const span=close?Math.max(.67,1.24/aspect):Math.max(dimensions.y*1.15,dimensions.x*1.135/aspect);
  camera.position.multiplyScalar(8).add(centre);
  camera.top=span*.5;camera.bottom=-camera.top;camera.right=aspect*camera.top;camera.left=-camera.right;
  camera.updateProjectionMatrix();
 }
 function draw(){
  queued=false;
  const panel=main.getBoundingClientRect(),ratio=Math.min(2,devicePixelRatio||1);
  const rects=frames.slice(0,both?2:1).map(f=>f.getBoundingClientRect());
  if(rects.some(r=>!r.width||!r.height))return;
  const n=Number(neck.value)/100;
  const p:Pose={neck:n,pitch:.093,body:-.018,upright:pose==='upright'?.86:0,wings:pose==='fan'?1:0};
  const key=JSON.stringify(p);
  if(key!==lastPose){for(const b of birds)b.pose(p,0);lastPose=key;}
  const width=Math.round(panel.width*ratio),height=Math.round(panel.height*ratio);
  if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
  renderer.setScissorTest(false);renderer.clear();renderer.setScissorTest(true);
  const w=Math.round(Math.min(...rects.map(r=>r.width))*ratio),h=Math.round(Math.min(...rects.map(r=>r.height))*ratio);
  frame(w/h);
  rects.forEach((rect,i)=>{
   const x=Math.round((rect.left-panel.left)*ratio),y=Math.round((panel.bottom-rect.bottom)*ratio);
   renderer.setViewport(x,y,w,h);renderer.setScissor(x,y,w,h);
   birds.forEach((b,j)=>{b.root.visible=j===i;});renderer.render(scene,camera);
  });
  views.forEach(b=>b.setAttribute('aria-pressed',String(view===b.dataset.view)));
  poses.forEach(b=>b.setAttribute('aria-pressed',String(pose===b.dataset.pose)));
  pair.setAttribute('aria-pressed',String(both));solo.setAttribute('aria-pressed',String(!both));
  length.value=neck.value+'%';
  status.hidden=true;
  main.dataset.ready='true';
 }
 function request(){
  main.dataset.ready='false';
  if(!queued){queued=true;requestAnimationFrame(draw);}
 }
 function setView(key:string){
  view=key;close=key==='face';[yaw,elevation]=angles[key];request();
 }
 function setPose(key:string){
  pose=key;neck.value=key==='reach'?'100':key==='fan'?'12':'0';
  if(key==='fan')setView('back');
  else if(close)setView('hero');
  request();
 }
 function compare(value:boolean){
  both=value;adult.hidden=!both;request();
 }
 views.forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view!)));
 poses.forEach(b=>b.addEventListener('click',()=>setPose(b.dataset.pose!)));
 pair.addEventListener('click',()=>compare(true));solo.addEventListener('click',()=>compare(false));
 find('reset').addEventListener('click',()=>{compare(true);setPose('tuck');setView('hero');});
 neck.addEventListener('input',()=>{
  if(pose!=='upright'&&pose!=='fan')pose=neck.value==='0'?'tuck':neck.value==='100'?'reach':'';
  request();
 });
 let x=0,y=0;
 canvas.addEventListener('pointerdown',e=>{x=e.clientX;y=e.clientY;canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{
  if(!canvas.hasPointerCapture(e.pointerId))return;
  view='';yaw-=(e.clientX-x)*.009;elevation=T.MathUtils.clamp(elevation+(e.clientY-y)*.008,-1.26,1.26);
  x=e.clientX;y=e.clientY;request();
 });
 new ResizeObserver(request).observe(main);
 window.addEventListener('resize',request);draw();
}
try{review();}catch(error){
 status.textContent='三维显示未能启动，请用支持 WebGL 2 的浏览器打开。';throw error;
}
