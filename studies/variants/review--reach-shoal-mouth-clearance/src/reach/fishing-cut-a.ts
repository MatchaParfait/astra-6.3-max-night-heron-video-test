import * as T from 'three';
import {applyAdultFeatherFinish} from '../adult-feather-finish';
import {createCrownBreeze} from '../feature/crown-breeze';
import {frameReachCast} from './sequence-cast';
import {makeExpandedTerrain} from './terrain';
import {makeSwimWake} from './swim-wake';
import {reachCameraAt,reachRecoil,RIVER_KEY} from './route';
import {makeShoalCatch} from './shoal-catch-a';
import {createGuestCut} from './guest-cut';
import {createReachSwimmer} from './swimmer';

const get=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E;
const flags=new URLSearchParams(location.search);
const study=document.querySelector("main")?.dataset.trial;
const mouth=study==='mouth-safe';
const a3=mouth||study==='a3';
const shot={from:46.80,to:56.80,label:'褐羽 · 浅滩捕鱼',tip:52.79,
 cue:mouth?'看片点 00:53.49–54.23。按两版按钮可在同一画面判断鱼有没有穿过喙面。':a3?'00:52.79 比鱼的大小，00:53.5–54.7 看转鱼、再夹和吞咽。暂停后，两版可在同一帧切换。':
 '00:52.10 入水，00:52.79 看鱼尾，00:53.8 抬喙。暂停后可在同一帧切换。'};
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
 let revised=true,playing=false,queued=false;
 let at:number=from,wall=0,anchor:number=from,multiplier=1;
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
 function sceneAt(t:number,paint:boolean,crop:boolean|"side"=false){
   const c=reachCameraAt(t),recoil=reachRecoil(t);
   cam.position.set(...c.eye);cam.lookAt(v(...c.aim));cam.rotateX(recoil.pitch);cam.rotateZ(recoil.roll);
   cam.clearViewOffset();cam.fov=c.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();
   key.target.position.set(c.aim[0],.31,c.aim[2]);key.position.copy(key.target.position).add(direction);
   catchA.trial=mouth||(a3&&revised)?'a3':'a2';
   catchA.mouthSafe=mouth&&revised;
   catchA.enabled=a3||revised;breeze.restore();actors.pose(t);
   const physics=actors.physicalTime(t);
   breeze.apply(physics,1);swimmer.apply(physics,true,1);guests.pose(t,true);terrain.update(physics);
   if(crop){
     const heron=actors.sites.at(-1)!;
     const anchor=heron.head.localToWorld(v(0,-.08,.37));
     if(crop==='side'){
      const arm=cam.position.clone().sub(anchor).applyAxisAngle(v(0,1,0),-.47);
      cam.position.copy(anchor).add(arm);cam.lookAt(anchor);cam.updateMatrixWorld();
     }
     const tongue=anchor.project(cam);
     const sw=480,sh=270,full=1600,high=900;
     const xx=T.MathUtils.clamp((tongue.x+1)*full*.5-sw*.5,0,full-sw);
     const yy=T.MathUtils.clamp((1-tongue.y)*high*.5-sh*.5,0,high-sh);
     cam.setViewOffset(full,high,Math.round(xx),Math.round(yy),sw,sh);
   }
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
   return {at,revised,variant:mouth?(catchA.mouthSafe?'mouth-safe':'a3b'):catchA.trial,playing,entry:fry.entry,exit:fry.exit,held:fry.holder.visible?fry.holder.position.toArray():null,physics:actors.physicalTime(at),cast,contact:actors.contact.toArray(),
     eye:cam.position.toArray(),view:cam.matrixWorld.elements.slice(),fov:cam.fov};
 }
 function ui(){
   old.setAttribute('aria-pressed',String(!revised));compare.setAttribute('aria-pressed',String(revised));
   toggle.textContent=playing?'暂停':at>=to?'重播':'播放';
   time.textContent=stamp(at);slider.value=String(at);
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
 for(const [id,t] of [['mark',shot.tip],['hit',52.2],['toss',a3?53.5:53.84]] as const){
   get(id).onclick=()=>{playing=false;at=t;ui();request();};
 }
 old.onclick=()=>{revised=false;ui();request();};
 compare.onclick=()=>{revised=true;ui();request();};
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
 if(flags.has('audit'))(window as unknown as {fishingCut:unknown}).fishingCut={read,sample:(t:number,b:boolean,draw=true,crop:boolean|"side"=false)=>{
   // The timing reader stays in the short excerpt, even in audit mode.
   revised=b;playing=false;at=T.MathUtils.clamp(t,from,to);
   sceneAt(at,draw,crop);ui();return read(true);
 },shot};
 notice.hidden=true;stage.dataset.ready='true';ui();request();
}catch(err){
 notice.hidden=false;notice.textContent='本地播放需要 WebGL 2，请换用支持它的浏览器。';console.error(err);
}
