import * as T from 'three';
import {applyAdultFeatherFinish} from '../adult-feather-finish';
import {createCrownBreeze} from '../feature/crown-breeze';
import {frameReachCast} from './sequence-cast';
import {makeExpandedTerrain} from './terrain';
import {makeSwimWake} from './swim-wake';
import {RIVER_KEY} from './route';
import {MACRO_START,SOURCE_END,MACRO_ANCHORS} from './shoal-macro-camera';
import {longSource,longScreen,LONG_DURATION} from './shoal-long-camera';
import {eyeCamera} from './shoal-eye-camera';
import {handoffCamera,HANDOFF_VIEW} from './shoal-handoff-camera';
import {makeLiftSpray} from './shoal-lift-spray';
import {makeSplashCluster} from './shoal-splash-cluster';
import {makeMacroDrop} from './shoal-macro-drop';
import {makeMacroOptics,supportDrops} from './shoal-macro-optics';
import {makeShoalCatch} from './shoal-catch-a';
import {createGuestCut} from './guest-cut';
import {createReachSwimmer} from './swimmer';

const get=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E;
const flags=new URLSearchParams(location.search);
const shot={from:MACRO_START,to:SOURCE_END,label:'水滴到鸟眼 · 连贯转焦',
 cue:'A 是上一版；B 在掠过水滴时就开始退距，让焦点经过夹鱼的喙，再落到眼睛。'};
