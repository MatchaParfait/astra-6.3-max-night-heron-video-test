import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {frameReachCast} from './sequence-cast';
import {makeExpandedTerrain} from './terrain';
import {reachCameraAt,reachRecoil,REACH_RUNTIME,RIVER_KEY} from './route';
import {createCrownBreeze} from '../feature/crown-breeze';
import {applyAdultFeatherFinish} from '../adult-feather-finish';
import {makeRuddyShelduck} from './ruddy-shelduck';
import {AMBIENT,PLATE,REFERENCE,shelduckPose,shelduckWake} from './shelduck-swim';

const $=<E extends HTMLElement>(id:string)=>document.getElementById(id) as E;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const holder=$('screen'),scrub=$<HTMLInputElement>('scrub'),time=$<HTMLOutputElement>('time');
const go=$<HTMLButtonElement>('play'),rate=$<HTMLSelectElement>('rate'),note=$('note');
const args=new URLSearchParams(location.search),audit=args.has('audit');
const modes=['shot','empty','detail','study'] as const;
type Mode=typeof modes[number];
const stamp=(n:number)=>{
  const k=Math.round(n*100);
  return '0'+Math.floor(k/6000)+':'+(k%6000/100).toFixed(2).padStart(5,'0');
};
try{
  // Match the R3.3 theatrical view exactly; no camera or cast forks.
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
  const wake=shelduckWake();
  const set=makeExpandedTerrain(scene,{detail:'art',disturbance:wake.effect});
  const cast=frameReachCast(scene,set.groundY,set.footingY,true,applyAdultFeatherFinish);
  const wind=createCrownBreeze(cast.sites);
  const duck=makeRuddyShelduck(scene);
  const close=new T.PerspectiveCamera(31,16/9,.03,250);
  const orbit=new OrbitControls(close,renderer.domElement);
  orbit.enableDamping=false;orbit.enablePan=false;orbit.minDistance=1.65;orbit.maxDistance=7.5;
  const studio=new T.Scene();studio.background=new T.Color(0x34515b);
  const soft=new T.DirectionalLight(0xffead2,2.45),edge=new T.DirectionalLight(0xcbe1ff,2.5);
  soft.position.set(3,4,-4);edge.position.set(-3,2,4);
  studio.add(soft,edge,new T.HemisphereLight(0xe8f5ff,0x948977,1.32));
  const disk=new T.Mesh(new T.CircleGeometry(1.71,112),new T.MeshBasicMaterial({
    color:0x9ddad8,side:T.DoubleSide,transparent:true,opacity:.088,depthWrite:false}));
  disk.rotation.x=-Math.PI/2;studio.add(disk);
  const rim=new T.Mesh(new T.RingGeometry(1.698,1.704,112),new T.MeshBasicMaterial({
    color:0x96c8c7,side:T.DoubleSide,transparent:true,opacity:.61,depthWrite:false}));
  rim.rotation.x=-Math.PI/2;studio.add(rim);
  let mode:Mode='shot',at=Number(REFERENCE),running=false,start=0,base=at,
    speed=1,queued=false,tracking=false;
  const end=PLATE[1],begin=PLATE[0];
  const focus=()=>mode==='detail'||mode==='study';
  function centre(){
    const p=duck.rig.position;
    return v(p.x,mode==='study'?.108:.33,p.z);
  }
  function aimClose(reset=false){
    tracking=true;
    const to=centre(),offset=reset?v(.123,mode==='study'?.35:.55,mode==='study'?-3.29:-3.17):
      close.position.clone().sub(orbit.target);
    close.position.copy(to).add(offset);orbit.target.copy(to);
    orbit.minPolarAngle=.12;orbit.maxPolarAngle=mode==='study'?Math.PI-.03:Math.PI/2-.035;
    orbit.update();tracking=false;
  }
  function pose(t:number){
    const c=reachCameraAt(t),r=reachRecoil(t);
    shot.position.set(...c.eye);shot.lookAt(v(...c.aim));shot.rotateX(r.pitch);shot.rotateZ(r.roll);
    shot.fov=c.fov;shot.updateProjectionMatrix();shot.updateMatrixWorld();
    key.target.position.set(c.aim[0],.31,c.aim[2]);key.position.copy(key.target.position).add(direction);
    wind.restore();cast.pose(t);
    const physics=cast.physicalTime(t);
    wind.apply(physics,1);
    const p=shelduckPose(t);duck.apply(p);
    duck.rig.visible=t>=AMBIENT[0]&&t<=AMBIENT[1]&&mode!=='empty';
    wake.apply(duck.rig.visible?p:undefined);set.update(physics);
    disk.position.set(p.x,0,p.z);rim.position.copy(disk.position);
  }
  function output(){
    time.value=stamp(at);scrub.value=String(at);
    go.textContent=running?'暂停':at>=end?'重播':'播放';
    go.setAttribute('aria-pressed',String(running));
  }
  function paint(reset=false){
    pose(at);
    if(focus())aimClose(reset);
    renderer.render(mode==='study'?studio:scene,focus()?close:shot);
    output();
  }
  const now=(sec:number)=>Math.min(end,base+Math.max(0,sec-start)*speed/1000);
  function frame(sec:number){
    queued=false;
    if(running){at=now(sec);if(at>=end)running=false;}
    paint();
    if(running)request();
  }
  function request(){if(!queued){queued=true;requestAnimationFrame(frame);}}
  function view(m:Mode,render=true){
    mode=m;orbit.enabled=focus();holder.classList.toggle('free',focus());
    const owner=mode==='study'?studio:scene;
    if(duck.rig.parent!==owner)owner.add(duck.rig);
    for(const key of modes)$(key).setAttribute('aria-pressed',String(key===mode));
    note.textContent=mode==='shot'?'后方水面，赤麻鸭向左游出画面。切换「原画」可对照同一时刻。':
      mode==='empty'?'原机位对照，不含赤麻鸭及其水纹。':
      mode==='detail'?'拖动画面环绕，滚轮缩放。这里单独靠近赤麻鸭，未改变正片运镜。':
      '拖动画面环绕，滚轮缩放。半透明圆盘标记水面，圆盘下方是交替划水的黑蹼。';
    if(render)paint(true);
  }
  for(const id of modes)$(id).onclick=()=>view(id);
  orbit.addEventListener('change',()=>{if(!tracking&&focus()&&!running)request();});
  function play(t:number){
    at=base=t;start=performance.now();running=true;output();request();
  }
  go.onclick=()=>{
    if(running){at=now(performance.now());running=false;output();request();}
    else play(at>=end?begin:at);
  };
  $('replay').onclick=()=>{speed=1;rate.value='1';play(begin);};
  $('target').onclick=()=>{running=false;at=REFERENCE;view('shot');};
  rate.onchange=()=>{
    if(running){at=base=now(performance.now());start=performance.now();}
    speed=Number(rate.value);
  };
  scrub.oninput=()=>{running=false;at=Number(scrub.value);output();request();};
  window.addEventListener('keydown',e=>{
    if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement||e.target instanceof HTMLButtonElement)return;
    if(e.code==='Space'){e.preventDefault();go.click();}
  });
  const resize=()=>{
    const cells=Math.max(1,Math.floor(Math.min(2560,holder.clientWidth*2.4)/16));
    const canvas=renderer.domElement;
    if(canvas.width!==cells*16||canvas.height!==cells*9){
      renderer.setSize(cells*16,cells*9,false);request();
    }
  };
  // The diagnostic is compiled into the sample, never the production cut.
  if(audit){
    function bounds(root:T.Object3D,water=false){
      const px=new T.Box3(),world=new T.Box3(),local=new T.Box3();
      const vec=v(),inv=root.matrixWorld.clone().invert();
      root.traverseVisible(o=>{
        if(!(o instanceof T.Mesh)||o.material instanceof T.ShaderMaterial)return;
        const a=o.geometry.getAttribute('position');
        for(let i=0;i<a.count;i++){
          o.getVertexPosition(i,vec).applyMatrix4(o.matrixWorld);
          local.expandByPoint(vec.clone().applyMatrix4(inv));
          if(water&&vec.y<0)continue;
          world.expandByPoint(vec);vec.project(shot);
          px.expandByPoint(vec.set((vec.x+1)*1280,(1-vec.y)*720,vec.z));
        }
      });
      return {local:local.getSize(v()).toArray(),world:world.getSize(v()).toArray(),
        plate:[px.min.x,px.min.y,px.max.x,px.max.y],
        px:px.getSize(v()).toArray().slice(0,2),distance:root.position.distanceTo(shot.position)};
    }
    function probe(t:number,detail=false){
      pose(t);scene.updateMatrixWorld(true);
      const p=duck.skull.getWorldPosition(v()),q=duck.rig.position.clone(),view=p.clone().sub(shot.position);
      const head=p.clone().project(shot),root=q.clone().project(shot);
      const path=duck.rig.localToWorld(v(0,.15,-1.224)).project(shot);
      const ray=new T.Raycaster(shot.position,view.clone().normalize(),.04,view.length()-.035);
      const occluded=detail?ray.intersectObjects([set.group,...cast.sites.map(s=>s.root)],true)[0]?.object.name??null:null;
      return {t,root:q.toArray(),head:p.toArray(),ndc:[head.toArray(),root.toArray(),path.toArray()],
        occluded,site:set.probeSurface(q.x,q.z).type,
        legs:duck.legs.map(o=>new T.Box3().setFromObject(o.foot,true).max.y),
        ...(detail?{duck:bounds(duck.rig,true),adult:bounds(cast.sites[1].root),
          juvenile:bounds(cast.sites[4].root),camera:reachCameraAt(t),vanes:duck.vaneCount}:{})};
    }
    Object.assign(window,{shelduckAudit:{probe,runtime:REACH_RUNTIME,sample:(t:number,m:Mode='shot')=>{
      running=false;at=t;view(m);return time.value;
    }}});
  }
  view('shot',false);
  resize();new ResizeObserver(resize).observe(holder);
  request();holder.dataset.ready='true';
}catch(error){
  $('notice').textContent='需要支持 WebGL 2 的浏览器。';
  console.error(error);
}
