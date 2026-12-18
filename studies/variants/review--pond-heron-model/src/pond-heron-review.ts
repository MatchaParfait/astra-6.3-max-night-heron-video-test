import * as T from 'three';
import {makeDetailedHeron} from './bird';
import {applyAdultFeatherFinish} from './adult-feather-finish';
import {makePondHeron,type PondHeadProfile} from './pond-heron';
import {RIVER_KEY} from './reach/route';

const {sin,cos}=Math;
const by=<E extends HTMLElement>(id:string)=>document.getElementById(id) as E;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const stage=by('screen'),notice=by('notice');
const slider=by<HTMLInputElement>('neck'),length=by<HTMLOutputElement>('neck-value');
const nav=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-view]'));
const angles={side:[-1.422,.088],front:[0,.051],rear:[-2.282,.341],head:[-1.225,.121],profile:[-Math.PI/2,.032],oblique:[-.634,.103]} as const;
type View=keyof typeof angles;
try {
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-2,2,1,-1,.024,80);
 scene.background=new T.Color(0xc1c9bf);
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
 renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const hemi=new T.HemisphereLight(0xe3edf6,0x8c8278,1.42),key=new T.DirectionalLight(0xfff0de,2.80),
  rim=new T.DirectionalLight(0xc6e2ff,2.25),eye=new T.DirectionalLight(0xffedcf,.48);
 scene.add(hemi,key,key.target,rim,eye);
 key.castShadow=true;
 Object.assign(key.shadow.camera,{left:-2.55,right:2.55,top:2.7,bottom:-2.34,near:.10,far:15});
 key.shadow.camera.updateProjectionMatrix();
 key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.011;key.shadow.bias=-.00012;
 rim.position.set(2,4,-3);eye.position.set(-4,.5,-1.5);key.target.position.set(0,.69,0);
 const floor=new T.Mesh(new T.PlaneGeometry(160,160),new T.ShadowMaterial({color:0x2e4642,opacity:.290,depthWrite:false}));
 floor.name='Shared model study ground';floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;floor.position.y=-.007;
 scene.add(floor);
 let pond=makePondHeron(scene,'reference');
 const candidates=new Map<PondHeadProfile,ReturnType<typeof makePondHeron>>([[pond.profile,pond]]);
 const heron=makeDetailedHeron(scene,v(),0,1,0);
 heron.root.name='夜鹭 · 已选细羽微光';
 applyAdultFeatherFinish(heron.root);
 heron.root.traverse(o=>{
  if(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial){o.castShadow=true;o.receiveShadow=true;}
 });
 const r33=heron.root.getObjectByName('Continuous folded throat, crown, back & wedge');
 if(!(r33 instanceof T.Mesh))throw Error('Missing approved heron mantle');
 const rootedClaw=(b:T.Object3D)=>{
  const box=new T.Box3();
  b.updateMatrixWorld(true);
  b.traverse(o=>{
   if(o instanceof T.Mesh&&!(o.material instanceof T.ShaderMaterial))box.expandByObject(o,true);
  });
  return box.min.y;
 };
 function oldPose(){
  heron.pose({upright:.55,neck:.065,pitch:.082,puff:.012},0);
  heron.root.updateMatrixWorld(true);
 }
 function niteTail(){
  // First caudal rib of the existing reference. No crest, leg or bounds.
  return r33!.localToWorld(v().fromBufferAttribute((r33 as T.Mesh).geometry.getAttribute('position'),0));
 }
 oldPose();
 const heronLen=heron.billWorld().distanceTo(niteTail()),cm=62/heronLen;
 heron.anchor.y-=rootedClaw(heron.root);
 oldPose();
 function calibrate(model:ReturnType<typeof makePondHeron>){
  const raw=model.billWorld().distanceTo(model.tailWorld());
  model.root.scale.setScalar((47/62)*heronLen/raw);model.root.updateMatrixWorld(true);
  model.root.position.y-=rootedClaw(model.root);model.study(0);
 }
 calibrate(pond);
 const profileButtons=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-head]'));
 const pick=(profile:PondHeadProfile)=>{
  let model=candidates.get(profile);
  if(!model){
   model=makePondHeron(scene,profile);calibrate(model);candidates.set(profile,model);
  }
  pond.root.visible=false;pond=model;
  latest=-1;request();
 };
 profileButtons.forEach(b=>b.onclick=()=>pick(b.dataset.head as PondHeadProfile));

 const cvs=renderer.domElement;stage.prepend(cvs);
 cvs.setAttribute('aria-label','拖动旋转，滚轮缩放；两侧用同一机位和标尺');
 cvs.setAttribute('tabindex','0');
 let [yaw,elev]:[number,number]=[...angles.side];let zoom=1,ver=0,queued=false,mode:'compare'|'solo'='compare',
  preset:View|'free'='side',lit:'studio'|'river'='studio',s=0,head=false,stack=false,debugRects:number[][]=[];

 const PI2=2*Math.PI;
 const SMALL=.72,MAX=2.60;
 function setLight(m:'studio'|'river'){
  lit=m;
  if(m==='studio'){
   hemi.color.set(0xe3edf6);hemi.groundColor.set(0x8c8278);hemi.intensity=1.42;
   key.color.set(0xfff0de);key.intensity=2.80;key.position.set(-3.2,5.7,3.5);
   rim.intensity=1.85;eye.intensity=.48;renderer.toneMappingExposure=1.12;
  }else{
   hemi.color.set(0xdce9f3);hemi.groundColor.set(0x6e6756);hemi.intensity=1.07;
   key.color.set(0xffdfb4);key.intensity=2.92;key.position.copy(key.target.position).addScaledVector(v(...RIVER_KEY),5.2);
   rim.intensity=eye.intensity=0;renderer.toneMappingExposure=1.10;
  }
  by('light').textContent=m==='studio'?'切到宽河段灯光':'切到中性灯光';
  by('light').setAttribute('aria-pressed',String(m==='river'));request();
 }
 function setView(k:View){
  preset=k;
  [yaw,elev]=angles[k];
  head=k==='head'||k==='profile'||k==='oblique';zoom=head?1.29:1;
  if(head&&mode!=='solo')setMode('solo',false);
  request();
 }
 function setMode(m:'solo'|'compare',reset=true){
  mode=m;stage.dataset.mode=m;
  slider.disabled=m!=='solo';
  slider.setAttribute('aria-disabled',String(m!=='solo'));
  by('solo').setAttribute('aria-pressed',String(m==='solo'));
  by('pair').setAttribute('aria-pressed',String(m==='compare'));
  if(m==='compare'){s=0;slider.value='0';}
  if(reset)setView('side');else request();
 }
 function axes(a:number){
  const root=pond.root.position;
  const center=head?pond.skull.getWorldPosition(v()).add(v(0,-.038,.175)):
    mode==='solo'?v(0,root.y+.84,.08):v(0,.824,.10);
  const hb=(head?Math.max(.69,1.05/a):mode==='solo'?Math.max(1.73,2.17/a):Math.max(2.18,2.12/a))/zoom;
  camera.position.copy(center).addScaledVector(v(sin(yaw)*cos(elev),sin(elev),cos(yaw)*cos(elev)),7.2);
  camera.lookAt(center);
  camera.left=-hb*a*.5;camera.right=-camera.left;
  camera.top=hb*.5;camera.bottom=-camera.top;
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
 }
 let latest=-1;
 function show(){
  queued=false;
  const W=stage.clientWidth,H=stage.clientHeight;
  if(W<=0||H<=0)return;
  stack=W<610;
  stage.dataset.stack=String(stack);
  if(latest!==s){pond.study(s);latest=s;}
  const pixels=Math.min(2.45,2560/W),rw=Math.floor(pixels*W/2)*2,rh=Math.floor(pixels*H/2)*2;
  if(rw===0||rh===0)return;
  if(cvs.width!==rw||cvs.height!==rh)renderer.setSize(rw,rh,false);
  const pw=mode==='compare'&&!stack?rw/2:rw,ph=mode==='compare'&&stack?rh/2:rh;
  const panes=mode==='compare'?[[0,stack?ph:0],[stack?0:pw,0]]:[[0,0]];
  renderer.setScissorTest(false);renderer.clear();renderer.setScissorTest(true);
  axes(pw/ph);
  debugRects=[];
  panes.forEach(([x,y],i)=>{
   pond.root.visible=i===0;heron.root.visible=i===1;
   renderer.setViewport(x,y,pw,ph);renderer.setScissor(x,y,pw,ph);
   renderer.render(scene,camera);debugRects.push([x,y,pw,ph]);
  });
  nav.forEach(o=>o.setAttribute('aria-pressed',String(o.dataset.view===preset)));
  profileButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.head===pond.profile)));
  by('current-head').textContent=pond.profile==='reference'?'修订头形':'原版头形';
  length.value=String(Math.round(100*s))+'%';
  notice.textContent='';by('refnote').textContent=lit==='studio'?'中性灯光':'宽河段灯色';
  stage.dataset.ready=String(++ver);
 }
 function request(){if(!queued){queued=true;requestAnimationFrame(show);}}
 nav.forEach(o=>o.onclick=()=>setView(o.dataset.view as View));
 by('pair').onclick=()=>setMode('compare');by('solo').onclick=()=>setMode('solo');
 by('light').onclick=()=>setLight(lit==='studio'?'river':'studio');
 by('reset').onclick=()=>{s=0;slider.value='0';pick('reference');setLight('studio');setMode('compare');};
 slider.oninput=()=>{s=Number(slider.value)/100;request();};
 let pointer=-1,x=0,y=0;
 cvs.addEventListener('pointerdown',e=>{if(pointer<0&&e.button===0){
  pointer=e.pointerId;x=e.clientX;y=e.clientY;cvs.setPointerCapture(pointer);
 }});
 cvs.addEventListener('pointermove',e=>{if(e.pointerId===pointer){
  yaw=(yaw+(e.clientX-x)*.010)%PI2;
  elev=T.MathUtils.clamp(elev+(e.clientY-y)*.008,-.195,1.32);
  x=e.clientX;y=e.clientY;preset='free';request();
 }});
 const release=(e:PointerEvent)=>{if(e.pointerId===pointer)pointer=-1;};
 cvs.addEventListener('pointerup',release);cvs.addEventListener('pointercancel',release);
 cvs.addEventListener('lostpointercapture',release);
 cvs.addEventListener('wheel',e=>{
  e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-.0012*e.deltaY),SMALL,MAX);request();
 },{passive:false});
 cvs.addEventListener('keydown',e=>{
  const step=e.shiftKey?.20:.08;
  if(e.key==='ArrowLeft')yaw-=step;
  else if(e.key==='ArrowRight')yaw+=step;
  else if(e.key==='ArrowUp')elev=Math.min(1.32,elev+step);
  else if(e.key==='ArrowDown')elev=Math.max(-.195,elev-step);
  else if(e.key==='-'||e.key==='+')zoom=T.MathUtils.clamp(zoom*(e.key==='+'?1.1:1/1.1),SMALL,MAX);
  else return;
  e.preventDefault();preset='free';request();
 });
 if(location.search.includes('audit')){
  Object.assign(window,{pondAudit:{probe:()=>{
   const cs=(root:T.Object3D,exclude:RegExp)=>{
    const w=v();const box=new T.Box3();let vertices=0;
    root.traverse(o=>{
     if(!(o instanceof T.Mesh)||o.material instanceof T.ShaderMaterial||exclude.test(o.name))return;
     const a=o.geometry.getAttribute('position');
     vertices+=a.count;
     for(let i=0;i<a.count;i++){
      o.getVertexPosition(i,w);box.expandByPoint(w.applyMatrix4(o.matrixWorld));
     }
    });
    return {box:box.getSize(v()).toArray(),feet:box.min.y,vertices};
   };
   const k=pond.billWorld().distanceTo(pond.tailWorld());
   // Exact local vertex bytes for all non-head meshes and the lower hull.
   // Only the latter is partly a head mesh. This is not a screen heuristic.
   const hashes:Record<string,number>={};
   pond.root.traverse(o=>{
    if(!(o instanceof T.Mesh)||o.name.includes('nape vanes'))return;
    for(let a=o.parent;a;a=a.parent)if(a===pond.skull)return;
    const a=o.geometry.getAttribute('position').array;
    // Ribs 12–14 include the smooth interpolation into the lower nape.
    // Everything up to rib 12, and all limbs/wings, is exact.
    const n=o===pond.coat ? 12*8*117*3 : a.length;
    const bits=new Uint32Array(a.buffer,a.byteOffset,n);
    let h=hashes[o.name]??2166136261;
    for(let i=0;i<bits.length;i++)h=Math.imul(h^bits[i],16777619)>>>0;
    for(const c of JSON.stringify([o.position.toArray(),o.quaternion.toArray(),o.scale.toArray()]))
      h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;
    hashes[o.name]=h;
   });
   const surface=pond.coat.geometry.getAttribute('position');
   let peak=[0,-Infinity,0];
   for(let i=14*8;i<=21*8;i++){
    const j=i*117+58,h=surface.getY(j);
    if(h>peak[1])peak=[i/8,h,surface.getZ(j)];
   }
   return {light:lit,mode,preset,s,yaw,elev,zoom,profile:pond.profile,hashes,peak,
     view:debugRects,lens:camera.projectionMatrix.toArray(),
     ruler:{cm,ref:heronLen,pond:k,lengthCM:k*cm,fraction:k/heronLen},
     a:cs(pond.root,/$a/),b:cs(heron.root,/$a/),vanes:pond.vanes};
  }}});
 }
 setLight('studio');setMode('compare');new ResizeObserver(request).observe(stage);
}catch(error){
 notice.textContent='这个预览需要支持 WebGL 2 的浏览器。';
 console.error(error);
}
