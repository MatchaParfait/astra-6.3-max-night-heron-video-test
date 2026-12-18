import * as T from 'three';
import {applyAdultFeatherFinish} from '../adult-feather-finish';
import {createCrownBreeze} from '../feature/crown-breeze';
import {frameReachCast} from './sequence-cast';
import {makeExpandedTerrain} from './terrain';
import {makeSwimWake} from './swim-wake';
import {RIVER_KEY} from './route';
import {altSource,altScreen,alternateShoalCamera,ALT_START,ALT_END,altLength} from './alternate-shoal-camera';
import {makeAlternateSplash} from './alternate-shoal-water';
import {makeShoalCatch} from './shoal-catch-a';
import {createGuestCut} from './guest-cut';
import {createReachSwimmer} from './swimmer';

const get=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E;
const flags=new URLSearchParams(location.search);
const shot={from:ALT_START,to:ALT_END,label:'掠水衔银',
 cue:'B 沿斜侧滑升，水花把视线交给真鱼，再留给褐羽。暂停切 A / B 对照同一原片时刻。'};
const {from,to}=shot;
const stamp=(t:number)=>{
 const hundredths=Math.round(t*100),seconds=Math.floor(hundredths/100);
 return `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}.${String(hundredths%100).padStart(2,'0')}`;
};
const stage=get('screen'),notice=get('notice'),slider=get<HTMLInputElement>('scrub'),speed=get<HTMLSelectElement>('rate');
const toggle=get<HTMLButtonElement>('play'),old=get<HTMLButtonElement>('old'),compare=get<HTMLButtonElement>('rev'),time=get('time');
document.title='沿水 · '+shot.label;
get('title').textContent=shot.label;get('span').textContent=stamp(from)+' – '+stamp(to);get('cue').textContent=shot.cue;
slider.min="0";slider.value="0";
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
 const disturbance=catchA.withWater(arrivals.effect);
 const closeContrast={value:0};
 disturbance.uniforms.altContrast=closeContrast;
 disturbance.declarations+='\nuniform float altContrast;';
 disturbance.shade+=`
   // Keep the actual signed ripple normals, timing and contact points.
   // The original close-up pigment otherwise makes dark diagram rings.
   if(altContrast>0. && aWet.w>.5){
    float rippleInk=(aLight>0.?.33:.11)*(.69+.31*smoothstep(.24,.83,bend));
    col+=vec3(.181,.209,.227)*aLight*altContrast*(rippleInk-1.);
   }`;
 const terrain=makeExpandedTerrain(scene,{detail:'art',disturbance});
 catchA.trial='a3';catchA.enabled=true;
 catchA.mouthSafe=true;
 let revised=true,playing=false,queued=false;
 let at=0,wall=0,anchor=0,multiplier=1,source:number=from;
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
 const fry=actors.fry!,juvenile=actors.sites[actors.sites.length-1];
 const splash=makeAlternateSplash(scene,fry);
 let water={particles:0,veils:0};
 function sceneAt(s:number,paint:boolean){
   const t=source=altSource(s,revised);
   breeze.restore();actors.pose(t);
   const physics=actors.physicalTime(t);
   breeze.apply(physics,1);swimmer.apply(physics,true,1);guests.pose(t,true);terrain.update(physics);
   const c=alternateShoalCamera(s,revised,fry.impact);
   closeContrast.value=revised?T.MathUtils.smootherstep(t,51.45,52.08)*(1-T.MathUtils.smootherstep(t,52.82,53.43)):0;
   water=splash.apply(t,revised&&!flags.has('bare'));
   cam.position.set(...c.eye);cam.lookAt(v(...c.aim));cam.rotateX(c.recoil.pitch);cam.rotateZ(c.recoil.roll);
   cam.fov=c.fov;cam.near=c.near;cam.updateProjectionMatrix();cam.updateMatrixWorld();
   key.target.position.set(c.lightAim[0],.31,c.lightAim[2]);key.position.copy(key.target.position).add(direction);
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
   const fish=fry.holder;
   const tip=fry.lower(source).clone().project(cam).toArray();
   const eff=points?splash.beads.filter(o=>o.visible).map(o=>o.position.clone().project(cam).toArray()):[];
   return {at,source,revised,length:altLength(revised),water,near:cam.near,variant:catchA.trial,playing,entry:fry.entry,exit:fry.exit,
     fish:fish.visible?fish.position.clone().project(cam).toArray():null,held:fish.visible?fish.position.toArray():null,
     surface:fry.impact.clone().project(cam).toArray(),tip,particles:eff,
     physics:actors.physicalTime(source),cast,contact:actors.contact.toArray(),
     eye:cam.position.toArray(),view:cam.matrixWorld.elements.slice(),fov:cam.fov};

 }
 function ui(){
   old.setAttribute('aria-pressed',String(!revised));compare.setAttribute('aria-pressed',String(revised));
   const end=altLength(revised);
   toggle.textContent=playing?'暂停':at>=end?'重播':'播放';
   time.textContent=stamp(at).slice(3)+' / '+stamp(end).slice(3);
   slider.max=String(end);slider.value=String(at);
   get('source-time').textContent='原片 '+stamp(altSource(at,revised))+'  ·  无声试镜';
 }
 function filmTime(ms:number){return Math.min(altLength(revised),anchor+Math.max(0,ms-wall)*multiplier/1000);}
 function render(ms:number){
   queued=false;
   if(playing){at=filmTime(ms);if(at>=altLength(revised))playing=false;}
   sceneAt(at,!flags.has('pose-only'));ui();
   if(playing)request();
 }
 function request(){if(!queued){queued=true;requestAnimationFrame(render);}}
 function run(t:number){playing=true;anchor=at=t;wall=performance.now();ui();request();}
 toggle.onclick=()=>{if(playing){playing=false;ui();request();}else run(at>=altLength(revised)?0:at);};
 get('replay').onclick=()=>run(0);
 get('highlight').onclick=()=>{revised=true;run(4.86);};
 for(const [id,t] of [['mark',52.62],['hit',fry.entry],
  ['bead',fry.exit+.065],['toss',53.63]] as const){
   get(id).onclick=()=>{playing=false;at=altScreen(t,revised);ui();request();};
 }
 function choose(retimed:boolean){
   if(retimed===revised)return;
   playing=false;
   at=altScreen(altSource(at,revised),retimed);revised=retimed;ui();request();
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
 screenAt:altScreen,sourceAt:altSource,sample:(t:number,b:boolean,draw=true)=>{
   // Audit accepts presentation time. For equal action use screenAt(original,revised).
   revised=b;playing=false;at=T.MathUtils.clamp(t,0,altLength(revised));
   sceneAt(at,draw);ui();return read(true);
 },shot};
 notice.hidden=true;stage.dataset.ready='true';ui();request();
}catch(err){
 notice.hidden=false;notice.textContent='本地播放需要 WebGL 2，请换用支持它的浏览器。';console.error(err);
}
