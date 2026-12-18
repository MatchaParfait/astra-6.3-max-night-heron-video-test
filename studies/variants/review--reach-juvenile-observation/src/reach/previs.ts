import * as T from 'three';
import {clamp} from '../pose';
import {applyAdultFeatherFinish} from '../adult-feather-finish';
import {frameReachCast} from './sequence-cast';
import {JUVENILE_FORWARD} from './juvenile-forward';
import {makeExpandedTerrain} from './terrain';
import {bridgeAudio} from './bridge-audio';
import {riverAudio} from './river-audio';
import {makeSwimWake} from './swim-wake';
import {createGuestCut,guestDiagnostics} from './guest-cut';
import {createReachSwimmer} from './swimmer';
import {createCrownBreeze} from '../feature/crown-breeze';
import {makeReachObservation,OBSERVATION_IN} from './observation-camera';
import {reachCameraAt,reachRecoil,REACH_RUNTIME,REACH_CHAPTERS,RIVER_KEY} from './route';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const byId=<E extends HTMLElement>(n:string)=>document.getElementById(n) as E;
const flags=new URLSearchParams(location.search);
const research=flags.has('pose-only');
const observing=document.documentElement.dataset.observation==='1';
const gazeCarriedCut=document.documentElement.dataset.study==='juv-gaze-carried';
const shoulderCut=gazeCarriedCut||document.documentElement.dataset.study==='juv-shoulder';
const steadyCut=shoulderCut||document.documentElement.dataset.study==='juv-steady-head';
const couplingCut=steadyCut||document.documentElement.dataset.study==='juv-leg-coupling';
const referenceCut=couplingCut||document.documentElement.dataset.study==='juv-walk-reference';
const lateCut=referenceCut||document.documentElement.dataset.study==='juv-forward';
const startCut=lateCut?JUVENILE_FORWARD.previewFrom:0;
const endCut=lateCut?JUVENILE_FORWARD.previewTo:REACH_RUNTIME;
const screening=document.documentElement.dataset.release==='screening';
const art=flags.has('art')||(screening&&!flags.has('block'));
const acting=flags.has('acting')||(screening&&!flags.has('stand-in'));
const stage=byId('screen'),toggle=byId<HTMLButtonElement>('play'),dial=byId<HTMLInputElement>('scrub');
const output=byId<HTMLOutputElement>('time'),choice=byId<HTMLSelectElement|HTMLInputElement>('rate');
const scene=new T.Scene(),cam=new T.PerspectiveCamera(39,16/9,.06,250);

