import * as T from 'three';
import {applyAdultFeatherFinish} from '../../adult-feather-finish';
import {createCrownBreeze} from '../../feature/crown-breeze';
import type {AdultMotion} from '../../feature/adult-foot-contact';
import {groundedDance} from './roam-dance';
import {createAirbornePassage} from '../airborne-passage';
import {createGuestCut} from '../guest-cut';
import {frameReachCast} from '../sequence-cast';
import {makeExpandedTerrain} from '../terrain';
import {makeSwimWake} from '../swim-wake';
import {createReachSwimmer} from '../swimmer';
import {makeShoalCatch} from '../shoal-catch-a';
import {makeSplashCluster} from '../shoal-splash-cluster';
import {makeLiftSpray} from '../shoal-lift-spray';
import {makeMacroDrop} from '../shoal-macro-drop';
import {makeMacroOptics,supportDrops} from '../shoal-macro-optics';
import {MACRO_START,SOURCE_END} from '../shoal-macro-camera';
import {longSource,longScreen,lensGuide,LONG_DURATION} from '../shoal-long-camera';
import {eyeCamera} from '../shoal-eye-camera';
import {handoffCamera} from '../shoal-handoff-camera';
import {reachRecoil,REACH_RUNTIME,REACH_CHAPTERS,RIVER_KEY,DANCE_CUE} from '../route';
import {directorDanceFrame,DANCE_PREROLL} from './dance-presentation';
import {EYELINE} from '../heart-eyeline';
import {riverAudio} from '../river-audio';
import {actionTracks,actions,actors,names,choicesFor,places,type Actor,type Clip,type Station} from './actions';
import {createNavigation} from './navigation';
import {makeBarriers} from './barriers';

const $=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const bound=T.MathUtils.clamp, S=T.MathUtils.smootherstep;
const stage=$('screen'),notice=$('notice');
const more=LONG_DURATION-(SOURCE_END-MACRO_START);
const duration=REACH_RUNTIME+more, macroOut=MACRO_START+LONG_DURATION;
const sourceOf=(t:number)=>t<MACRO_START?t:t<macroOut?longSource(t-MACRO_START):t-more;
const showOf=(t:number)=>t<MACRO_START?t:t<SOURCE_END?MACRO_START+longScreen(t):t+more;
const stamp=(t:number)=>{
 const n=Math.max(0,Math.floor(t*100+1e-7));
 return String(Math.floor(n/6000)).padStart(2,'0')+':'+String(Math.floor(n%6000/100)).padStart(2,'0')+'.'+String(n%100).padStart(2,'0');
};
const text=(field:HTMLElement,content:string)=>{if(field.textContent!==content)field.textContent=content;};
const report=(s:string)=>{notice.hidden=!s;text(notice,s);};
const settings=new URLSearchParams(location.search);
const exporting=settings.has('export');
const testMode=exporting||settings.has('review');

