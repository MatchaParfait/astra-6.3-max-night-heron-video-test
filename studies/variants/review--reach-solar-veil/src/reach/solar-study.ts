// Standalone 8 s silent A/B, based on the 4b7a2ab screening path. Neither
// the delivered player nor the approved shot's camera/acting is changed.
import * as T from 'three';
import {applyAdultFeatherFinish} from '../adult-feather-finish';
import {frameReachCast} from './sequence-cast';
import {makeExpandedTerrain} from './terrain';
import {makeSwimWake} from './swim-wake';
import {createGuestCut} from './guest-cut';
import {createReachSwimmer} from './swimmer';
import {createCrownBreeze} from '../feature/crown-breeze';
import {reachCameraAt,reachRecoil,RIVER_KEY} from './route';
import {makeSolarVeil,sunCue} from './solar-veil';

const el=<E extends HTMLElement>(id:string)=>document.getElementById(id) as E;
const slot=el('screen'),range=el<HTMLInputElement>('scrub'),play=el('play');
const rate=el<HTMLSelectElement>('rate'),stamp=el<HTMLOutputElement>('time');
const a=el('base'),b=el('lit'),qa=new URLSearchParams(location.search).has('qa');
const begin=256,end=264,peak=259.16;
const tc=(n:number)=>'04:'+(n-240).toFixed(2);
try{
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(39,16/9,.06,250);
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.10;
 renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.setPixelRatio(1);renderer.setSize(qa?768:2560,qa?432:1440,false);
 slot.append(renderer.domElement);
 const key=new T.DirectionalLight(0xffdfb4,2.92);
 key.castShadow=true;key.shadow.mapSize.set(3072,2048);
 Object.assign(key.shadow.camera,{left:-12,right:12,top:10,bottom:-10,near:.10,far:88});
 key.shadow.normalBias=.013;key.shadow.bias=-.00011;key.shadow.camera.updateProjectionMatrix();
 scene.add(key,key.target,new T.HemisphereLight(0xdce9f3,0x6e6756,1.07));
 scene.fog=new T.Fog(0x879198,23,115);
 const direction=new T.Vector3(...RIVER_KEY).normalize().multiplyScalar(30);
 const wake=makeSwimWake(),arrivals=createGuestCut(wake.effect,true);
 const set=makeExpandedTerrain(scene,{detail:'art',disturbance:arrivals.effect});
 const actors=frameReachCast(scene,set.groundY,set.footingY,true,applyAdultFeatherFinish,
   {waiting:true,shoal:true,heart:true,hook:true,juvenile:true});
 const breeze=createCrownBreeze(actors.sites);
 const swimmer=createReachSwimmer(scene,wake,applyAdultFeatherFinish),guests=arrivals.place(scene,set.solids);
 const veil=makeSolarVeil();
 let at=peak,lit=true,running=false,base=begin,epoch=0,scale=1,request=0;
 function labels(){
  stamp.value=tc(at);range.value=String(at);range.setAttribute('aria-valuetext',stamp.value);
  play.textContent=running?'暂停':at>=end?'重播':'播放';
  play.setAttribute('aria-pressed',String(running));
  a.setAttribute('aria-pressed',String(!lit));b.setAttribute('aria-pressed',String(lit));
 }
 function draw(){
  const c=reachCameraAt(at),motion=reachRecoil(at);
  cam.position.set(...c.eye);cam.lookAt(new T.Vector3(...c.aim));
  cam.rotateX(motion.pitch);cam.rotateZ(motion.roll);
  cam.fov=c.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();
  key.target.position.set(c.aim[0],.31,c.aim[2]);
  key.position.copy(key.target.position).add(direction);
  breeze.restore();actors.pose(at);
  const physics=actors.physicalTime(at);
  breeze.apply(physics,1);swimmer.apply(physics,true,1);guests.pose(at,true);set.update(physics);
  renderer.render(scene,cam);
  if(lit)veil.draw(renderer,cam,at);
  labels();
  slot.dataset.frame=at.toFixed(4)+(lit?'B':'A');
 }
 const clock=()=>Math.min(end,base+Math.max(0,performance.now()-epoch)*.001*scale);
 function frame(){
  request=0;
  if(running){at=clock();if(at>=end)running=false;}
  draw();if(running)queue();
 }
 function queue(){if(!request)request=requestAnimationFrame(frame);}
 function start(t:number){at=base=t;epoch=performance.now();running=true;labels();queue();}
 function pause(t=at){running=false;at=t;labels();queue();}
 function compare(value:boolean){lit=value;labels();queue();}
 a.onclick=()=>compare(false);b.onclick=()=>compare(true);
 play.onclick=()=>running?pause():start(at>=end?begin:at);
 el('replay').onclick=()=>start(begin);el('peak').onclick=()=>pause(peak);
 rate.onchange=()=>{if(running){base=clock();epoch=performance.now();}scale=+rate.value;};
 range.oninput=()=>pause(+range.value);
 document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.repeat||e.target===rate)return;
  if(e.key.toLowerCase()==='a')compare(false);
  if(e.key.toLowerCase()==='b')compare(true);
  if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();play.click();}
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)pause();});
 if(qa)Object.assign(window,{solarStudy:(t:number,mode:boolean)=>{
  if(request)cancelAnimationFrame(request);
  request=0;running=false;at=T.MathUtils.clamp(t,begin,end);lit=mode;draw();
  return {...sunCue(cam,at),phase:at,lit,pixel:renderer.domElement.toDataURL()};
 }});
 labels();draw();slot.dataset.ready='true';el('wait').hidden=true;
}catch(e){
 el('wait').textContent='未能载入。请用支持 WebGL 2 的浏览器打开此文件。';
 console.error(e);
}
