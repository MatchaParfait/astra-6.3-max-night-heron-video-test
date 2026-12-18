import * as T from 'three';
import {clamp} from '../pose';
import {applyAdultFeatherFinish} from '../adult-feather-finish';
import {frameReachCast} from './sequence-cast';
import {makeExpandedTerrain} from './terrain';
import {bridgeAudio} from './bridge-audio';
import {riverAudio} from './river-audio';
import {makeSwimWake} from './swim-wake';
import {createGuestCut,guestDiagnostics} from './guest-cut';
import {createReachSwimmer} from './swimmer';
import {createCrownBreeze} from '../feature/crown-breeze';
import {reachCameraAt,reachRecoil,REACH_RUNTIME,REACH_CHAPTERS,RIVER_KEY} from './route';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const byId=<E extends HTMLElement>(n:string)=>document.getElementById(n) as E;
const flags=new URLSearchParams(location.search);
const research=flags.has('pose-only');
const screening=document.documentElement.dataset.release==='screening';
const art=flags.has('art')||(screening&&!flags.has('block'));
const acting=flags.has('acting')||(screening&&!flags.has('stand-in'));
const stage=byId('screen'),toggle=byId<HTMLButtonElement>('play'),dial=byId<HTMLInputElement>('scrub');
const output=byId<HTMLOutputElement>('time'),choice=byId<HTMLSelectElement>('rate');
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
 const egretSettle=document.documentElement.dataset.cut==='egret-trail-compare';
 const egretBelly=egretSettle||document.documentElement.dataset.cut==='egret-ventral-compare';
 const egretLegs=egretBelly||document.documentElement.dataset.cut==='egret-leg-compare';
 const egretTakeoff=egretLegs||document.documentElement.dataset.cut==='egret-takeoff';
 const outletStudy=egretTakeoff||document.documentElement.dataset.cut==='outlet-study';
 const release35=complete||outletStudy||document.documentElement.dataset.cut==='r35';
 const release34b=release35||document.documentElement.dataset.cut==='r34b';
 const release34=release34b||document.documentElement.dataset.cut==='r34';
 const release33=release34||document.documentElement.dataset.cut==='r33';
 const featherFinish=release33&&!flags.has('no-feather-finish')?applyAdultFeatherFinish:undefined;
 const wake=acting&&(testSwim||((release33||flags.has('swim'))&&!flags.has('no-swim')))?makeSwimWake():undefined;
 let showSwim=!flags.has('no-swim');
 const arrivals=release34&&!flags.has('no-guests')?createGuestCut(wake?.effect,release34b,egretTakeoff):undefined;
 const distance=makeExpandedTerrain(scene,{detail:art?'art':'block',disturbance:arrivals?.effect??wake?.effect,outletScale:outletStudy});
 const performanceCut=release35&&!flags.has('no-performance')
  ?{waiting:true,shoal:true,heart:true,hook:true,juvenile:!flags.has('no-juvenile-d')}:undefined;
 const actors=frameReachCast(scene,distance.groundY,distance.footingY,acting,featherFinish,performanceCut);
 const breeze=createCrownBreeze(actors.sites);
 const swimmer=wake?createReachSwimmer(scene,wake,featherFinish):undefined;
 const guests=arrivals?.place(scene,distance.solids);
 const diagnosis=guests&&flags.has('guest-audit')?guestDiagnostics(guests,cam,
  [distance.group,...actors.sites.map(s=>s.root),...(swimmer?[swimmer.bird.root]:[])]):undefined;
 const first=outletStudy?273.00:0;
 let at=egretBelly?280.42:egretLegs?281:egretTakeoff?277.60:outletStudy?281:testSwim?85.6:0,speed=1,playing=false,anchor=0,start=0,jump=0,queued=false;
 let higher=true;
 const media=complete?byId<HTMLAudioElement>('river-track'):null;
 const currentFilm=()=>({at:playing?clock(performance.now()):at,rate:speed,running:playing});
 const localSound=complete?riverAudio(currentFilm):bridgeAudio(currentFilm);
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
 const labels=outletStudy?[]:REACH_CHAPTERS.map(([t,caption])=>{
  const button=document.createElement('button');
  button.type='button';button.textContent=caption;
  button.onclick=()=>{playing=false;at=t;localSound.stop();request();};
  byId('chapters').append(button);return button;
 });
 dial.min=String(first);dial.max=String(REACH_RUNTIME);
 const stamp=(t:number)=>{
  const s=Math.floor(t),ms=Math.floor((t-s)*100+.000001);
  return [Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':')+'.'+String(ms).padStart(2,'0');
 };
 if(outletStudy){
  const opt=byId<HTMLButtonElement>('outlet-option'),state=byId('outlet-note');
  const set=(b:boolean)=>{
   higher=b;opt.textContent=egretSettle?(b?'B · 渐伸后拖（切 A）':'A · 上一版（切 B）'):egretLegs?(b?'B · 修正后（切 A）':'A · 原起飞（切 B）'):egretTakeoff?(b?'B · 起飞（切 A）':'A · 静立（切 B）'):
    (b?'B · 新尺度（切 A）':'A · 原片（切 B）');
   opt.setAttribute('aria-pressed',String(b));
   state.textContent=egretSettle?(b?'B：刚离水保留原姿势，升稳后双腿逐渐伸顺。':'A：上一版腹下接腿，离水后的弯角变化较小。'):
    egretBelly?(b?'B：腿由腹底向右下伸，再逐渐后拖。':'A：上一版，腿在亮色尾缘附近接出。'):
    egretLegs?(b?'B：脚收在尾后下方。可切换到同一帧的原起飞对照。':'A：原起飞。看片尾双腿举起和翼根重叠的位置。'):egretTakeoff?(b?'B：先看伸颈，末段伏身蹬水，再拍翼向左侧水口飞。':'A：保留已通过的树和白鹭比例，末段不飞。'):
    b?'B：两株树在洲的右侧，矮灌留在浅水边。白鹭、浅床、倒影和原机位都未改。':
    'A：原片里两株矮树和一株低灌，作为尺度参照不够清楚。';
   request();
  };
  byId('outlet-again').onclick=()=>{
   if(egretLegs){choice.value='1';choice.dispatchEvent(new Event('change'));}
   follow(egretTakeoff?273:274.70);
  };
  byId('outlet-mark').onclick=()=>{playing=false;at=egretTakeoff&&!egretLegs?279.24:281;localSound.stop();request();};
  if(egretLegs)byId('outlet-kick').onclick=()=>{
   playing=false;at=egretBelly?280.42:279.24;localSound.stop();request();
  };
  opt.onclick=()=>set(!higher);set(true);
 }
 if(arrivals&&!outletStudy){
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
 function paint(t:number,frame=true){
  const c=camera(t);
  breeze.restore();actors.pose(t);
  const physics=actors.physicalTime(t);
  const wind=acting&&!flags.has('no-crown-wind')?1:0;
  breeze.apply(physics,wind);
  swimmer?.apply(physics,showSwim,wind);
  guests?.pose(t,true,egretTakeoff&&(egretLegs||higher),egretBelly||!egretLegs||higher,egretBelly&&(egretSettle||higher),egretSettle&&higher);
  if(outletStudy)distance.useOutlet(t,egretTakeoff||higher);
  distance.update(physics);
  if(frame)renderer.render(scene,cam);
  return c;
 }
 function buttons(){
  toggle.textContent=playing?'暂停':at>=REACH_RUNTIME?'重播':'播放';
  toggle.setAttribute('aria-pressed',String(playing));
  output.value=stamp(at)+' / '+stamp(REACH_RUNTIME).slice(0,-3);dial.value=String(at);
  let c=0;while(c<REACH_CHAPTERS.length-1&&at>=REACH_CHAPTERS[c+1][0])c++;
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
  return clamp(anchor+(complete&&elapsed>650?150:elapsed)*speed/1000,first,REACH_RUNTIME);
 }
 function loop(t:number){
  queued=false;
  let recover=false;
  if(playing){
   // The rAF timestamp can predate a blocking task. Check the real
   // callback time and the decoded position before accepting either.
   const stamp=complete?Math.max(performance.now(),start):t;
   recover=late(stamp);
   at=clock(stamp);
   if(complete){anchor=at;start=stamp;}
   if(at>=REACH_RUNTIME)playing=false;
  }
  // Short delays follow the decoded stream. After a true suspension,
  // re-cue the speaker to the bounded picture instead of losing a beat.
  localSound.sync(complete?{at,rate:speed,running:playing}:currentFilm(),recover);
  paint(at,!research);buttons();if(playing)request();
 }
 function request(){if(!queued){queued=true;requestAnimationFrame(loop);}}
 toggle.onclick=()=>{
  if(playing){at=clock(performance.now());playing=false;}
  else{if(at>=REACH_RUNTIME)at=first;anchor=at;start=performance.now();playing=true;}
  localSound.sync(currentFilm(),true);buttons();request();
 };
 choice.onchange=()=>{if(playing){at=clock(performance.now());anchor=at;start=performance.now();}speed=Number(choice.value);localSound.sync(currentFilm(),true);};
 dial.oninput=()=>{playing=false;at=Number(dial.value);localSound.stop();request();};
 new ResizeObserver(()=>{
  const w=Math.max(1,stage.clientWidth),preferred=flags.has('review')?w:Math.min(2560,w*2.40);
  const cells=Math.max(1,Math.floor(preferred/16));
  renderer.setPixelRatio(1);renderer.setSize(cells*16,cells*9,false);
  if(!research)request();
 }).observe(stage);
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
  playing=false;at=clamp(t,0,REACH_RUNTIME);localSound.stop();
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
  ...(egretTakeoff&&flags.has('outlet-audit')?{takeoff:()=>({bird:guests?.takeoff?.(),spray:guests?.spray?.(),at})}:{}),
  ...(outletStudy&&flags.has('outlet-audit')?{outlet:()=>({
   selected:distance.group.getObjectByName('Outlet scale · rooted timber')?.visible===true,
   legacy:distance.group.getObjectByName('Downstream gravel eyot · rooted timber')?.visible===true,
   at,camera:reachCameraAt(at),
  })}:{}),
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
  ...(flags.has('crown-audit')?{crown:()=>breeze.measure()}:{}),metadata:{runtime:REACH_RUNTIME,site:art?'reach-art':'reach-block',
  acting:acting?'new source modules mounted for integration checks, not independently passed on this set':'survey fallback'}};
 stage.dataset.ready='true';buttons();if(!research)request();
}catch(err){
 byId('notice').textContent='宽河段需要 WebGL 2。若无法开启，请使用支持 WebGL 2 的浏览器。';
 console.error(err);
}
