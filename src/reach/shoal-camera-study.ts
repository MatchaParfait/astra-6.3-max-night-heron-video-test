import * as T from 'three';
import {applyAdultFeatherFinish} from '../adult-feather-finish';
import {createCrownBreeze} from '../feature/crown-breeze';
import {frameReachCast} from './sequence-cast';
import {makeExpandedTerrain} from './terrain';
import {makeSwimWake} from './swim-wake';
import {RIVER_KEY} from './route';
import {SHOAL_WINDOW,SHOAL_CUES,shoalCameraAt,shoalScreenAt,shoalSourceAt} from './shoal-camera';
import {makeShoalCatch} from './shoal-catch-a';
import {createGuestCut} from './guest-cut';
import {createReachSwimmer} from './swimmer';

const get=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E;
const flags=new URLSearchParams(location.search);
const safe=document.querySelector('main')?.dataset.trial==='safe';
const shot={from:SHOAL_WINDOW[0],to:SHOAL_WINDOW[1],label:'褐羽 · 贴水捕鱼',
 cue:'两版是同一个抓鱼动作。B 只在击水至抬出水的一瞬稍慢，换夹和吞咽仍为原速。暂停切镜，可看同一原片动作。'};
const {from,to}=shot;
const stamp=(t:number)=>{
 const hundredths=Math.round(t*100),seconds=Math.floor(hundredths/100);
 return `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}.${String(hundredths%100).padStart(2,'0')}`;
};
const stage=get('screen'),notice=get('notice'),slider=get<HTMLInputElement>('scrub'),speed=get<HTMLSelectElement>('rate');
const toggle=get<HTMLButtonElement>('play'),old=get<HTMLButtonElement>('old'),compare=get<HTMLButtonElement>('rev'),time=get('time');
document.title='沿水 · '+shot.label;
get('title').textContent=shot.label;get('span').textContent=stamp(from)+' – '+stamp(to);get('cue').textContent=shot.cue;
slider.min=String(from);slider.max=String(to);slider.value=String(from);
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(39,16/9,.06,250);

