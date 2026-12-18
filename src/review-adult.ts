import * as T from 'three';
import {makeHeron,makeDetailedHeron} from './bird';
import {makeYoungHeron} from './young-heron';
import {CREST_NAMES} from './crests-final';
import type {Pose} from './pose';

type Bird=ReturnType<typeof makeHeron>;
type Variant='new'|'legacy'|'young';
type View='side'|'hero'|'front'|'back'|'head'|'shoulder';
type Capture={bird?:number;variant?:Variant;w:number;h:number;dir:[number,number];
 center:[number,number,number];span:number;pose?:Pose};
const find=(id:string)=>document.getElementById(id)!;
const main=document.querySelector('main')!,status=find('status');
const panels=Array.from(main.querySelectorAll('figure'));
const neck=find('neck') as HTMLInputElement,length=find('length') as HTMLOutputElement;
const angles:Record<View,[number,number]>={
 side:[-Math.PI*.5,.07],hero:[-1.08,.14],front:[0,.071],back:[-2.562,.402],head:[-1.378,.094],shoulder:[-1.915,.715]
};
const marks=[
 '贴背双白羽 · 喙沿断续擦白','弯立独羽 · 上喙两处浅磕痕','心形双羽 · 鼻孔下浅划痕',
 '三道梳羽 · 下喙薄泥潮印','回钩长羽 · 喙尖偏侧抛亮',
];
function review(){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.13;
 const canvas=renderer.domElement;canvas.setAttribute('aria-label','拖动同步旋转夜鹭模型');main.append(canvas);
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-2,2,1,-1,.02,80);
 scene.add(new T.HemisphereLight(0xe3eff8,0x948a78,1.65));
 for(const [color,intensity,x,y,z] of [[0xfff1de,2.61,-3,5,4],[0xcee9ff,2.80,2,4,-4],[0xe3fcff,.43,-4,.5,-2]]){
  const l=new T.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l);
 }
 const V=()=>new T.Vector3();
 const birds=new Map<string,Bird>();
 const bird=(id:number,variant:Variant)=>{
  const key=variant+':'+(variant==='young'?0:id);
  let b=birds.get(key);
  if(!b){
   b=variant==='young'?makeYoungHeron(scene,V(),0):(variant==='new'?makeDetailedHeron:makeHeron)(scene,V(),0,1,id);
   birds.set(key,b);
  }
  return b;
 };
 const right=find('reference'),selector=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-bird]'));
 const modes=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-compare]'));
 const views=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-view]'));
 const poses=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-pose]'));
 let view:View|''='hero',pose='tuck',compare:'legacy'|'young'|'solo'='legacy',id=0,queued=false;
 let [yaw,elevation]=angles.hero;
 let crop:'full'|'head'|'shoulder'='full';
 const states=new WeakMap<Bird,string>();
 function position(b:Bird,p:Pose){
  const key=JSON.stringify(p);
  if(states.get(b)!==key){b.pose(p,0);states.set(b,key);}
 }
 function orientation(dir:[number,number]){
  const [r,h]=dir;
  camera.position.set(Math.sin(r)*Math.cos(h),Math.sin(h),Math.cos(r)*Math.cos(h));
  camera.lookAt(0,0,0);
 }
 function place(centre:T.Vector3,span:number,aspect:number){
  camera.position.multiplyScalar(8).add(centre);
  camera.top=span*.5;camera.bottom=-camera.top;camera.right=aspect*camera.top;camera.left=-camera.right;
  camera.updateProjectionMatrix();
 }
 function frame(selected:Bird[],aspect:number){
  orientation([yaw,elevation]);
  if(crop==='head'){
   const centre=selected[0].head.localToWorld(new T.Vector3(0,-.079,.213));
   place(centre,Math.max(.72,1.21/aspect),aspect);return;
  }
  if(crop==='shoulder'){
   // The same world offset is used in both panels, head position included.
   const head=selected[0].head.position;
   place(new T.Vector3(-.036,.86+head.y*.16,-.04+head.z*.16),Math.max(.95,1.70/aspect),aspect);return;
  }
  const inverse=camera.quaternion.clone().invert(),box=new T.Box3(),point=V();
  for(const b of selected){
   b.root.visible=true;b.root.updateMatrixWorld(true);
   b.root.traverseVisible(m=>{
    if(!(m instanceof T.Mesh)||m.material.isShaderMaterial)return;
    const count=m.geometry.getAttribute('position').count;
    for(let i=0;i<count;i+=count>1400?11:3){
     m.getVertexPosition(i,point);box.expandByPoint(point.applyMatrix4(m.matrixWorld).applyQuaternion(inverse));
    }
   });
  }
  const s=box.getSize(V()),cent=box.getCenter(V()).applyQuaternion(camera.quaternion);
  place(cent,Math.max(s.y*1.14,s.x*1.14/aspect),aspect);
 }
 function visible(subject:Bird){
  for(const b of birds.values())b.root.visible=b===subject;
 }
 function toggle(list:HTMLButtonElement[],key:string,value:string){
  list.forEach(elem=>elem.setAttribute('aria-pressed',String(elem.dataset[key]===value)));
 }
 function draw(){
  queued=false;
  const display=compare==='solo'?panels.slice(0,1):panels;
  const panel=main.getBoundingClientRect(),ratio=Math.min(2,devicePixelRatio||1);
  const rects=display.map(f=>f.getBoundingClientRect());
  if(rects.some(r=>!r.height||!r.width))return;
  const selected=[bird(id,'new')];
  if(compare!=='solo')selected.push(bird(id,compare));
  const n=Number(neck.value)/100;
  const p:Pose={neck:n,body:-.018,pitch:.093,upright:pose==='upright'?.86:0,wings:pose==='fan'?1:0};
  selected.forEach(b=>position(b,p));
  const width=Math.round(panel.width*ratio),height=Math.round(panel.height*ratio);
  if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
  renderer.setScissorTest(false);renderer.clear();renderer.setScissorTest(true);
  const w=Math.round(Math.min(...rects.map(r=>r.width))*ratio),h=Math.round(Math.min(...rects.map(r=>r.height))*ratio);
  frame(selected,w/h);
  rects.forEach((rect,i)=>{
   const x=Math.round((rect.left-panel.left)*ratio),y=Math.round((panel.bottom-rect.bottom)*ratio);
   renderer.setViewport(x,y,w,h);renderer.setScissor(x,y,w,h);
   visible(selected[i]);renderer.render(scene,camera);
  });
  toggle(selector,'bird',String(id));toggle(modes,'compare',compare);toggle(views,'view',view);toggle(poses,'pose',pose);
  find('number').textContent='0'+(id+1);find('newName').textContent='细节版 · '+CREST_NAMES[id];
  find('mark').textContent=marks[id];
  find('oldNumber').textContent=compare==='young'?'06':'A';
  find('oldName').textContent=compare==='young'?'年轻夜鹭 · 幼羽型':'原版 · '+CREST_NAMES[id];
  find('refNote').textContent=compare==='young'?'保留棕斑 · 无长白饰羽':'同机位、同灯光、同姿势';
  length.value=neck.value+'%';status.hidden=true;
  main.dataset.ready='true';
 }
 function request(){
  main.dataset.ready='false';
  if(!queued){queued=true;requestAnimationFrame(draw);}
 }
 function setView(key:View){
  view=key;crop=key==='head'||key==='shoulder'?key:'full';[yaw,elevation]=angles[key];request();
 }
 function setPose(key:string){
  pose=key;neck.value=key==='reach'?'100':key==='fan'?'12':'0';
  if(key==='fan')setView('back');
  else if(crop!=='full')setView('hero');
  request();
 }
 function setCompare(mode:typeof compare){
  compare=mode;right.hidden=mode==='solo';request();
 }
 selector.forEach(b=>b.addEventListener('click',()=>{id=Number(b.dataset.bird);request();}));
 views.forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view as View)));
 modes.forEach(b=>b.addEventListener('click',()=>setCompare(b.dataset.compare as typeof compare)));
 poses.forEach(b=>b.addEventListener('click',()=>setPose(b.dataset.pose!)));
 find('reset').addEventListener('click',()=>{id=0;setCompare('legacy');setPose('tuck');setView('hero');});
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
 // Deterministic stills from exactly the same renderer and lamps as the UI.
 function capture(opt:Capture){
  const b=bird(opt.bird??0,opt.variant??'new');visible(b);
  position(b,opt.pose??{neck:0,body:-.018,pitch:.093});
  renderer.setSize(opt.w,opt.h,false);renderer.setScissorTest(false);
  orientation(opt.dir);place(V().fromArray(opt.center),opt.span,opt.w/opt.h);
  renderer.render(scene,camera);
  const image=canvas.toDataURL('image/png');
  draw();return image;
 }
 Object.assign(window,{captureAdultLook:capture});
 new ResizeObserver(request).observe(main);
 window.addEventListener('resize',request);draw();
}
try{review();}catch(error){
 status.textContent='三维显示未能启动，请用支持 WebGL 2 的浏览器打开。';throw error;
}
