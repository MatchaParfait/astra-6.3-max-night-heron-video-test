import * as T from 'three';
import {applyAdultFeatherFinish} from '../adult-feather-finish';
import {createCrownBreeze} from '../feature/crown-breeze';
import {frameReachCast} from './sequence-cast';
import {makeExpandedTerrain} from './terrain';
import {makeSwimWake} from './swim-wake';
import {createGuestCut} from './guest-cut';
import {createReachSwimmer} from './swimmer';
import {reachCameraAt,reachRecoil,RIVER_KEY} from './route';
import {installMidJuvenile,MID_SHOT} from './mid-juvenile';

const get=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E;
const flags=new URLSearchParams(location.search);
const [from,to]=MID_SHOT;
const stamp=(t:number)=>{
 const keys=Math.round(t*100),pad=(n:number)=>String(n).padStart(2,'0');
 return pad(Math.floor(keys/6000))+':'+pad(Math.floor(keys/100)%60)+'.'+pad(keys%100);
};
const stage=get('screen'),notice=get('notice'),slider=get<HTMLInputElement>('scrub'),speed=get<HTMLSelectElement>('rate');
const toggle=get<HTMLButtonElement>('play'),old=get('old'),compare=get('rev'),time=get('time');
slider.min=String(from);slider.max=String(to);slider.value=String(from);
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(39,16/9,.06,250);

try{
 // Same order, geometry and lights as reach/previs.ts at 4b7a2ab.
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
 const wake=makeSwimWake(),arrivals=createGuestCut(wake.effect,true);
 const terrain=makeExpandedTerrain(scene,{detail:'art',disturbance:arrivals.effect});
 let revised=true,playing=false,queued=false;
 let at:number=from,wall=0,anchor:number=from,multiplier=1;
 const actors=frameReachCast(scene,terrain.groundY,terrain.footingY,true,applyAdultFeatherFinish,
  {waiting:true,shoal:true,heart:true,hook:true,juvenile:true});
 const breeze=createCrownBreeze(actors.sites);
 const swimmer=createReachSwimmer(scene,wake,applyAdultFeatherFinish);
 const guests=arrivals.place(scene,terrain.solids);
 installMidJuvenile(actors.sites[4],()=>revised);
 function sceneAt(t:number,paint:boolean){
   const c=reachCameraAt(t),recoil=reachRecoil(t);
   cam.position.set(...c.eye);cam.lookAt(v(...c.aim));cam.rotateX(recoil.pitch);cam.rotateZ(recoil.roll);
   cam.fov=c.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();
   key.target.position.set(c.aim[0],.31,c.aim[2]);key.position.copy(key.target.position).add(direction);
   breeze.restore();actors.pose(t);
   const physics=actors.physicalTime(t);
   breeze.apply(physics,1);swimmer.apply(physics,true,1);guests.pose(t,true);terrain.update(physics);
   if(paint)renderer.render(scene,cam);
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
 function seek(t:number){playing=false;at=t;ui();request();}
 toggle.onclick=()=>{if(playing)seek(filmTime(performance.now()));else run(at>=to?from:at);};
 get('replay').onclick=()=>run(from);
 document.querySelectorAll<HTMLButtonElement>('[data-at]').forEach(mark=>{mark.onclick=()=>seek(Number(mark.dataset.at));});
 old.onclick=()=>{revised=false;ui();request();};
 compare.onclick=()=>{revised=true;ui();request();};
 slider.oninput=()=>seek(Number(slider.value));
 speed.onchange=()=>{
   if(playing){anchor=at=filmTime(performance.now());wall=performance.now();}
   multiplier=Number(speed.value);
 };
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)seek(filmTime(performance.now()));});
 new ResizeObserver(()=>{
   const w=Math.max(1,stage.clientWidth),buffer=flags.has('review')?w:Math.min(2560,w*2.40);
   const cells=Math.max(1,Math.floor(buffer/16));
   renderer.setPixelRatio(1);renderer.setSize(cells*16,cells*9,false);request();
 }).observe(stage);
 if(flags.has('audit')){
  const bird=actors.sites[4],body=bird.head.parent!;
  const feet=body.children.filter(o=>o instanceof T.Group&&o.children.length===8&&o.children.every(p=>p instanceof T.Mesh));
  const eye=bird.head.children.find(o=>o instanceof T.Group&&o.children.length===3&&Math.abs(o.position.x-.187)<.001)!;
  const read=()=>{
    const cast=actors.sites.map(b=>{
     b.root.updateMatrixWorld(true);
     return [b.root.matrixWorld.toArray(),b.head.matrixWorld.toArray(),b.billWorld().toArray()];
    });
    const head=bird.head.getWorldPosition(v()).project(cam);
    return {at,revised,playing,cast,view:cam.matrixWorld.toArray(),fov:cam.fov,
      feet:feet.map(o=>o.matrixWorld.toArray()),tip:bird.billWorld().project(cam).toArray(),
      head:head.toArray(),blink:1-eye.children[1].scale.y,look:eye.children[1].children[1].position.x,
      pitch:bird.head.rotation.x,yaw:bird.head.rotation.y,shoulder:body.children[0].rotation.x};
  };
  (window as unknown as {midStudy:unknown}).midStudy={read,sample:(t:number,b:boolean,draw=true)=>{
    revised=b;playing=false;at=T.MathUtils.clamp(t,0,281);sceneAt(at,draw);ui();return read();
  }};
 }
 notice.hidden=true;stage.dataset.ready='true';ui();request();
}catch(err){
 notice.hidden=false;notice.textContent='本地播放需要 WebGL 2，请换用支持它的浏览器。';console.error(err);
}