try{
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:testMode});
 const canvas=renderer.domElement;stage.append(canvas);
 renderer.setPixelRatio(1);
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.10;
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene(),free=new T.PerspectiveCamera(42,16/9,.035,250);
 const film=new T.PerspectiveCamera(39,16/9,.06,250);
 const light=new T.DirectionalLight(0xffdfb4,2.92);
 light.castShadow=true;light.shadow.mapSize.set(3072,2048);
 Object.assign(light.shadow.camera,{left:-12,right:12,top:10,bottom:-10,near:.10,far:88});
 light.shadow.normalBias=.013;light.shadow.bias=-.00011;light.shadow.camera.updateProjectionMatrix();
 scene.add(light,light.target,new T.HemisphereLight(0xdce9f3,0x6e6756,1.07));
 scene.fog=new T.Fog(0x879198,23,115);
 const sun=v(...RIVER_KEY).normalize().multiplyScalar(30);
 const wake=makeSwimWake();
 const arrivals=createGuestCut(wake.effect,true,true),catchA=makeShoalCatch('a3');
 catchA.mouthSafe=true;
 const disturbance=catchA.withWater(arrivals.effect), closeWater={value:0};
 disturbance.uniforms.uNearRipple=closeWater;
 disturbance.declarations+='\nuniform float uNearRipple;';
 disturbance.shade+=`
    if(uNearRipple>0. && aWet.w>.5){
      float breakUp=.38+.62*smoothstep(.23,.82,n(xz*28.+bend+wind*.2));
      float shadeA=(aLight>0.?.21:.086)*breakUp;
      col+=vec3(.181,.209,.227)*aLight*uNearRipple*(shadeA-1.);
    }`;
 const land=makeExpandedTerrain(scene,{detail:'art',disturbance,outletScale:true});
 const cast=frameReachCast(scene,land.groundY,land.footingY,true,applyAdultFeatherFinish,{
  waiting:true,shoal:true,hook:true,heart:true,juvenile:true,catchA,
  juvenileReference:true,juvenileLegCoupling:true,juvenileSteadyHead:true,juvenileShoulder:true,juvenileGazeCarried:true,
 });
 const breeze=createCrownBreeze(cast.sites);
 const swimmer=createReachSwimmer(scene,wake,applyAdultFeatherFinish),guests=arrivals.place(scene,land.solids);
 const airborne=createAirbornePassage(scene);
 const young=cast.rigById.juvenile,fry=cast.fry!;
 const splash=makeSplashCluster(fry);scene.add(splash.root);
 const bead=makeMacroDrop(fry);
 const spray=makeLiftSpray(fry,cast.poseRig.juvenile);
 const optics=makeMacroOptics(renderer,scene,bead,splash.root,spray);
 supportDrops(fry.drops,sun)(true);
 const lookReference=Array.from({length:25},(_,i)=>{
  cast.poseRig.juvenile(EYELINE[0]+(EYELINE[1]-EYELINE[0])*i/24);
  return young.head.getWorldPosition(v());
 });
 function originalGaze(t:number){
  const f=bound((t-EYELINE[0])/(EYELINE[1]-EYELINE[0]),0,1)*24;
  const i=Math.floor(f);return lookReference[i].clone().lerp(lookReference[Math.min(24,i+1)],f-i);
 }
 const roots:Record<Actor,T.Object3D>={
  willow:cast.rigById.willow.root,bridge:cast.rigById.bridge.root,hook:cast.rigById.hook.root,
  adult:cast.rigById.adult.root,juvenile:young.root,
  swimmer:swimmer.bird.root,overhead:airborne.root,...guests.roots,
 };
 const owners=new Map(Object.entries(roots).map(([id,o])=>[o,id as Actor]));
 const rayActors=Object.values(roots), ray=new T.Raycaster(),floorRay=new T.Raycaster(), bridgeBox=new T.Box3().setFromObject(land.bridge);
 // Flexible grass is visual cover (and still occludes an actor pick), not
 // a static wall. The old name pattern caught “Wind rooted … rushes”.
 const timber=[land.bridge,...land.group.children.filter((o):o is T.Mesh=>o instanceof T.Mesh&&
  /timber|wood|roots?|trunks?/i.test(o.name)&&!/rushes|reeds|leaves|foliage/i.test(o.name))];
 const barriers=!exporting?makeBarriers(timber):null;
 const origin=v();
 function floor(x:number,z:number){
  let y=land.groundY(x,z);
  if(x>=bridgeBox.min.x&&x<=bridgeBox.max.x&&z>=bridgeBox.min.z&&z<=bridgeBox.max.z){
   // Walk on the deck, not on the top of a handrail.
   floorRay.set(origin.set(x,bridgeBox.max.y+.16,z),v(0,-1,0));floorRay.far=4.5;
   const deck=floorRay.intersectObject(land.bridge,false).filter(i=>i.face&&i.face.normal.y>.48&&i.point.y<1.25).at(0);
   if(deck)y=Math.max(y,deck.point.y);
  }
  return y;
 }
 let mode:'free'|'director'='free',worldTime=0,filmTime=0,filmRunning=false,filmSpeed=1,lastTick:number|null=null,force=true;
 let actualSource=NaN, selected:Actor='willow', action:Clip=choicesFor('willow')[0], place:Station='willow';
 let directorLens=false,filmCue:number|null=null,lastFishSource=-1;
 const media=document.querySelector<HTMLAudioElement>('#river-track');
 document.body.classList.toggle('no-recordings',!media);
 const score=media?riverAudio(()=>({at:filmTime,rate:filmSpeed,running:mode==='director'&&filmRunning}),duration):null;
 $('sound-controls').hidden=!score;
 text($('sound-note'),score?'内嵌 V3 非商业原录音：在水滴近停顿只接了一小段原环境声。':'公开预览 · 静音。此版本不分发野外录音；导演机位和鸟类动作照常播放。');
 let message='',messageUntil=0;
 const actionState=actionTracks(),frames=actionState.tracks;
 let localDance:ReturnType<typeof groundedDance>=null;
 let lastAdultMotion:AdultMotion|undefined;
 const adultAt=roots.adult.position.clone();
 let adultFacing=roots.adult.rotation.y;
 let filmDanceAccent=0;
 function clearLocalDance(){localDance?.motion.dispose();localDance=null;}
 function run(clip:Clip,at=0,playing=true){
  if(clip.actor==='adult'){
   if(clip.id==='adult-dance'&&!localDance){
    cast.hideDirectorDance();
    // Snapshot the last free pose at the moment of input, not the absolute
    // director mark nor a rig overwritten while a mode switch is repainting.
    localDance=groundedDance(cast.rigById.adult,land.footingY,adultAt,adultFacing,lastAdultMotion);
    if(!localDance){note('这段岸边太窄，心形安全站在原处。可先让它走两步再试。');return false;}
   }else if(clip.id!=='adult-dance')clearLocalDance();
  }
  actionState.trigger(clip,at,playing);return true;
 }
 const actorEl=$<HTMLSelectElement>('actor'),actionEl=$<HTMLSelectElement>('action'),placeEl=$<HTMLSelectElement>('place');
 const speedEl=$<HTMLInputElement>('action-rate'),timeline=$<HTMLInputElement>('action-time'),filmDial=$<HTMLInputElement>('film-time');
 const filmRate=$<HTMLSelectElement>('film-rate'),chapter=$<HTMLSelectElement>('chapter');
 function note(m:string){message=m;messageUntil=performance.now()+2900;}
 function pick(ndc:T.Vector2){
  ray.setFromCamera(ndc,free);
  const all=ray.intersectObjects(rayActors,true);
  const winner=all.find(hit=>nav.isVisible(hit.object));
  if(!winner)return;
  ray.far=Math.max(.03,winner.distance-.009);
  const block=ray.intersectObject(land.group,true).some(h=>nav.isVisible(h.object));
  ray.far=Infinity;
  if(block){note('芦苇或岸边挡住了。换个角度再点。');return;}
  let o:T.Object3D|null=winner.object;
  while(o&&!owners.has(o))o=o.parent;
  if(o)selectActor(owners.get(o)!,true);
 }
 const nav=createNavigation(canvas,free,{
  free:()=>mode==='free',floor,blocked:(a,b)=>barriers?.blocked(a,b)??false,pick,note,
  showLock:on=>{$('crosshair').hidden=!on;text($('pointer'),on?'释放鼠标（Esc）':'锁定鼠标');},
 });
 function options(o:HTMLSelectElement,values:readonly (readonly [string,string])[]){
  o.replaceChildren(...values.map(([value,label])=>new Option(label,value)));
 }
 options(actorEl,names.map(id=>[id,actors[id].name]));
 options(placeEl,Object.entries(places).map(([id,d])=>[id,d.label]));
 options(chapter,[['','跳至章节点'],...REACH_CHAPTERS.map(([t,label])=>[String(t),label] as const),
  ['52.62','水滴 · 连贯转焦']]);
 filmDial.max=String(duration);
 function selectActor(id:Actor,fromScene=false){
  selected=id;actorEl.value=id;
  const local=choicesFor(id);
  options(actionEl,local.map(c=>[c.id,c.label]));
  action=frames[id].active??local[0];actionEl.value=action.id;
  setAction(action);
  if(fromScene)note('已选中 '+actors[id].name+'。点「重播」让它表演。');
 }
 function setAction(c:Clip){
  action=c;actionEl.value=c.id;
  timeline.max=String(actionState.duration(c));speedEl.value=String(actionState.rate(c));
  updateActionLocation();text($('action-here'),'前往：'+places[c.station].label);
  updateActionUI();
 }
 function moveTo(id:Station){
  nav.release();place=id;placeEl.value=id;
  if(id==='dance')nav.observeAdult(adultAt);else nav.teleport(id);
  canvas.focus({preventScroll:true});updateActionLocation();
 }
 function updateActionLocation(){
  text($('action-note'),action.detail+(place===action.station?'':action.id==='adult-dance'?' 想拉近再点「前往」，不影响动作。':' 原动作在「'+places[action.station].label+'」，可点击前往。'));
 }
 function updateActionUI(){
  const local=frames[selected];
  const matches=local.active===action;
  if(document.activeElement!==timeline)timeline.value=String(matches?local.time:0);
  text($('action-elapsed'),(matches?local.time:0).toFixed(2)+' 秒 / '+actionState.duration(action).toFixed(2));
  text($('rate-label'),String(Math.round(actionState.rate(action)*100)/100)+'×');
  text($('pause-action'),matches&&local.playing?'暂停':matches&&local.time>0&&local.time<actionState.duration(action)?'继续':'播放');
  $('pause-action').setAttribute('aria-pressed',String(matches&&local.playing));
  const other=names.filter(id=>id!==selected&&frames[id].playing).length;
  const many=other?'；另 '+other+' 只还在表演。':'。';
  const state=local.active?local.active.label+' · '+(local.playing?'播放中':'已停在当前姿态'):'这只鸟在待机';
  text($('action-status'),performance.now()<messageUntil?message:state+many);
 }
 actorEl.onchange=()=>selectActor(actorEl.value as Actor);
 actionEl.onchange=()=>{const c=choicesFor(selected).find(o=>o.id===actionEl.value);if(c)setAction(c);};
 $('replay').onclick=()=>run(action);
 $('pause-action').onclick=()=>{
  const clock=frames[selected];
  if(clock.active!==action||clock.time>=actionState.duration(action))run(action);
  else clock.playing=!clock.playing;
  updateActionUI();
 };
 $('reset-action').onclick=()=>{run(action,0,false);timeline.value='0';updateActionUI();};
 $('idle-action').onclick=()=>{if(selected==='adult')clearLocalDance();actionState.quiet(selected);timeline.value='0';updateActionUI();};
 timeline.oninput=()=>{run(action,Number(timeline.value),false);updateActionUI();};
 speedEl.oninput=()=>{actionState.speed(action,Number(speedEl.value));updateActionUI();};
 document.querySelectorAll<HTMLButtonElement>('[data-rate]').forEach(b=>{
  b.onclick=()=>{speedEl.value=b.dataset.rate!;speedEl.dispatchEvent(new Event('input'));};
 });
 $('place-now').onclick=()=>moveTo(placeEl.value as Station);
 $('action-here').onclick=()=>moveTo(action.station);
 $('home').onclick=()=>moveTo('willow');$('pointer').onclick=()=>{void nav.lock();};

 function chooseMode(to:typeof mode){
  if(to===mode)return;
  nav.release();localDance?.motion.hideBlur();cast.hideDirectorDance();mode=to;filmRunning=false;score?.stop();force=true;lastTick=null;
  $('roam-panel').hidden=to!=='free';$('roam-help').hidden=to!=='free';
  $('touch-pad').hidden=to!=='free';$('film-panel').hidden=to!=='director';
  $('mode-free').setAttribute('aria-pressed',String(to==='free'));
  $('mode-director').setAttribute('aria-pressed',String(to==='director'));
  updateFilmUI();
 }
 $('mode-free').onclick=()=>chooseMode('free');$('mode-director').onclick=()=>chooseMode('director');
 $('film-play').onclick=()=>{if(filmTime>=duration)filmTime=0;filmRunning=!filmRunning;score?.sync(undefined,true);updateFilmUI();};
 $('film-restart').onclick=()=>{filmTime=0;filmRunning=true;force=true;score?.sync(undefined,true);updateFilmUI();};
 function playDance(){filmTime=showOf(DANCE_PREROLL);filmSpeed=1;filmRate.value='1';filmRunning=true;force=true;score?.sync(undefined,true);updateFilmUI();}
 $('film-dance').onclick=playDance;
 filmDial.oninput=()=>{filmTime=Number(filmDial.value);filmRunning=false;score?.stop();force=true;};
 filmRate.onchange=()=>{filmSpeed=Number(filmRate.value);score?.sync();};
 chapter.onchange=()=>{
  if(chapter.value==='')return;
  const source=Number(chapter.value);
  if(source===DANCE_CUE){chapter.value='';playDance();return;}
  filmTime=showOf(source);filmRunning=false;score?.stop();force=true;
 };
 function updateFilmUI(){
  if(document.activeElement!==filmDial)filmDial.value=String(filmTime);
  text($('film-elapsed'),stamp(filmTime)+' / '+stamp(duration));
  text($('film-play'),filmRunning?'暂停':filmTime>=duration?'重播':'播放');
 }
 function lightAt(x:number,z:number){
  light.target.position.set(x,.31,z);light.position.copy(light.target.position).add(sun);
 }
 function windSource(id:Actor,i:number){
  const r=actors[id];
  return r.rest+r.breath*.57*Math.sin(worldTime*(.46+(i%5)*.18)+i*.728);
 }
 function setRig(id:Actor,t:number,clip:Clip|null){
  if(id==='swimmer'){swimmer.apply(t,true,1);return;}
  if(id==='overhead'){airborne.pose(t,!!clip);return;}
  if(id==='pond'){guests.posePond(t);return;}
  if(id==='duck'){guests.poseDuck(t);return;}
  if(id==='egret'){guests.poseEgret(t,true,clip?.id==='egret-takeoff',true,true,true);return;}
  if(id==='adult'){
   if(clip?.id==='adult-dance'&&localDance){cast.hideDirectorDance();lastAdultMotion=localDance.motion.apply(t);}
   else lastAdultMotion=cast.poseRig.adult(t,clip?.id==='adult-look'?originalGaze(t):undefined);
   adultAt.copy(roots.adult.position);adultFacing=roots.adult.rotation.y;return;
  }
  cast.poseRig[id](t);
 }
 function droplets(t:number, cue=0, director=false){
  bead.apply(t,false);splash.apply(t,1);
  const a=S(cue,5.674,6.03)*(1-S(cue,7.35,7.89));
  spray.apply(t,a);
  closeWater.value=director?.46*S(t,52.24,52.34)*(1-S(t,52.50,52.78)):0;
  lastFishSource=t;
 }
 function roamScene(dt:number){
  worldTime+=dt;actionState.step(dt);
  land.useOutlet(281,true);
  nav.step(dt);breeze.restore();
  names.forEach((id,i)=>{
   const clock=frames[id],clip=clock.active,t=clip?clip.start+clock.time:windSource(id,i);
   if(force||clock.last!==t){setRig(id,t,clip);clock.last=t;}
  });
  breeze.apply(worldTime,1);land.update(worldTime);
  const y=frames.juvenile;
  const t=y.active?.id==='juvenile-catch'?y.active.start+y.time:-1;
  droplets(t,t<0?0:lensGuide(longScreen(t)),false);
  free.getWorldDirection(origin);
  lightAt(free.position.x+origin.x*5.2,free.position.z+origin.z*5.2);
  directorLens=false;filmCue=null;filmDanceAccent=0;
  if(spray.root.visible)optics.draw(free,0,1);else renderer.render(scene,free);
  updateActionUI();
  text($('badge'),'自由漫游  /  '+places[place].label);
 }
 function directorScene(dt:number){
  if(filmRunning){
   const a=score?.probe();
   if(a?.ended)filmTime=duration;
   else if(a?.active&&a.ready>=2&&!a.seeking)filmTime=Math.min(duration,Math.max(0,a.at));
   else if(!a||!a.available||a.blocked)filmTime=Math.min(duration,filmTime+dt*filmSpeed);
   if(filmTime>=duration){filmRunning=false;score?.stop();}
  }
  const t=actualSource=sourceOf(filmTime),s=filmTime-MACRO_START;
  breeze.restore();catchA.enabled=true;cast.pose(t);
  const physics=cast.physicalTime(t);
  breeze.apply(physics,1);swimmer.apply(physics,true,1);guests.pose(t,true,true,true,true,true);airborne.pose(t);
  land.useOutlet(t,true);land.update(physics);
  directorLens=s>=0&&s<LONG_DURATION;filmDanceAccent=0;
  if(directorLens){
   const marks={water:fry.lift,eye:young.head.children[3].getWorldPosition(v()),head:young.head.getWorldPosition(v()),
    fish:fry.holder.position,fishVisible:fry.holder.visible,cluster:spray.focusAt(t),grip:fry.jawPoint(t)};
   const audit=spray.audit(t);
   const p=handoffCamera(s,marks,audit)??eyeCamera(s,marks,audit);
   droplets(t,p.cue,true);
   film.position.set(...p.eye);film.lookAt(v(...p.aim));film.rotateX(p.recoil.pitch);film.rotateZ(p.recoil.roll);
   film.near=p.near;film.fov=p.fov;film.updateProjectionMatrix();film.updateMatrixWorld(true);
   lightAt(p.lightAim[0],p.lightAim[2]);filmCue=p.cue;optics.draw(film,p.aperture,p.focus);
  }else{
   const k=directorDanceFrame(t),motion=reachRecoil(t);filmDanceAccent=k.accent;
   droplets(t,0,true);filmCue=null;
   film.position.set(...k.eye);film.lookAt(v(...k.aim));film.rotateX(motion.pitch);film.rotateZ(motion.roll);
   film.near=.06;film.fov=k.fov;film.updateProjectionMatrix();film.updateMatrixWorld(true);
   lightAt(k.lightAim[0],k.lightAim[2]);renderer.render(scene,film);
  }
  updateFilmUI();text($('badge'),directorLens?'导演完整版 / 水滴转焦':filmDanceAccent>.5?'导演完整版 / 心形短舞':'导演完整版 / 一镜');
 }
 function inspect(){
  const camera=mode==='free'?free:film;
  return {mode,worldTime,filmTime,filmDuration:duration,filmRunning,filmSource:mode==='director'?actualSource:null,
   selected,currentAction:action.id,place,directorLens,filmCue,filmDanceAccent,audio:score?.probe()??null,
   localDance:localDance?{stepScale:localDance.reach,side:localDance.side,turn:localDance.turn}:null,
   camera:{position:camera.position.toArray(),rotation:camera.quaternion.toArray(),
    aim:camera.getWorldDirection(v()).add(camera.position).toArray(),fov:camera.fov,near:camera.near,
    matrix:camera.matrixWorld.elements.slice(),floor:mode==='free'?floor(camera.position.x,camera.position.z):null},
   actors:names.map(id=>{
    const local=frames[id],clip=local.active,rig=id==='swimmer'?swimmer.bird:id in cast.rigById?cast.rigById[id as keyof typeof cast.rigById]:undefined;
    return {id,name:actors[id].name,action:clip?.id??null,time:local.time,rate:clip?actionState.rate(clip):1,
     playing:local.playing,visible:roots[id].visible,position:roots[id].position.toArray(),
     pose:{root:roots[id].quaternion.toArray(),head:rig?.head.getWorldPosition(v()).toArray(),bill:rig?.billWorld().toArray()}};
   }),
   actions:actions.map(c=>({id:c.id,label:c.label,actor:c.actor,start:c.start,duration:actionState.duration(c),station:c.station})),
   effect:{catchSource:lastFishSource,fish:fry.holder.visible?fry.holder.position.toArray():null,
    waterCluster:splash.root.visible,liftSpray:spray.root.visible,egretSpray:guests.spray?.()??null}};
 }
 function renderFrame(t:number,width:number){
  if(!exporting)throw Error('Open with ?export=1 for deterministic rendering.');
  const w=bound(Math.floor(width/16)*16,320,2560),h=w/16*9;
  if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false);
  if(mode!=='director')chooseMode('director');
  filmRunning=false;filmTime=bound(t,0,duration);directorScene(0);
  return {png:canvas.toDataURL('image/png'),at:filmTime,source:actualSource,size:[w,h]};
 }
 const audit={inspect,sourceOf,showOf,...(exporting?{renderFrame}:{}),
  ...(testMode?{navigationCheck:(pairs:readonly (readonly [number[],number[]])[])=>barriers?.diagnose(pairs),
   navigationFloor:(x:number,z:number)=>({floor:floor(x,z),bare:land.groundY(x,z)}),projectActor(id:Actor){const b=roots[id],p=new T.Box3().setFromObject(b).getCenter(v());
   const z=p.project(mode==='free'?free:film);return z.toArray();}}:{})};
 Object.assign(window,{wetlandExplorer:audit});
 const quality=$<HTMLSelectElement>('quality');
 function resize(){
  const w=Math.max(1,stage.clientWidth), factor=testMode?1:quality.value==='native'?2.25:quality.value==='light'?.85:1.35;
  const cells=Math.max(1,Math.floor(Math.min(2560,w*factor)/16));
  renderer.setSize(cells*16,cells*9,false);
 }
 quality.onchange=resize;if(!exporting)new ResizeObserver(resize).observe(stage);
 function loop(now:number){
  const dt=lastTick===null?0:Math.min(Math.max(0,(now-lastTick)/1000),.40);
  lastTick=now;
  try{
   if(mode==='free')roamScene(dt);else directorScene(dt);
   force=false;
   if(stage.dataset.ready!=='true'){stage.dataset.ready='true';report('');}
   requestAnimationFrame(loop);
  }catch(err){report('湿地暂时无法绘制。请重新打开文件或换支持 WebGL 2 的浏览器。');console.error(err);}
 }
 document.addEventListener('visibilitychange',()=>{
  lastTick=null;if(document.hidden){filmRunning=false;score?.stop();}
 });
 canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();report('浏览器暂停了图形环境；请重新打开 HTML。');nav.release();
 });
 selectActor('willow');moveTo('willow');resize();
 if(exporting){chooseMode('director');stage.dataset.ready='true';report('');}else requestAnimationFrame(loop);
}catch(err){
 report('需要支持 WebGL 2 的浏览器。若已经支持，请重新打开文件。');console.error(err);
}