try{
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
 stage.append(renderer.domElement);
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.10;
 renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const key=new T.DirectionalLight(0xffdfb4,2.92);
 key.castShadow=true;key.shadow.mapSize.set(art?3072:1280,art?2048:1024);
 Object.assign(key.shadow.camera,{left:-12,right:12,top:10,bottom:-10,near:.10,far:88});
 key.shadow.normalBias=.013;key.shadow.bias=-.00011;key.shadow.camera.updateProjectionMatrix();
 scene.add(key,key.target,new T.HemisphereLight(0xdce9f3,0x6e6756,1.07));
 scene.fog=new T.Fog(0x879198,23.0,115.0);
 const direction=v(...RIVER_KEY).normalize().multiplyScalar(30);
 const testSwim=byId<HTMLButtonElement>('swim-ab');
 const complete=document.documentElement.dataset.cut==='complete';
 const release35=complete||document.documentElement.dataset.cut==='r35';
 const release34b=release35||document.documentElement.dataset.cut==='r34b';
 const release34=release34b||document.documentElement.dataset.cut==='r34';
 const release33=release34||document.documentElement.dataset.cut==='r33';
 const featherFinish=release33&&!flags.has('no-feather-finish')?applyAdultFeatherFinish:undefined;
 const wake=acting&&(testSwim||((release33||flags.has('swim'))&&!flags.has('no-swim')))?makeSwimWake():undefined;
 let showSwim=!flags.has('no-swim');
 const arrivals=release34&&!flags.has('no-guests')?createGuestCut(wake?.effect,release34b):undefined;
 const distance=makeExpandedTerrain(scene,{detail:art?'art':'block',disturbance:arrivals?.effect??wake?.effect});
 let forward=lateCut&&!flags.has('legacy-juvenile');
 const performanceCut=release35&&!flags.has('no-performance')
  ?{waiting:true,shoal:true,heart:true,hook:true,juvenile:!flags.has('no-juvenile-d'),
    get juvenileForward(){return forward&&!referenceCut;},
    get juvenileReference(){return couplingCut||(forward&&referenceCut);},
    get juvenileLegCoupling(){return steadyCut||(couplingCut&&forward);},
    get juvenileSteadyHead(){return shoulderCut||(steadyCut&&forward);},
    get juvenileShoulder(){return gazeCarriedCut||(shoulderCut&&forward);},
    get juvenileGazeCarried(){return gazeCarriedCut&&forward;}}:undefined;
 const actors=frameReachCast(scene,distance.groundY,distance.footingY,acting,featherFinish,performanceCut);
 const breeze=createCrownBreeze(actors.sites);
 const swimmer=wake?createReachSwimmer(scene,wake,featherFinish):undefined;
 const guests=arrivals?.place(scene,distance.solids);
 const diagnosis=guests&&flags.has('guest-audit')?guestDiagnostics(guests,cam,
  [distance.group,...actors.sites.map(s=>s.root),...(swimmer?[swimmer.bird.root]:[])]):undefined;
 let at=testSwim?85.6:lateCut?clamp(Number(flags.get('at')??(observing?OBSERVATION_IN:startCut))||startCut,startCut,endCut):0,speed=1,playing=false,anchor=0,start=0,jump=0,queued=false;
 const media=complete?byId<HTMLAudioElement>('river-track'):null;
 const currentFilm=()=>({at:playing?clock(performance.now()):at,rate:speed,running:playing});
 const localSound=complete?riverAudio(currentFilm):bridgeAudio(currentFilm);
 const observation=observing?makeReachObservation(renderer.domElement,{
  request,ground:distance.groundY,
  jump(t){playing=false;at=anchor=t;localSound.stop();buttons();request();}
 }):undefined;
 const observedBird=observing?actors.sites[actors.sites.length-1]:undefined;
 if(observing) document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)return;
  observation?.hold();
  if(playing){playing=false;localSound.stop();}buttons();
 });

 function follow(begin:number){
  dial.value=String(begin);dial.dispatchEvent(new Event('input'));toggle.click();
 }
 if(complete){
  document.querySelectorAll<HTMLButtonElement>('[data-sound-at]').forEach(btn=>{
   btn.onclick=()=>follow(Number(btn.dataset.soundAt));
  });
  document.addEventListener('visibilitychange',()=>{
   if(!document.hidden||!playing)return;
   at=clock(performance.now());playing=false;localSound.stop();buttons();request();
  });
 }
 const compare=byId<HTMLButtonElement>('juvenile-forward-ab');
 if(compare){
  const label=()=>{
   compare.textContent=gazeCarriedCut?(forward?'B · 肩颈连动，切回 A':'A · 上版肩先送，切到 B'):
    shoulderCut?(forward?'B · 胸先送，切回 A':'A · 已认可稳头，切到 B'):
    steadyCut?(forward?'B · 稳头，切回 A':'A · 上一版，切到 B'):
    couplingCut?(forward?'B · 接缝修复，切回 A':'A · 原接缝，切到 B'):referenceCut?(forward?'新 · 实拍步相，切回原版':'原版 · 切到实拍步相'):
    (forward?'B · 前倾轻步，切回原版 A':'A · 完整版原姿，切到 B');
   compare.setAttribute('aria-pressed',String(forward));
  };
  label();
  compare.onclick=()=>{
   observation?.hold();playing=false;localSound.stop();forward=!forward;label();request();
  };
 }
 const chapters=shoulderCut?[[startCut,'开头 3:53.44'],[235.02,'肩先送 3:55.02'],[236.19,'对照 3:56.19'],[237.08,'下一步 3:57.08']] as const:
  steadyCut?[[startCut,'开头 3:53.44'],[237.86,'侧面 3:57.86'],[239.55,'看石沿 3:59.55'],[243.84,'正面 4:03.84']] as const:
  couplingCut?[[startCut,'开头 3:53.44'],[238.42,'近侧腿根 3:58.42'],[240.23,'换脚 4:00.23'],[244.50,'正脸 4:04.50']] as const:
  lateCut?[[startCut,'原镜开头 3:53.44'],[238.42,'换脚 3:58.42'],[240,'看 4:00'],[243.16,'续走 4:03.16']] as const:REACH_CHAPTERS;
 const labels=chapters.map(([t,caption])=>{
  const button=document.createElement('button');
  button.type='button';button.textContent=caption;
  button.onclick=()=>{observation?.hold();playing=false;at=t;localSound.stop();request();};
  byId('chapters').append(button);return button;
 });
 if(lateCut){dial.min=String(startCut);dial.step='.01';}
 dial.max=String(endCut);
 const stamp=(t:number)=>{
  const s=Math.floor(t),ms=Math.floor((t-s)*100+.000001);
  return [Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':')+'.'+String(ms).padStart(2,'0');
 };
 if(arrivals&&!lateCut){
  const links=byId('guest-marks');
  for(const {id,key,name} of arrivals.windows){
   const button=document.createElement('button');
   button.type='button';button.id='mark-'+id;button.textContent=name+' · '+stamp(key);
   button.onclick=()=>{playing=false;at=key;localSound.stop();request();};
   if(!release34b){links.append(button);continue;}
   const begin={pond:94.70,duck:195,egret:274.70}[id];
   const pair=document.createElement('div'),run=document.createElement('button');
   run.type='button';run.id='follow-'+id;run.textContent='▶ '+name+' · '+stamp(begin);
   run.title='从 '+stamp(begin)+' 开始，沿用当前倍速';
   // Use the normal controls even when changing encounters mid-play.
   run.onclick=()=>follow(begin);
   button.textContent='定格 '+stamp(key);
   button.setAttribute('aria-label',name+'定格 '+stamp(key));
   pair.append(run,button);links.append(pair);
  }
  links.hidden=false;
 }
 function camera(t:number){
  const c=reachCameraAt(t),motion=reachRecoil(t);
  cam.position.set(...c.eye);cam.lookAt(v(...c.aim));cam.rotateX(motion.pitch);cam.rotateZ(motion.roll);
  cam.fov=c.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();
  key.target.position.set(c.aim[0],.31,c.aim[2]);
  key.position.copy(key.target.position).add(direction);
  return c;
 }
 let poseAt=NaN,poseVersion=forward;
 const observationFocus=v();
 function paint(t:number,frame=true,now=performance.now()){
  const c=camera(t);
  if(!observation||poseAt!==t||poseVersion!==forward){
   breeze.restore();actors.pose(t);
   const physics=actors.physicalTime(t);
   const wind=acting&&!flags.has('no-crown-wind')?1:0;
   breeze.apply(physics,wind);
   swimmer?.apply(physics,showSwim,wind);
   guests?.pose(t,true);
   distance.update(physics);
   poseAt=t;poseVersion=forward;
  }
  const eye=observation&&observedBird
   ?observation.view(cam,observedBird.root.localToWorld(observationFocus.set(0,.86,.02)),now):cam;
  if(frame)renderer.render(scene,eye);
  return c;
 }
 function buttons(){
  const running=playing||observation?.running();
  toggle.textContent=running?'暂停':at>=endCut?'重播':'播放';
  toggle.setAttribute('aria-pressed',String(!!running));
  output.value=stamp(at)+' / '+(lateCut?stamp(endCut):stamp(REACH_RUNTIME).slice(0,-3));dial.value=String(at);
  let c=0;while(c<chapters.length-1&&at>=chapters[c+1][0])c++;
  if(c!==jump){jump=c;labels.forEach((b,i)=>b.setAttribute('aria-current',String(i===jump)));}
 }
 // With a decoded score the browser's media clock drives the exact
 // film time (also at 3x), not a second timer running ahead of sound.
 // Retain wall time as the fallback for playback without a decoder.
 function late(now:number){
  return complete&&(now-start>650||!!(media&&!media.paused&&!media.seeking
   &&media.currentTime-anchor>.65*speed));
 }
 function clock(now:number){
  const elapsed=Math.max(0,now-start);
  if(media&&!media.error){
   if(media.ended&&anchor>279)return REACH_RUNTIME;
   if(!media.paused){
    if(media.seeking||media.readyState<2)return anchor;
    const ceiling=late(now)?Math.min(anchor+.15*speed,REACH_RUNTIME):REACH_RUNTIME;
    return clamp(media.currentTime,anchor,ceiling);
   }
  }
  return clamp(anchor+(complete&&elapsed>650?150:elapsed)*speed/1000,startCut,endCut);
 }
 function loop(t:number){
  queued=false;
  let recover=false;
  if(observation?.running())at=observation.tourTime(t,at);
  else if(playing){
   // The rAF timestamp can predate a blocking task. Check the real
   // callback time and the decoded position before accepting either.
   const stamp=complete?Math.max(performance.now(),start):t;
   recover=late(stamp);
   at=clock(stamp);
   if(complete){anchor=at;start=stamp;}
   if(at>=endCut)playing=false;
  }
  // Short delays follow the decoded stream. After a true suspension,
  // re-cue the speaker to the bounded picture instead of losing a beat.
  localSound.sync(complete?{at,rate:speed,running:playing}:currentFilm(),recover);
  paint(at,!research,t);buttons();if(playing||observation?.running())request();
 }
 function request(){if(!queued){queued=true;requestAnimationFrame(loop);}}
 toggle.onclick=()=>{
  if(observation?.running()){observation.hold();buttons();request();return;}
  if(playing){at=clock(performance.now());playing=false;}
  else{if(at>=endCut)at=startCut;anchor=at;start=performance.now();playing=true;}
  localSound.sync(currentFilm(),true);buttons();request();
 };
 const setRate=()=>{
  observation?.hold();
  if(playing){at=clock(performance.now());anchor=at;start=performance.now();}
  speed=Number(choice.value);localSound.sync(currentFilm(),true);
  if(observing){byId<HTMLOutputElement>('rate-value').value=Number(speed.toFixed(2))+'×';buttons();request();}
 };
 if(observing)choice.oninput=setRate;
 else choice.onchange=setRate;
 dial.oninput=()=>{observation?.hold();playing=false;at=Number(dial.value);localSound.stop();request();};
 new ResizeObserver(()=>{
  const w=Math.max(1,stage.clientWidth),preferred=flags.has('review')?w:Math.min(2560,w*2.40);
  const cells=Math.max(1,Math.floor(preferred/16));
  renderer.setPixelRatio(1);renderer.setSize(cells*16,cells*9,false);
  if(!research)request();
 }).observe(stage);
 if(observation&&observedBird&&flags.has('audit')){
  (window as unknown as {reachObservation:unknown}).reachObservation={
   read:()=>{
    observedBird.root.updateMatrixWorld(true);
    const feet=observedBird.head.parent!.children.filter(o=>o instanceof T.Group&&o.children.length===8&&o.children.every(k=>k instanceof T.Mesh));
    return {t:at,playing,rate:speed,variant:forward?'B':'A',...observation.read(cam),
     director:cam.matrixWorld.elements.slice(),
     root:observedBird.root.matrixWorld.elements.slice(),head:observedBird.head.matrixWorld.elements.slice(),
     bill:observedBird.billWorld().toArray(),feet:feet.map(o=>o.matrixWorld.elements.slice())};
   }};
 }
 if(testSwim){
  const label=()=>{
   testSwim.textContent=showSwim?'B · 有浮游，切到 A':'A · 原空镜，切到 B';
   testSwim.setAttribute('aria-pressed',String(showSwim));
  };
  label();
  testSwim.onclick=()=>{showSwim=!showSwim;label();request();};
  byId('swim-replay').onclick=()=>{
   at=anchor=85.6;start=performance.now();playing=true;choice.value='1';speed=1;
   localSound.sync(currentFilm(),true);request();
  };
 }
 const blocker=(p:T.Vector3,b:T.Object3D)=>{
  const d=p.clone().sub(cam.position);
  const ray=new T.Raycaster(cam.position,d.clone().normalize(),.04,Math.max(.04,d.length()-.05));
  return ray.intersectObject(b,true)[0]?.object.name??null;
 };
 function sample(t:number,draw=true){
  // Review a second direction in the actual film without extending the
  // short audience player or modifying the camera on any frame.
  const legReview=couplingCut&&flags.has('coupling-audit');
  playing=false;at=clamp(t,legReview?0:startCut,legReview?REACH_RUNTIME:endCut);localSound.stop();
  const c=paint(at,draw);buttons();scene.updateMatrixWorld(true);
  const sites=swimmer?.bird.root.visible?[...actors.sites,swimmer.bird]:actors.sites;
  const identities=sites.map(b=>{
   const p=b.head.getWorldPosition(v()),ndc=p.clone().project(cam).toArray(),d=p.distanceTo(cam.position);
   const bill=b.billWorld();
   const seen=ndc[2]>-1&&ndc[2]<1&&Math.abs(ndc[0])<1&&Math.abs(ndc[1])<1;
   return {n:b.root.name,head:p.toArray(),footHeight:b.root.position.y,d,ndc,seen,bill:bill.toArray(),
    opaque:seen?blocker(p,distance.group):null};
  });
  return {t:at,camera:c,identities,near:identities.filter(a=>a.seen&&a.d<8.5&&!a.opaque).length};
 }
 (window as unknown as {reachReview:unknown}).reachReview={sample,audio:localSound.probe,
  ...(diagnosis?{guests:diagnosis}:{}),
  ...(swimmer&&flags.has('swim-audit')?{swim:(rays=true)=>{
    if(!swimmer.bird.root.visible)return null;
    const rig=swimmer.bird;
    rig.root.updateMatrixWorld(true);
    const head=rig.head.getWorldPosition(v()),bill=rig.billWorld();
    const atPoint=(p:T.Vector3)=>({world:p.toArray(),ndc:p.clone().project(cam).toArray(),
      distance:p.distanceTo(cam.position),opaque:rays?blocker(p,distance.group):null});
    const soles=swimmer.legs.map(({foot,ankle})=>{
     const box=new T.Box3().setFromObject(foot,true).expandByObject(ankle,true);
     return {minY:box.min.y,maxY:box.max.y,position:foot.getWorldPosition(v()).toArray()};
    });
    return {head:atPoint(head),bill:atPoint(bill),tail:atPoint(rig.root.localToWorld(v(0,.35,-1.072))),
     body:atPoint(rig.root.localToWorld(v(0,.88,-.21))),soles,
     ground:distance.groundY(rig.root.position.x,rig.root.position.z)};
   }}:{}),
  ...(flags.has('crown-audit')?{crown:()=>breeze.measure()}:{}),metadata:{runtime:REACH_RUNTIME,...(lateCut?{preview:[startCut,endCut]}:{}),site:art?'reach-art':'reach-block',
  acting:acting?'new source modules mounted for integration checks, not independently passed on this set':'survey fallback'}};
 stage.dataset.ready='true';buttons();if(!research)request();
}catch(err){
 byId('notice').textContent='宽河段需要 WebGL 2。若无法开启，请使用支持 WebGL 2 的浏览器。';
 console.error(err);
}
