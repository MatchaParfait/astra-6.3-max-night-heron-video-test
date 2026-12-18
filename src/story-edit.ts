import * as T from 'three';
import {dusk} from './blockout/sky';
import {buildBank} from './blockout/bank';
import {stageBirds,setCamera} from './blockout/layout';
import {act1} from './acts/ball';
import {act2} from './acts/dart';
import {act3} from './acts/peek';
import {act4} from './acts/startle';
import {applyAct5} from './acts/thief';
import {STORY_DURATION as DURATION,STORY_CUES as CUES,STORY_CHAPTERS,storyCameraTime,storyActionTime} from './story-timing';
import {buildStoryWakes} from './story-wakes';
import {storyReaction} from './story-reactions';
import {storyBirdIdle} from './story-bird-idle';
import {applyStoryCameraMotion,storyCameraOffset} from './story-camera-motion';
import {beat,clamp,ease} from './pose';
import {splash} from './river';

// Keep the locked study's grading/lights and the same stage constructors.
// This separate edit leaves every earlier preview and the locked spatial route untouched.
const params=new URL(location.href).searchParams;
const capture=params.has('capture');
const AA=!params.has('no-aa');
const dynamicShadow=!params.has('cached-shadow');
// Comparison switches only exist on capture pages used for QA.
const details={camera:!capture||!params.has('steady-camera'),wind:!capture||!params.has('still-grass'),
  birds:!capture||!params.has('still-birds')};

