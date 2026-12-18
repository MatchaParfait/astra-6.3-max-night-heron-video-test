import * as T from 'three';
import { makeHeron } from './bird';
import { river,splash } from './river';
import {clamp,ease} from './pose';
import {act1} from './acts/ball';
import {act2} from './acts/dart';
import {act3} from './acts/peek';
import {act4} from './acts/startle';
import {act5} from './acts/thief';

import {DURATION,cameraTime,actingTime,CUES} from './timeline';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const capture=new URL(location.href).searchParams.has('capture');
if(capture) document.body.classList.add('capture');
const renderer=new T.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:capture});
renderer.setPixelRatio(capture?1:Math.min(devicePixelRatio,1.7));
renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.14;
renderer.domElement.setAttribute('aria-label','水边有五团东西：一镜到底的夜鹭动画');
document.body.prepend(renderer.domElement);
const scene=new T.Scene();scene.background=new T.Color(0x294350);
scene.fog=new T.FogExp2(0x293e49,.038);
const camera=new T.PerspectiveCamera(34,1,.045,150);
const hemi=new T.HemisphereLight(0xaccae3,0x4b4431,2.02);scene.add(hemi);
const directional=(c:number,i:number,p:T.Vector3)=>{
 const l=new T.DirectionalLight(c,i);l.position.copy(p);scene.add(l);
};
directional(0xffd3a1,2.28,V(-6,9,5));directional(0x93cfe9,2.24,V(6,7,-6));
directional(0x8eb0c3,.38,V(0,2,10));
const ambientWorld=river(scene);
// Local forward axis +Z. Each position is independent, and agent modules only emit poses.
const birds=[
 makeHeron(scene,V(-5.36,.037,.10),.58,1.02,0),
 makeHeron(scene,V(-2.82,.058,.17),.86,1.02,1),
 makeHeron(scene,V(-.36,.038,.12),.20,.98,2),
 makeHeron(scene,V(2.26,.055,.13),.62,1.01,3),
 makeHeron(scene,V(4.70,.061,-.41),1.48,.92,4),
];
const actors=[act1,act2,act3,act4,act5];
function applyBirds(t:number, real=t){
 for(let i=0;i<5;i++){
  const pose=actors[i](t);
  if(i>0 && i<4){
   const at=[0,8.8,20.6,27.1][i];
   pose.blink=Math.max(pose.blink??0,.88*(ease(real,at,at+.055)-ease(real,at+.11,at+.235)));
   pose.puff=(pose.puff??0)+.012*Math.sin(real*2.4+i*.77);
  }
  if(i===0)pose.pupil=(pose.pupil??0)-.89*(ease(real,55.15,55.50)-ease(real,57.88,58.13));
  birds[i].pose(pose,real);
 }
}
applyBirds(4.60);scene.updateMatrixWorld(true);
const hit=birds[1].billWorld(); hit.y=-.183;
const fx=[splash(scene,CUES.strike,hit,511,.94),splash(scene,CUES.jumpSplash,V(2.81,-.183,1.34),74,1.32),splash(scene,CUES.landing,V(2.48,-.183,1.07),83,.38)];
const path=[
 // Seconds, camera xyz, aim xyz, vertical field of view.
 [0,     -7.30,1.32,5.55, -5.17,.75,.02, 41],
 [1.45,  -6.72,1.28,3.92, -5.52,.77,.09, 36],
 [2.95,  -4.81,1.15,3.66, -4.22,.68,.14, 35],
 [4.62,  -3.22,1.18,3.83, -2.26,.58,1.04, 38],
 [5.85,  -1.68,1.24,3.36, -1.09,.74,.19, 34],
 [7.17,  -.39,1.55,3.84,  -.20,1.09,.19, 37],
 [8.62,   1.47,1.50,4.02,  2.19,1.00,.49, 40],
 [9.68,   3.37,1.11,3.49,  3.58,.73,-.16,34],
 [10.65,  5.53,1.25,3.40,  5.30,.81,-.23,33],
 [11.52,  6.88,1.29,3.56,  5.71,.75,-.26,34],
 [12.47,  7.80,1.54,4.56,  6.01,.78,-.43,36],
 [13.38,  7.06,1.98,7.69,  3.84,.68,-.37,38],
 [14.5,    5.88,2.82,13.0,   .44,.57,.36,43],
];
// Hermite interpolation uses actual knot times to avoid acceleration jumps.
function shot(t:number){
 let k=path.length-2;
 for(let i=0;i<path.length-1;i++){if(t<=path[i+1][0]){k=i;break;}}
 const a=path[k],b=path[k+1],p=path[Math.max(0,k-1)],n=path[Math.min(path.length-1,k+2)],dt=b[0]-a[0],u=clamp((t-a[0])/dt),v=u*u,w=v*u;
 const scalar=(i:number)=>{
  const m=(b[i]-p[i])*dt/(b[0]-p[0]),m1=(n[i]-a[i])*dt/(n[0]-a[0]);
  return (2*w-3*v+1)*a[i]+(w-2*v+u)*m+(-2*w+3*v)*b[i]+(w-v)*m1;
 };
 camera.position.set(scalar(1),scalar(2),scalar(3));camera.lookAt(scalar(4),scalar(5),scalar(6));
 camera.fov=scalar(7);camera.updateProjectionMatrix();
}
scrubMax();
function scrubMax(){document.querySelector<HTMLInputElement>('#scrub')!.max=String(DURATION);}
const title=document.querySelector<HTMLElement>('#titles')!,end=document.querySelector<HTMLElement>('#end')!;
const play=document.querySelector<HTMLButtonElement>('#play')!,scrub=document.querySelector<HTMLInputElement>('#scrub')!,out=document.querySelector<HTMLOutputElement>('#time')!;
function render(time:number){
 const t=clamp(time,0,DURATION);
 shot(cameraTime(t));applyBirds(actingTime(t),t);ambientWorld(t);fx.forEach(f=>f(t));renderer.render(scene,camera);
 title.style.opacity=String(ease(t,1.09,1.78)-ease(t,5.24,6.75));
 end.style.opacity=String(ease(t,56.08,58.88));
 if(!capture){scrub.value=String(t);out.value=t.toFixed(2)+'s';}
}
function fit(){
 const w=window.innerWidth,h=window.innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
}
fit();
let running=!capture, start=performance.now(), previous=0;
function tick(now:number){if(running)render((previous+(now-start)/1000)%DURATION);requestAnimationFrame(tick);}
if(!capture){
 requestAnimationFrame(tick);
 play.onclick=()=>{const now=performance.now();if(running)previous=(previous+(now-start)/1000)%DURATION;else start=now;running=!running;play.textContent=running?'暂停':'播放';};
 scrub.oninput=()=>{previous=Number(scrub.value);start=performance.now();render(previous);};
 window.addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();play.click();}});
}
window.addEventListener('resize',()=>{fit();render(previous);});
declare global {interface Window{ renderAt:(t:number)=>void; filmDuration:number; }}
window.renderAt=render;window.filmDuration=DURATION;render(0);