try{
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
 stage.append(renderer.domElement);
 renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.10;renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const key=new T.DirectionalLight(0xffdfb4,2.92);
 key.castShadow=true;key.shadow.mapSize.set(3072,2048);
 Object.assign(key.shadow.camera,{left:-12,right:12,top:10,bottom:-10,near:.10,far:88});
 key.shadow.normalBias=.013;key.shadow.bias=-.00011;key.shadow.camera.updateProjectionMatrix();
 scene.add(key,key.target,new T.HemisphereLight(0xdce9f3,0x6e6756,1.07));
 scene.fog=new T.Fog(0x879198,23,115);
 const direction=v(...RIVER_KEY).normalize().multiplyScalar(30);
 const wake=makeSwimWake(),arrivals=createGuestCut(wake.effect,true),catchA=makeShoalCatch();
 const terrain=makeExpandedTerrain(scene,{detail:'art',disturbance:catchA.withWater(arrivals.effect)});
 catchA.trial='a3';catchA.enabled=true;
 if(safe){
  if(!('mouthSafe' in catchA))throw Error('Pass the verified mouth-clearance revision, not the animation stand-in');
  catchA.mouthSafe=true;
 }
 let revised=true,playing=false,queued=false;
 let at:number=from,wall=0,anchor:number=from,multiplier=1,source:number=from;
 const actors=frameReachCast(scene,terrain.groundY,terrain.footingY,true,applyAdultFeatherFinish,
  {waiting:true,shoal:true,hook:true,heart:true,juvenile:true,catchA});
 const breeze=createCrownBreeze(actors.sites);
 const swimmer=createReachSwimmer(scene,wake,applyAdultFeatherFinish),guests=arrivals.place(scene,terrain.solids);
 const audit=actors.sites.map(bird=>{
   const g=bird.head.parent!;
   const feet=g.children.filter(o=>o instanceof T.Group&&o.children.length===8&&o.children.every(x=>x instanceof T.Mesh));
   const coat=g.getObjectByName('Continuous folded throat, crown, back & wedge') as T.Mesh;
   const wingPivots=g.children[0].children[0]?.children.map(n=>n.children[0])??[];
   const held=bird.head.children.find(n=>n instanceof T.Group&&n.children.length===5);
   return {bird,feet,coat,wingPivots,held};
 });
 function sceneAt(screenTime:number,paint:boolean){
   const c=shoalCameraAt(screenTime,revised),{recoil,source:t}=c;
   source=t;
   cam.position.set(...c.eye);cam.lookAt(v(...c.aim));cam.rotateX(recoil.pitch);cam.rotateZ(recoil.roll);
   cam.fov=c.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();
   key.target.position.set(c.lightAim[0],.31,c.lightAim[2]);key.position.copy(key.target.position).add(direction);
   breeze.restore();actors.pose(t);
   const physics=actors.physicalTime(t);
   breeze.apply(physics,1);swimmer.apply(physics,true,1);guests.pose(t,true);terrain.update(physics);
   if(paint)renderer.render(scene,cam);
 }
 function read(points=false){
   const cast=audit.map(({bird,feet,coat,wingPivots,held})=>{
     bird.root.updateMatrixWorld(true);
     const bill=bird.billWorld(),head=bird.head.getWorldPosition(v());
     const tip=bill.clone().project(cam);
     const positions=coat.geometry.getAttribute('position');
     const collar=points?[30,53,72].map(r=>v().fromBufferAttribute(positions,r*89).applyMatrix4(coat.matrixWorld).toArray()):[];
     return {
       site:bird.root.name,root:bird.root.matrixWorld.elements.slice(),
       head:bird.head.matrixWorld.elements.slice(),headNdc:head.clone().project(cam).toArray(),
       bill:bill.toArray(),tip:tip.toArray(),
       feet:feet.map(f=>f.matrixWorld.elements.slice()),
       fish:held?.visible?held.matrixWorld.elements.slice():null,
       wing:wingPivots.map(x=>x.matrixWorld.elements.slice()),
       collar,
     };
   });
   const fry=actors.fry!;
   return {at,source,revised,variant:catchA.trial,playing,entry:fry.entry,exit:fry.exit,held:fry.holder.visible?fry.holder.position.toArray():null,physics:actors.physicalTime(source),cast,contact:actors.contact.toArray(),
     eye:cam.position.toArray(),view:cam.matrixWorld.elements.slice(),fov:cam.fov};
 }
 function ui(){
   old.setAttribute('aria-pressed',String(!revised));compare.setAttribute('aria-pressed',String(revised));
   toggle.textContent=playing?'暂停':at>=to?'重播':'播放';
   time.textContent=stamp(at-from).slice(3)+' / 10.00';slider.value=String(at);
   get('source-time').textContent='原片 '+stamp(shoalSourceAt(at,revised));
 }
 function filmTime(ms:number){return Math.min(to,anchor+Math.max(0,ms-wall)*multiplier/1000);}
 function render(ms:number){
   queued=false;
   if(playing){at=filmTime(ms);if(at>=to)playing=false;}
   sceneAt(at,!flags.has('pose-only'));ui();
   if(playing)request();
 }
 function request(){if(!queued){queued=true;requestAnimationFrame(render);}}
 function run(t:number){playing=true;anchor=at=t;wall=performance.now();ui();request();}
 toggle.onclick=()=>{if(playing){at=filmTime(performance.now());playing=false;ui();request();}else run(at>=to?from:at);};
 get('replay').onclick=()=>run(from);
 for(const [id,t] of [['mark',SHOAL_CUES.grip],['hit',SHOAL_CUES.bite],['toss',SHOAL_CUES.fold]] as const){
   get(id).onclick=()=>{playing=false;at=shoalScreenAt(t,revised);ui();request();};
 }
 function choose(retimed:boolean){
   if(retimed===revised)return;
   if(playing){at=filmTime(performance.now());playing=false;}
   at=shoalScreenAt(shoalSourceAt(at,revised),retimed);revised=retimed;ui();request();
 }
 old.onclick=()=>choose(false);
 compare.onclick=()=>choose(true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){playing=false;ui();}});
 slider.oninput=()=>{playing=false;at=Number(slider.value);ui();request();};
 speed.onchange=()=>{
   if(playing){anchor=at=filmTime(performance.now());wall=performance.now();}
   multiplier=Number(speed.value);
 };
 new ResizeObserver(()=>{
   const w=Math.max(1,stage.clientWidth),buffer=flags.has('review')?w:Math.min(2560,w*2.40);
   const cells=Math.max(1,Math.floor(buffer/16));
   renderer.setPixelRatio(1);renderer.setSize(cells*16,cells*9,false);
   request();
 }).observe(stage);
 if(flags.has('audit'))(window as unknown as {shoalMovie:unknown}).shoalMovie={read,project:(points:number[][])=>points.map(c=>new T.Vector3(...c).project(cam).toArray()),
 screenAt:shoalScreenAt,sourceAt:shoalSourceAt,sample:(t:number,b:boolean,draw=true)=>{
   // Audit accepts presentation time. For equal action use screenAt(original,revised).
   revised=b;playing=false;at=T.MathUtils.clamp(t,from,to);
   sceneAt(at,draw);ui();return read(true);
 },shot};
 notice.hidden=true;stage.dataset.ready='true';ui();request();
}catch(err){
 notice.hidden=false;notice.textContent='本地播放需要 WebGL 2，请换用支持它的浏览器。';console.error(err);
}