const {from,to}=shot;
const length=(_long:boolean)=>LONG_DURATION;
const sourceAt=(s:number,_long:boolean)=>longSource(s);
const screenAt=(t:number,_long:boolean)=>longScreen(t);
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
 // At normal distance the narrow far-bank ripple is an accent. At a
 // working distance smaller than its wavelength that same contrast
 // would burn a black ring into the river. Leave its real displacement,
 // location and ten contact times untouched; only soften its pigment.
 const disturbance=catchA.withWater(arrivals.effect),closeWater={value:0};
 disturbance.uniforms.uNearRipple=closeWater;
 disturbance.declarations+='\nuniform float uNearRipple;';
 disturbance.shade+=`
    if(uNearRipple>0. && aWet.w>.5){
      float breakUp=.38+.62*smoothstep(.23,.82,n(xz*28.+bend+wind*.2));
      float shadeA=(aLight>0.?.21:.086)*breakUp;
      col+=vec3(.181,.209,.227)*aLight*uNearRipple*(shadeA-1.);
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
 const splash=makeSplashCluster(fry);scene.add(splash.root);
 const drop=makeMacroDrop(fry);
 const rising=makeLiftSpray(fry,actors.pose);
 const lens=makeMacroOptics(renderer,scene,drop,splash.root,rising);
 const detailDrops=supportDrops(fry.drops,direction);
 let cameraAudit:{aim:readonly number[];focus:number|null;rack:number|null;az:number|null;flight:number;cue:number;slide:number;eyeWeight:number;eyeBlend:number;rail:number;look:number;ontoGrip:number;lift:number[];eyeNdc:number[]};
 function sceneAt(s:number,paint:boolean){
   const t=source=sourceAt(s,revised);
   breeze.restore();actors.pose(t);
   const physics=actors.physicalTime(t);
   breeze.apply(physics,1);swimmer.apply(physics,true,1);guests.pose(t,true);terrain.update(physics);
   const head=juvenile.head.getWorldPosition(v()),eye=juvenile.head.children[3].getWorldPosition(v());
   const marks={water:fry.lift,eye,head,fish:fry.holder.position,fishVisible:fry.holder.visible};
   const cluster=rising.focusAt(t),mark={...marks,cluster};
   const droplets=rising.audit(t);
   const transition=revised?handoffCamera(s,{...mark,grip:fry.jawPoint(t)},droplets):null;
   const c=transition??eyeCamera(s,mark,droplets);
   drop.apply(t,false);
   detailDrops(true);
   splash.apply(t,1);
   const cue=c.cue;
   const riseWeight=T.MathUtils.smootherstep(cue,5.674,6.03)*(1-T.MathUtils.smootherstep(cue,7.35,7.89));
   rising.apply(t,riseWeight);
   closeWater.value=.46*T.MathUtils.smootherstep(t,52.24,52.34)*(1-T.MathUtils.smootherstep(t,52.50,52.78));
   cam.position.set(...c.eye);cam.lookAt(v(...c.aim));cam.rotateX(c.recoil.pitch);cam.rotateZ(c.recoil.roll);
   cam.fov=c.fov;cam.near=c.near;cam.updateProjectionMatrix();cam.updateMatrixWorld();
   key.target.position.set(c.lightAim[0],.31,c.lightAim[2]);key.position.copy(key.target.position).add(direction);
   cameraAudit={aim:c.aim,focus:c.focus,rack:c.rack,az:c.viewAz,flight:c.flight,cue,slide:c.slide,eyeWeight:c.eyeWeight,eyeBlend:c.eyeBlend,rail:transition?.rail??c.eyeBlend,look:transition?.look??c.eyeBlend,ontoGrip:transition?.ontoGrip??c.eyeWeight,lift:cluster.toArray(),
    eyeNdc:eye.project(cam).toArray()};
   if(paint)lens.draw(cam,c.aperture,c.focus);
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
   const bead=drop.sample(source);
   return {at,source,revised,length:length(revised),bead:bead.center.toArray(),beadNdc:bead.center.project(cam).toArray(),macro:drop.mesh.visible,
     oldBead:fry.drops[5].visible,near:cam.near,variant:catchA.trial,playing,entry:fry.entry,exit:fry.exit,held:fry.holder.visible?fry.holder.position.toArray():null,physics:actors.physicalTime(source),cast,contact:actors.contact.toArray(),
     camera:cameraAudit,splash:splash.audit(source),lift:rising.audit(source),eye:cam.position.toArray(),view:cam.matrixWorld.elements.slice(),fov:cam.fov};
 }
 function ui(){
   old.setAttribute('aria-pressed',String(!revised));compare.setAttribute('aria-pressed',String(revised));
   const end=length(revised);
   toggle.textContent=playing?'暂停':at>=end?'重播':'播放';
   time.textContent=stamp(at).slice(3)+' / '+stamp(end).slice(3);
   slider.max=String(end);slider.value=String(at);
   get('source-time').textContent='原片 '+stamp(sourceAt(at,revised))+'  ·  无声试镜';
 }
 function filmTime(ms:number){return Math.min(length(revised),anchor+Math.max(0,ms-wall)*multiplier/1000);}
 function render(ms:number){
   queued=false;
   if(playing){at=filmTime(ms);if(at>=length(revised))playing=false;}
   sceneAt(at,!flags.has('pose-only'));ui();
   if(playing)request();
 }
 function request(){if(!queued){queued=true;requestAnimationFrame(render);}}
 function run(t:number){playing=true;anchor=at=t;wall=performance.now();ui();request();}
 toggle.onclick=()=>{if(playing){playing=false;ui();request();}else run(at>=length(revised)?0:at);};
 get('replay').onclick=()=>run(0);
 get('highlight').onclick=()=>{revised=true;run(4.86);};
 for(const [id,t] of [['mark',MACRO_ANCHORS.fish],['hit',MACRO_ANCHORS.touch],
  ['raised',longSource(HANDOFF_VIEW.raise)],['bead',longSource(HANDOFF_VIEW.drops)],['pass',longSource(HANDOFF_VIEW.pass)],['handoff',longSource(HANDOFF_VIEW.handoff)],['face',longSource(HANDOFF_VIEW.face)],['toss',MACRO_ANCHORS.fold]] as const){
   get(id).onclick=()=>{playing=false;at=screenAt(t,revised);ui();request();};
 }
 function choose(retimed:boolean){
   if(retimed===revised)return;
   playing=false;
   at=screenAt(sourceAt(at,revised),retimed);revised=retimed;ui();request();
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
 screenAt,sourceAt,sample:(t:number,b:boolean,draw=true)=>{
   // Audit accepts presentation time. For equal action use screenAt(original,revised).
   revised=b;playing=false;at=T.MathUtils.clamp(t,0,length(revised));
   sceneAt(at,draw);ui();return read(true);
 },shot};
 notice.hidden=true;stage.dataset.ready='true';ui();request();
}catch(err){
 notice.hidden=false;notice.textContent='本地播放需要 WebGL 2，请换用支持它的浏览器。';console.error(err);
}
