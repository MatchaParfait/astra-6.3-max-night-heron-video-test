import * as T from 'three';
import {makeFeatureActors} from './actors';
import {makeFeatureTerrain} from './terrain';
import {FEATURE_RUNTIME,CHAPTERS,RIVER_KEY,cameraAt,cameraRecoil,pierPhysical} from './route';
import {clamp,ease} from '../pose';
import {installCoveResponse} from '../cove/shared';

const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const find=<E extends HTMLElement>(id:string)=>document.getElementById(id) as E;
const world=new T.Scene(),cam=new T.PerspectiveCamera(36,16/9,.04,140);
const flags=new URLSearchParams(location.search),review=flags.has('review'),detail=!flags.has('classic-look'),poseOnly=flags.has('pose-only');
const stage=find('screen'),button=find<HTMLButtonElement>('play'),scrub=find<HTMLInputElement>('scrub'),
 chooser=find<HTMLSelectElement>('speed'),caption=find('notice'),timer=find<HTMLOutputElement>('time');
try{
 const render=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
 render.outputColorSpace=T.SRGBColorSpace;render.toneMapping=T.ACESFilmicToneMapping;
 render.toneMappingExposure=1.06;
 render.shadowMap.enabled=true;render.shadowMap.type=T.PCFSoftShadowMap;
 stage.append(render.domElement);
 render.domElement.setAttribute('aria-label','从林冠沿夜鹭栈桥到内湾的连续运镜灰盒');
 world.fog=new T.Fog(0x8b8790,9.8,43.0);
 world.add(new T.HemisphereLight(0xdfebff,0x514d42,.79));
 const sun=new T.DirectionalLight(0xffd59f,3.85);
 const solar=V(...RIVER_KEY).normalize().multiplyScalar(27.0);
 const shadowWidth=Math.min(render.capabilities.maxTextureSize,review?1536:4096);
 const shadowHeight=Math.min(render.capabilities.maxTextureSize,review?1024:3072);
 sun.castShadow=true;sun.shadow.mapSize.set(shadowWidth,shadowHeight);
 Object.assign(sun.shadow.camera,{left:-14,right:14,top:10,bottom:-10,near:.15,far:55});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.009;sun.shadow.bias=-.00022;
 world.add(sun,sun.target);
 const fill=new T.DirectionalLight(0xafceef,.61);
 fill.position.set(6,7,-9);world.add(fill);
 const terrain=makeFeatureTerrain(world);
 const actors=makeFeatureActors(world,terrain.groundY,detail);
 const polished=installCoveResponse(world,render,terrain.solids,{skyIntensity:.225,visiblePairs:6});
 const feet=actors.cast.flatMap(b=>actors.footRig(b).map(l=>l.foot));
 function lightAt(camHeight:number,x:number,z:number){
  // The light direction never follows camera; only the shadow window drifts.
  // World-space texel snapping resists shimmer on bridge planks and foliage.
  const width=7.8+6.0*ease(camHeight,1.9,5.20);
  const unit=width*2/shadowWidth,snap=(n:number)=>Math.round(n/unit)*unit;
  sun.target.position.set(snap(x),.50,snap(z));
  sun.position.copy(sun.target.position).add(solar);
  Object.assign(sun.shadow.camera,{left:-width,right:width,top:width*.72,bottom:-width*.72});
  sun.shadow.camera.updateProjectionMatrix();
 }
 let at=0,running=false,anchor=0,wall=0,rate=1,queued=false,activeZone=-1;
 const controls=CHAPTERS.map(([t,label])=>{
  const b=document.createElement('button');b.textContent=label;
  b.type='button';b.onclick=()=>{running=false;seek(t);status();request();};
  find('chapters').append(b);return b;
 });
 scrub.max=String(FEATURE_RUNTIME);
 const time=(value:number)=>{
  const sec=Math.floor(value),ms=Math.floor((value-sec)*100+.00001);
  return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')+'.'+String(ms).padStart(2,'0');
 };
 function setCamera(t:number){
  const c=cameraAt(t),r=cameraRecoil(t);
  cam.position.set(...c.eye);cam.lookAt(V(...c.aim));cam.rotateX(r.pitch);cam.rotateZ(r.roll);
  cam.fov=c.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();
  lightAt(c.eye[1],c.aim[0],c.aim[2]);
  return c;
 }
 function status(){button.textContent=running?'暂停':at>=FEATURE_RUNTIME?'重播':'播放';button.setAttribute('aria-pressed',String(running));}
 function draw(t:number){
  setCamera(t);actors.pose(t);terrain.update(t);world.updateMatrixWorld(true);polished.update(feet);render.render(world,cam);
  let i=0;while(i<CHAPTERS.length-1&&t>=CHAPTERS[i+1][0])i++;
  if(i!==activeZone){
   activeZone=i;controls.forEach((b,index)=>b.setAttribute('aria-current',index===i?'true':'false'));
  }
  timer.value=time(t)+' / 03:58';
  scrub.value=String(t);
 }
 function seek(t:number){at=clamp(t,0,FEATURE_RUNTIME);draw(at);}
 function sampleTime(now:number){return clamp(anchor+(now-wall)*rate/1000,0,FEATURE_RUNTIME);}
 function request(){if(!queued){queued=true;requestAnimationFrame(update);}}
 function update(now:number){
  queued=false;
  if(running){
   at=sampleTime(now);draw(at);
   if(at<FEATURE_RUNTIME){request();return;}
   running=false;
  }else draw(at);
  status();
 }
 button.onclick=()=>{
  if(running){at=sampleTime(performance.now());running=false;request();status();return;}
  if(at>=FEATURE_RUNTIME)at=0;
  anchor=at;wall=performance.now();running=true;status();request();
 };
 chooser.onchange=()=>{
  if(running){at=sampleTime(performance.now());anchor=at;wall=performance.now();}
  rate=Number(chooser.value);
 };
 scrub.oninput=()=>{running=false;at=Number(scrub.value);request();};
 new ResizeObserver(()=>{
   const w=stage.clientWidth;
  // Canvas pixels are an exact 16:9 raster. CSS does the display sizing.
  const raw=review?w*Math.min(devicePixelRatio,1.15):Math.min(2560,w*2.5);
  const cells=Math.max(1,Math.floor(raw/16));
  render.setPixelRatio(1);cam.aspect=16/9;
  render.setSize(cells*16,cells*9,false);if(!poseOnly)request();
 }).observe(stage);
 function probe(t:number,drawFrame=true){
  running=false;at=clamp(t,0,FEATURE_RUNTIME);
  if(drawFrame){draw(at);status();}
  else{setCamera(at);actors.pose(at);terrain.update(at);}
  world.updateMatrixWorld(true);
  const bird=actors.cast.map(b=>{
   const box=new T.Box3().setFromObject(b.root);
   const marks=[b.head.getWorldPosition(V(0,0,0)),b.billWorld(),V(box.min.x,box.min.y,b.root.position.z),V(box.max.x,box.max.y,b.root.position.z)];
   const foot=actors.footRig(b);
   return {xyz:b.root.position.toArray(),bill:b.billWorld().toArray(),feet:foot.map(l=>l.foot.getWorldPosition(V(0,0,0)).toArray()),
    footAngles:foot.map(l=>[l.foot.rotation.x,l.foot.rotation.y,l.foot.rotation.z]),
    image:marks.map(point=>point.clone().project(cam).toArray())};
  });
  const fish=actors.cast[4].head.children.find(o=>o instanceof T.Group&&o.children.length===5);
  const reveal=fish?[.077,.145,.19].map(x=>{
   const target=fish.localToWorld(V(x,-.035,.02)),offset=target.clone().sub(cam.position);
   const image=target.clone().project(cam).toArray();
   const occluder=new T.Raycaster(cam.position,offset.clone().normalize(),.03,offset.length()-.02)
    .intersectObjects(terrain.group.children,true)[0]?.object.name||null;
   return {image,occluder};
  }):[];
  return {t:at,fxImage:actors.fork.position.clone().project(cam).toArray(),forkGrip:actors.gripYoung().distanceTo(actors.fork.position),directGrip:actors.grip2().distanceTo(actors.straight.position),straight:actors.straight.position.toArray(),camera:cameraAt(at),p:cam.position.toArray(),r:cameraRecoil(at),slow:pierPhysical(at),reveal,
   ground:terrain.groundY(cam.position.x,cam.position.z),fork:actors.fork.position.toArray(),
   twigGround:terrain.groundY(actors.fork.position.x,actors.fork.position.z),strike:actors.strike.toArray(),bird};
 }
 const metadata={terrain:'continuous',status:'first high-quality integration; in review',detail,review};
 function motion(t:number){
  setCamera(t);actors.pose(t);world.updateMatrixWorld(true);
  return {q:actors.cast.map(b=>[...b.root.position.toArray(),...b.billWorld().toArray()]),
    fork:actors.fork.position.toArray(),direct:actors.straight.position.toArray(),
    grip:actors.gripYoung().distanceTo(actors.fork.position),
    grip2:actors.grip2().distanceTo(actors.straight.position)};
 }
 (window as unknown as {featureReview:unknown}).featureReview={probe,motion,metadata,groundY:terrain.groundY};
 stage.dataset.ready='true';if(!poseOnly)request();
}catch(error){
 caption.textContent='这个预览需要 WebGL 2。若浏览器仍打不开，保留错误以便检查。';
 console.error(error);
}
