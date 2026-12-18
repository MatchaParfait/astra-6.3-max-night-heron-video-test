import * as T from 'three';
import {dusk} from './blockout/sky';
import {buildBank} from './blockout/bank';
import {stageBirds,setCamera} from './blockout/layout';
import {act1} from './acts/ball';
import {act2} from './acts/dart';
import {act3} from './acts/peek';
import {act4} from './acts/startle';
import {applyAct5} from './acts/thief';
import {DURATION,actingTime,cameraTime,CUES} from './timeline';
import {clamp,ease} from './pose';
import {splash} from './river';

// Keep the locked study's grading/lights and the same stage constructors.
// This separate checkpoint leaves the static study and original film untouched.
const params=new URL(location.href).searchParams;
const capture=params.has('capture');
const film=params.has('film')||document.documentElement.dataset.view==='film';
const AA=!params.has('no-aa');
const dynamicShadow=!params.has('cached-shadow');
// Pace only station 5's approach, using the same monotone approved route.
// 1–4 and the water cues still use the original clock.
function routeTime(t:number) {
  if(!film)return cameraTime(t);
  const lead=5.55*(ease(t,42,49.3)-ease(t,49.3,DURATION));
  return cameraTime(t+lead);
}
const composite=document.createElement('canvas');
const ink=composite.getContext('2d')!;
const titleOpacity=(t:number)=>ease(t,1.09,1.78)-ease(t,5.24,6.75);
const endOpacity=(t:number)=>ease(t,56.08,58.88);

if(capture)document.body.classList.add('capture');
const screen=document.getElementById('screen')!;
const renderer=new T.WebGLRenderer({antialias:AA,preserveDrawingBuffer:capture});
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.105;
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
// Unlike the static study, the moving limbs need current shadows.
renderer.shadowMap.autoUpdate=dynamicShadow;
renderer.shadowMap.needsUpdate=true;
screen.append(renderer.domElement);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,16/9,.04,125);
scene.fog=new T.Fog(0x817a85,4.45,24);
scene.add(new T.HemisphereLight(0xd1e3f4,0x8c7c66,1.59));
function sun(color:number,strength:number,x:number,y:number,z:number){
  const lamp=new T.DirectionalLight(color,strength);lamp.position.set(x,y,z);scene.add(lamp);return lamp;
}
const key=sun(0xffe6c8,2.02,-5,8,4);
key.castShadow=true;
key.shadow.mapSize.set(2048,1024);
Object.assign(key.shadow.camera,{left:-11,right:11,top:8,bottom:-7,near:.02,far:32});
key.shadow.camera.updateProjectionMatrix();
key.shadow.bias=-.00033;
key.shadow.normalBias=.010;
sun(0xffd19e,2.52,2,3,-7);
sun(0xa5cdea,.87,5,3,5);
const stage=stageBirds(scene),bank=buildBank(scene,stage);
const waterAt=dusk(scene);
scene.updateMatrixWorld(true);


