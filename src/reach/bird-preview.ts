import * as T from 'three';
import {frameReachCast} from './sequence-cast';
import {makeExpandedTerrain} from './terrain';
import {reachCameraAt,reachRecoil,REACH_RUNTIME,RIVER_KEY} from './route';
import {createCrownBreeze} from '../feature/crown-breeze';
import {applyAdultFeatherFinish} from '../adult-feather-finish';
import {shelduckWake} from './shelduck-swim';
import {windows,stageBirds,type Guest} from './bird-staging';

const $=<E extends HTMLElement>(id:string)=>document.getElementById(id) as E;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const holder=$('screen'),scrub=$<HTMLInputElement>('scrub'),time=$<HTMLOutputElement>('time');
const go=$<HTMLButtonElement>('play'),rate=$<HTMLSelectElement>('rate'),note=$('note');
const args=new URLSearchParams(location.search);
const stamp=(n:number)=>{
 const k=Math.round(n*100);
 return '0'+Math.floor(k/6000)+':'+(k%6000/100).toFixed(2).padStart(5,'0');
};
try{
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.10;
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFSoftShadowMap;holder.append(renderer.domElement);
 const scene=new T.Scene(),shot=new T.PerspectiveCamera(39,16/9,.06,250);
 const key=new T.DirectionalLight(0xffdfb4,2.92);
 key.castShadow=true;key.shadow.mapSize.set(3072,2048);
 Object.assign(key.shadow.camera,{left:-12,right:12,top:10,bottom:-10,near:.10,far:88});
 key.shadow.normalBias=.013;key.shadow.bias=-.00011;key.shadow.camera.updateProjectionMatrix();
 scene.add(key,key.target,new T.HemisphereLight(0xdce9f3,0x6e6756,1.07));
 scene.fog=new T.Fog(0x879198,23.0,115.0);
 const direction=v(...RIVER_KEY).normalize().multiplyScalar(30);
 // None of these excerpts intersects the R3.3 swimmer's active window.
 const wake=shelduckWake();
 const set=makeExpandedTerrain(scene,{detail:'art',disturbance:wake.effect});
 const cast=frameReachCast(scene,set.groundY,set.footingY,true,applyAdultFeatherFinish);
 const wind=createCrownBreeze(cast.sites);
 const guests=stageBirds(scene,set.solids,wake);
 let excerpt:typeof windows[number]=windows[0],at=Number(excerpt.key),playing=false,added=true;
 let base=at,started=0,speed=1,queued=false;
 function pose(t:number){
  const c=reachCameraAt(t),r=reachRecoil(t);
  shot.position.set(...c.eye);shot.lookAt(v(...c.aim));shot.rotateX(r.pitch);shot.rotateZ(r.roll);
  shot.fov=c.fov;shot.updateProjectionMatrix();shot.updateMatrixWorld();
  key.target.position.set(c.aim[0],.31,c.aim[2]);key.position.copy(key.target.position).add(direction);
  wind.restore();cast.pose(t);
  const physics=cast.physicalTime(t);
  wind.apply(physics,1);
  guests.pose(t,added);set.update(physics);
 }
 function labels(){
  time.value=stamp(at);scrub.value=String(at);
  go.textContent=playing?'暂停':at>=excerpt.end?'重播':'播放';
  go.setAttribute('aria-pressed',String(playing));
 }
 function paint(){pose(at);renderer.render(scene,shot);labels();}
 const clock=(t:number)=>Math.min(excerpt.end,base+Math.max(0,t-started)*speed/1000);
 function next(t:number){
  queued=false;if(playing){at=clock(t);if(at>=excerpt.end)playing=false;}
  paint();if(playing)request();
 }
 function request(){if(!queued){queued=true;requestAnimationFrame(next);}}
 function start(t:number){at=base=t;started=performance.now();playing=true;labels();request();}
 function display(enable:boolean){
  added=enable;
  $('before').setAttribute('aria-pressed',String(!added));$('after').setAttribute('aria-pressed',String(added));
  note.textContent=added?excerpt.note:'原片对照：时间和机位保持一致，只拿掉本段新来的鸟及它的影子和水纹。';
  request();
 }
 function select(id:Guest){
  playing=false;
  excerpt=windows.find(w=>w.id===id)!;
  scrub.min=String(excerpt.start);scrub.max=String(excerpt.end);
  at=excerpt.key;labels();
  for(const w of windows)$(w.id).setAttribute('aria-current',String(w.id===id));
  display(true);
 }
 for(const w of windows){
  const b=document.createElement('button');b.id=w.id;b.type='button';b.onclick=()=>select(w.id);
  const section=document.createElement('b'),subtitle=document.createElement('span');
  section.textContent=w.name;subtitle.textContent=w.gloss+'  '+stamp(w.start).slice(0,5)+'–'+stamp(w.end).slice(0,5);
  b.append(section,subtitle);$('chapters').append(b);
 }
 go.onclick=()=>{
  if(playing){at=clock(performance.now());playing=false;labels();request();}
  else start(at>=excerpt.end?excerpt.start:at);
 };
 $('before').onclick=()=>display(false);$('after').onclick=()=>display(true);
 $('replay').onclick=()=>{speed=1;rate.value='1';start(excerpt.start);};
 $('mark').onclick=()=>{playing=false;at=excerpt.key;labels();request();};
 scrub.oninput=()=>{playing=false;at=Number(scrub.value);labels();request();};
 rate.onchange=()=>{
  if(playing){at=base=clock(performance.now());started=performance.now();}
  speed=Number(rate.value);
 };
 window.addEventListener('keydown',e=>{
  if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement||e.target instanceof HTMLButtonElement)return;
  if(e.code==='Space'){e.preventDefault();go.click();}
 });
 const resize=()=>{
  const k=Math.max(1,Math.floor(Math.min(2560,holder.clientWidth*(args.has('review')?1:2.40))/16));
  if(renderer.domElement.width!==k*16||renderer.domElement.height!==k*9){
   renderer.setSize(k*16,k*9,false);request();
  }
 };
 if(args.has('audit')){
  function probe(t:number,id:Guest){
   pose(t);scene.updateMatrixWorld(true);
   const root=guests.roots[id];
   const feat=guests.features()[id].map(p=>{
    const dir=p.clone().sub(shot.position);
    const ray=new T.Raycaster(shot.position,dir.clone().normalize(),.04,dir.length()-.01);
    const block=ray.intersectObjects([set.group,...cast.sites.map(s=>s.root)],true)
      .find(h=>{let q:T.Object3D|null=h.object;while(q){if(!q.visible)return false;q=q.parent;}return true;});
    const mark=p.clone().project(shot);
    return {world:p.toArray(),px:[(1+mark.x)*1280,(1-mark.y)*720],blocked:block?.object.name??null};
   });
   const bounds=new T.Box3(),p=v();root.traverseVisible(o=>{
    if(!(o instanceof T.Mesh)||o.material instanceof T.ShaderMaterial)return;
    const a=o.geometry.getAttribute('position');
    for(let i=0;i<a.count;i++){
     o.getVertexPosition(i,p).applyMatrix4(o.matrixWorld);if(p.y<0)continue;
     p.project(shot);bounds.expandByPoint(p.set((1+p.x)*1280,(1-p.y)*720,p.z));
    }
   });
   return {t,id,feat,scale:root.scale.y,root:root.position.toArray(),
    box:[bounds.min.x,bounds.min.y,bounds.max.x,bounds.max.y],camera:reachCameraAt(t)};
  }
  Object.assign(window,{birdStudy:{probe,landings:guests.landings,runtime:REACH_RUNTIME}});
 }
 select('pond');resize();new ResizeObserver(resize).observe(holder);
 holder.dataset.ready='true';
}catch(error){$('notice').textContent='需要支持 WebGL 2 的浏览器。';console.error(error);}