const composite=document.createElement('canvas');
const ink=composite.getContext('2d')!;
const titleOpacity=(t:number)=>ease(t,2.25,3.35)-ease(t,5.25,6.80);
const endOpacity=(t:number)=>ease(t,100.25,103.9);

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
const strikeAt=waterCue(CUES.strike-.004,stage.strike,511,.94);
const wakeAt=buildStoryWakes(scene,{echoAt:CUES.wakeCallback});
function pose(t:number) {
  for(const [index,actor] of actors.entries()){
    const base=storyReaction(index,actor(storyActionTime(index,t)),t);
    if(index===0){
      const redirect=ease(t,11.90,12.04)*(1-ease(t,12.24,12.53));
      base.pupil=(base.pupil??0)*(1-redirect)+.91*redirect;
    }
    if(index===1){
      // A short, visibly empty bill closure and a soft dip toward water.
      // This is a preview of intent, not a strike or a swallow.
      const gape=.33*beat(t,13.63,14.04,14.22,14.46);
      const aim=beat(t,14.30,14.72,15.12,16.10);
      base.gape=(base.gape??0)+gape;
      base.neck=(base.neck??0)+.065*aim;
      base.pitch=(base.pitch??0)+.11*aim;
      base.pupil=clamp((base.pupil??0)+.21*aim,-1,1);
    }
    if(index===3){
      // Re-compose, hear the softer reed-side sound, then look toward it.
      // Pupil only, to contrast it with the earlier full-body startle.
      const noticeReeds=beat(t,70.57,70.84,72.20,73.1);
      base.pupil=clamp((base.pupil??0)+.62*noticeReeds,-1,1);
    }
    stage.birds[index].pose(details.birds?storyBirdIdle(index,base,t):base,t);
  }
  applyAct5(stage.birds[4],storyActionTime(4,t),t,details.birds?storyBirdIdle:undefined);
}
function prepare(t:number,ct:number){
  setCamera(camera,ct);
  if(details.camera)applyStoryCameraMotion(camera,t);
  pose(t);
  if(details.wind)bank.wind(t);
  waterAt(t);strikeAt(t);wakeAt(t);
}
function draw(time:number){
  const t=clamp(time,0,DURATION);
  prepare(t,storyCameraTime(t));
  renderer.render(scene,camera);
}
function sample(time:number){
  const t=clamp(time,0,DURATION), ct=storyCameraTime(t), at=actors.map((_,i)=>storyActionTime(i,t)).concat(storyActionTime(4,t));
  prepare(t,ct);scene.updateMatrixWorld(true);
  const bill=stage.birds[1].billWorld(),delta=stage.strike.clone().sub(camera.position);
  const ray=new T.Raycaster(camera.position,delta.clone().normalize(),0,delta.length()-.002);
  const point=stage.strike.clone().project(camera);
  const fifthBird=stage.birds[4];
  const fish=fifthBird.head.children.find(o=>o instanceof T.Group&&o.children.length===5);
  const fifth=fish?.localToWorld(new T.Vector3(.11,-.032,0))??fifthBird.billWorld();
  const fifthDelta=fifth.clone().sub(camera.position);
  const fifthRay=new T.Raycaster(camera.position,fifthDelta.clone().normalize(),0,fifthDelta.length()-.002);
  const fishPoint=fifth.clone().project(camera);
  const fifthVisible=Math.abs(fishPoint.x)<1&&Math.abs(fishPoint.y)<1&&Math.abs(fishPoint.z)<1&&
    fifthRay.intersectObjects(bank.blockers,false).length===0;
  const clear=ray.intersectObjects(bank.blockers,false).length===0;
  // Capture-only rig evidence; keep reflection and playback paths lightweight.
  const characters=stage.birds.map(b=>{
    const head=b.head.getWorldPosition(new T.Vector3());
    const parts=b.head.parent?.children??[];
    const feet=parts.filter((o,i)=>o instanceof T.Group&&o.children.length===8
      &&Math.abs(o.scale.x)===1&&o.children.every(part=>part instanceof T.Mesh)
      &&i>=3&&parts.slice(i-3,i).every(part=>part instanceof T.Mesh))
      .map(o=>o.getWorldPosition(new T.Vector3()).toArray());
    return {head:head.toArray(),angle:b.head.getWorldQuaternion(new T.Quaternion()).toArray(),
      feet,scale:b.root.scale.x,billLength:b.billWorld().distanceTo(head)};
  });
  return {t,ct,at,characters,cameraEye:camera.position.toArray(),cameraAngle:camera.quaternion.toArray(),
    cameraMotion:details.camera?storyCameraOffset(t):{pitch:0,yaw:0,roll:0},
bill:bill.toArray(),contact:stage.strike.toArray(),separation:bill.distanceTo(stage.strike),
    strikeInFrame:Math.abs(point.x)<1&&Math.abs(point.y)<1&&Math.abs(point.z)<1,strikeClear:clear,
    splashStarted:t>=CUES.strike,fifthVisible,fishPoint:fishPoint.toArray(),fishRoot:fifthBird.root.position.toArray()};
}
function fit(){
  const w=capture?innerWidth:Math.min(1920,Math.round(screen.clientWidth*Math.min(devicePixelRatio,1.6)));
  renderer.setSize(w,Math.round(w*9/16),false);
}
fit();
function styledFrame(t:number){
  draw(t);
  const image=renderer.domElement;
  const intro=titleOpacity(t),outro=endOpacity(t);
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

if(capture){
  Object.assign(window,{storyReview:{duration:DURATION,cues:CUES,draw,sample,frame}});
  draw(0);
}else{
  const play=document.querySelector<HTMLButtonElement>('#play')!;
  const scrub=document.querySelector<HTMLInputElement>('#scrub')!;
  const timer=document.querySelector<HTMLOutputElement>('#time')!;
  const sound=document.querySelector<HTMLAudioElement>('#story-audio');
  const mute=document.querySelector<HTMLButtonElement>('#mute')!;
  const chapters=document.querySelector<HTMLElement>('#chapters')!;
  const notice=document.querySelector<HTMLElement>('#notice')!;
  const rateSelect=document.querySelector<HTMLSelectElement>('#rate')!;
  let t=0,rate=1,running=false,source:'wall'|'audio'|'pending'='wall',generation=0,raf=0;
  let wallAt=0,wallTime=0;
  const anchor=(at:number,now=performance.now())=>{wallAt=at;wallTime=now;};
  const readClock=(now:number)=>{
    if(!running||source==='pending')return t;
    return clamp(source==='audio'&&sound?sound.currentTime:wallAt+(now-wallTime)*rate/1000,0,DURATION);
  };
  scrub.max=String(DURATION);
  composite.setAttribute('aria-hidden','true');
  screen.append(composite);
  if(!sound)mute.hidden=true;
  if(sound){
    if('preservesPitch' in sound)sound.preservesPitch=true;
    const vendor=sound as HTMLAudioElement & {webkitPreservesPitch?:boolean};
    if('webkitPreservesPitch' in vendor)vendor.webkitPreservesPitch=true;
  }
  const readout=()=>{scrub.value=String(t);timer.value=t.toFixed(2)+' / '+DURATION+' s';};
  const show=()=>{
    const styled=styledFrame(t);
    renderer.domElement.style.display=styled===renderer.domElement?'block':'none';
    composite.style.display=styled===composite?'block':'none';
    readout();
  };
  const pause=(ended=false)=>{
    t=ended?DURATION:readClock(performance.now());
    ++generation;running=false;cancelAnimationFrame(raf);sound?.pause();
    play.textContent=ended?'重播':'播放';
    show();
  };
  const seek=(next:number)=>{
    t=clamp(next,0,DURATION);anchor(t);
    if(sound&&Number.isFinite(sound.duration))sound.currentTime=Math.min(t,sound.duration);
    show();
  };
  const silentFallback=(reason:string)=>{
    sound?.pause();
    notice.textContent=reason;
    source='wall';anchor(t);
  };
  const setMediaRate=()=>{
    if(sound){sound.defaultPlaybackRate=rate;sound.playbackRate=rate;}
  };
  rateSelect.onchange=()=>{
    const next=Number(rateSelect.value);
    if(![1,1.5,2,3].includes(next))return;
    const now=performance.now();
    // Capture the old clock before changing slope. Setting playbackRate does
    // not seek the audio; the displayed playhead stays on its exact time.
    t=readClock(now);anchor(t,now);rate=next;
    try{setMediaRate();}catch{
      silentFallback('这个浏览器不支持所选音轨倍率，画面继续按所选速度播放。');
    }
    readout();
  };
  const tick=()=>{
    if(!running||source==='pending')return;
    // Sample the wall clock immediately before painting. A queued rAF can
    // carry an older time on software WebGL or a busy display thread.
    const now=performance.now();
    t=readClock(now);
    if(source==='audio'&&sound?.ended&&sound.duration<DURATION-.01){
      source='wall';anchor(t,now);
    }
    if(t>=DURATION-.001||(source==='audio'&&sound?.ended)){pause(true);return;}
    show();raf=requestAnimationFrame(tick);
  };
  const toggle=async()=>{
    if(running){pause();return;}
    const run=++generation;
    if(t>=DURATION-.001)seek(0);
    running=true;source='pending';play.textContent='暂停';
    if(sound){
      // Use the real media clock at all rates. A browser user gesture starts
      // the original audio, never a sped-up re-encode or a separate timer.
      try{
        setMediaRate();
        if(Number.isFinite(sound.duration))sound.currentTime=Math.min(t,sound.duration);
        await sound.play();
        if(run!==generation)return;
        if(Math.abs(sound.currentTime-t)>.25)sound.currentTime=Math.min(t,sound.duration);
        source='audio';notice.textContent='';
      }catch{
        if(run!==generation)return;
        silentFallback('浏览器未能播放音轨，当前继续无声预览。');
      }
    }else source='wall';
    if(run!==generation)return;
    anchor(t);raf=requestAnimationFrame(tick);
  };
  play.onclick=()=>{void toggle();};scrub.oninput=()=>seek(Number(scrub.value));
  for(const [at,label] of STORY_CHAPTERS){
    const b=document.createElement('button');b.textContent=label;b.dataset.seek=String(at);
    b.onclick=()=>seek(at);chapters.append(b);
  }
  sound?.addEventListener('loadedmetadata',()=>{if(!running)sound.currentTime=Math.min(t,sound.duration);});
  mute.onclick=()=>{
    if(sound){sound.muted=!sound.muted;mute.textContent=sound.muted?'开声音':'静音';}
  };
  window.addEventListener('resize',()=>{fit();show();});
  window.addEventListener('keydown',e=>{
    if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement)&&e.target!==scrub&&e.target!==rateSelect){
      e.preventDefault();void toggle();
    }
  });
  show();
}