const actors=[act1,act2,act3,act4];
// Splash origin stays exactly on the surveyed pond plane. Only the material
// gets polygon bias to keep its rings visible on the coplanar reflector.
function waterCue(at:number, point:T.Vector3, seed:number, intensity:number) {
  const count=scene.children.length;
  const update=splash(scene,at,point,seed,intensity);
  for(const node of scene.children.slice(count)){
    if(node instanceof T.Mesh&&node.material instanceof T.MeshBasicMaterial){
      Object.assign(node.material,{polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
    }
  }
  return update;
}
const strikeAt=waterCue(CUES.strike,stage.strike,511,.94);
const startleAt=waterCue(CUES.jumpSplash,new T.Vector3(2.81,0,1.63),74,.65);
function pose(t:number) {
  const a=actingTime(t);
  for(const [index,actor] of actors.entries())stage.birds[index].pose(actor(a),t);
  applyAct5(stage.birds[4],a,t);
}
function draw(time:number){
  const t=clamp(time,0,DURATION);
  setCamera(camera,routeTime(t));pose(t);waterAt(t);strikeAt(t);startleAt(t);
  renderer.render(scene,camera);
}
function sample(time:number){
  const t=clamp(time,0,DURATION), ct=routeTime(t), at=actingTime(t);
  setCamera(camera,ct);pose(t);scene.updateMatrixWorld(true);
  const bill=stage.birds[1].billWorld(),delta=stage.strike.clone().sub(camera.position);
  const ray=new T.Raycaster(camera.position,delta.clone().normalize(),0,delta.length()-.002);
  const point=stage.strike.clone().project(camera);
  const fifth=stage.birds[4].billWorld();
  const fifthDelta=fifth.clone().sub(camera.position);
  const fifthRay=new T.Raycaster(camera.position,fifthDelta.clone().normalize(),0,fifthDelta.length()-.002);
  const fishPoint=fifth.clone().project(camera);
  const fifthVisible=Math.abs(fishPoint.x)<1&&Math.abs(fishPoint.y)<1&&Math.abs(fishPoint.z)<1&&
    fifthRay.intersectObjects(bank.blockers,false).length===0;
  const clear=ray.intersectObjects(bank.blockers,false).length===0;
  return {t,ct,at,bill:bill.toArray(),contact:stage.strike.toArray(),separation:bill.distanceTo(stage.strike),
    strikeInFrame:Math.abs(point.x)<1&&Math.abs(point.y)<1&&Math.abs(point.z)<1,strikeClear:clear,
    splashStarted:t>CUES.strike,fifthVisible};
}
function fit(){
  const w=capture?innerWidth:Math.min(1920,Math.round(screen.clientWidth*Math.min(devicePixelRatio,1.6)));
  renderer.setSize(w,Math.round(w*9/16),false);
}
fit();
function styledFrame(t:number){
  draw(t);
  const image=renderer.domElement;
  const intro=film?titleOpacity(t):0, outro=film?endOpacity(t):0;
  if(!intro&&!outro)return image;
  if(composite.width!==image.width||composite.height!==image.height){
    composite.width=image.width;composite.height=image.height;
  }
  const w=composite.width,h=composite.height;
  ink.globalAlpha=1;ink.drawImage(image,0,0);
  if(intro){
    ink.globalAlpha=intro;
    const x=w*.06,y=h*.15;
    ink.textBaseline='top';
    ink.shadowColor='#041118';ink.shadowBlur=w*.012;
    ink.fillStyle='#d7b885';ink.font='600 '+Math.round(w*.013)+'px monospace';
    ink.fillText('A RIVERBANK COMEDY',x,y);
    ink.font='600 '+Math.round(w*.05)+'px "Noto Serif CJK SC", serif';
    ink.fillStyle='#f2e8d6';ink.fillText('水边有五团东西',x,y+h*.037);
    ink.font='500 '+Math.round(w*.015)+'px "Noto Sans CJK SC", sans-serif';
    ink.fillText('夜鹭小剧场　/　第一场',x,y+h*.147);
    ink.shadowBlur=0;
  }
  if(outro){
    ink.globalAlpha=outro;ink.fillStyle='#050a0c';ink.fillRect(0,0,w,h);
  }
  ink.globalAlpha=1;
  return composite;
}
function frame(t:number,quality=.95){
  return styledFrame(t).toDataURL('image/jpeg',quality).split(',')[1];
}
function rendererInfo(){
  const gl=renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
  return {name:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),unmasked:!!ext};
}
if(capture){
  Object.assign(window,{motionReview:{duration:DURATION,cues:CUES,draw,sample,frame,rendererInfo}});
  draw(0);
}else{
  const play=document.querySelector<HTMLButtonElement>('#play')!;
  const scrub=document.querySelector<HTMLInputElement>('#scrub')!;
  const timer=document.querySelector<HTMLOutputElement>('output')!;
  scrub.max=String(DURATION);
  let t=0,start=0,running=false;
  if(film){
    composite.setAttribute('aria-hidden','true');
    screen.append(composite);
  }
  const show=()=>{
    if(film){
      const styled=styledFrame(t);
      renderer.domElement.style.display=styled===renderer.domElement?'block':'none';
      composite.style.display=styled===composite?'block':'none';
    }else draw(t);
    scrub.value=String(t);timer.value=t.toFixed(2)+' s';
  };
  const seek=(next:number)=>{t=next;start=performance.now()-1000*t;show();};
  const tick=(now:number)=>{
    if(!running)return;
    t=clamp((now-start)/1000,0,DURATION);show();
    if(t===DURATION){running=false;play.textContent='重播';}else requestAnimationFrame(tick);
  };
  const toggle=()=>{
    running=!running;play.textContent=running?'暂停':'播放';
    if(running){if(t===DURATION)t=0;start=performance.now()-t*1000;requestAnimationFrame(tick);}
  };
  play.onclick=toggle;scrub.oninput=()=>seek(Number(scrub.value));
  document.querySelectorAll<HTMLButtonElement>('[data-seek]').forEach(b=>b.onclick=()=>seek(Number(b.dataset.seek)));
  window.addEventListener('resize',()=>{fit();show();});
  window.addEventListener('keydown',e=>{
    if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement)&&e.target!==scrub){e.preventDefault();toggle();}
  });
  show();
}
