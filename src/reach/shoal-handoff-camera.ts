import * as T from 'three';
import type {Triplet} from '../feature/route';
import {longCamera} from './shoal-long-camera';
import {eyeCamera,EYE_VIEW} from './shoal-eye-camera';
import type {LiftMark} from './shoal-lift-camera';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const as3=(v:T.Vector3)=>v.toArray() as Triplet;
const {lerp}=T.MathUtils;
type Mark=LiftMark&{grip:T.Vector3};
type DropMark={id:string,point:readonly number[]};

export const HANDOFF_START=8.88;
export const HANDOFF_END=10.095;
export const HANDOFF_VIEW={...EYE_VIEW,handoff:8.97};

// An integrated dolly velocity with a controlled entrance/exit, rather
// than a single eased position whose speed peaks for both lens and rail
// in the same handful of frames. Its endpoints have zero acceleration.
export function travel(s:number,a:number,b:number,up:number,down:number){
 if(s<=a)return 0;if(s>=b)return 1;
 const x=s-a,span=b-a,norm=span-(up+down)*.5;
 const area=(u:number)=>u*u*u*(1-.5*u);
 if(x<up)return up*area(x/up)/norm;
 if(x>span-down)return 1-down*area((span-x)/down)/norm;
 return (x-up*.5)/norm;
}
function ease(s:number,a:number,b:number){
 const u=T.MathUtils.clamp((s-a)/(b-a),0,1);
 return u*u*u*(10-15*u+6*u*u);
}

export function handoffCamera(s:number,mark:Mark,spray:readonly DropMark[]){
 const old=eyeCamera(s,mark,spray);
 if(s<=HANDOFF_START||s>=HANDOFF_END)
  return {...old,rail:old.eyeBlend,look:old.eyeBlend,ontoGrip:old.eyeWeight,settleEye:old.eyeWeight};
 const wide=longCamera(s,mark,spray);

 // Keep the previous portrait endpoint exactly. Radius travels in world
 // units; pitch and framing start after the first centimetres of rail.
 const az=wide.viewAz,back=V(Math.sin(az),0,Math.cos(az));
 const right=V(Math.cos(az),0,-Math.sin(az));
 const fish=mark.fishVisible?mark.fish:mark.head;
 const portrait=mark.eye.clone().lerp(fish,.247).addScaledVector(right,.022+.056*ease(s,9.82,11.80));
 portrait.y-=.033;
 const portraitEye=portrait.clone().addScaledVector(back,.752);
 portraitEye.y=Math.min(fish.y-.204,portrait.y-.279);
 const baseAim=V(...wide.aim),baseEye=V(...wide.eye);
 const axis0=baseEye.clone().sub(baseAim),axis1=portraitEye.clone().sub(portrait);
 const rail=travel(s,8.94,HANDOFF_END,.292,.237);
 const look=travel(s,9.015,HANDOFF_END,.308,.222);
 const aim=baseAim.clone().lerp(portrait,look);
 const distance=lerp(axis0.length(),axis1.length(),rail);
 const eye=aim.clone().addScaledVector(axis0.normalize().lerp(axis1.normalize(),look).normalize(),distance);

 // Pass through actual focal planes in the set. The glass moves off
 // while the throat and the gripped flank emerge, not all in one snap.
 const ref=baseAim.clone().sub(baseEye).normalize().multiplyScalar(wide.focus).add(baseEye);
 const middle=spray.find(d=>d.id==='bill-blade');
 const useMid=travel(s,8.88,9.228,.120,.105);
 if(middle)ref.lerp(V(middle.point[0],middle.point[1],middle.point[2]),useMid);
 const ontoGrip=travel(s,9.025,9.687,.181,.173);
 ref.lerp(mark.grip,ontoGrip);
 const settleEye=travel(s,9.395,10.036666666666667,.202,.171);
 ref.lerp(mark.eye,settleEye);
 const forward=aim.clone().sub(eye).normalize();
 const fov=lerp(wide.fov,42.2,look);
 const near=Math.exp(lerp(Math.log(wide.near),Math.log(.025),rail));
 const aperture=lerp(wide.aperture,lerp(wide.aperture,.78,.72),look);
 return {...wide,eye:as3(eye),aim:as3(aim),near,fov,aperture,focus:Math.max(.058,ref.sub(eye).dot(forward)),
  eyeBlend:look,eyeWeight:settleEye,rail,look,ontoGrip,settleEye};
}
