import * as T from 'three';
import type {Triplet} from '../feature/route';
import {longCamera,LONG_VIEW} from './shoal-long-camera';
import type {LiftMark} from './shoal-lift-camera';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {clamp,lerp}=T.MathUtils;
const arr=(v:T.Vector3)=>v.toArray() as Triplet;
const E=(t:number,a:number,b:number)=>{
 const u=clamp((t-a)/(b-a),0,1);
 return u*u*u*(10+u*(-15+6*u));
};
export const WATER_ENTRY=6.52;
export const OLD_GIVE=11.24;
export const FACE_BACK=12.98;
export const EYE_GIVE=WATER_ENTRY+(OLD_GIVE-WATER_ENTRY)*(2/3);
export const EYE_VIEW={...LONG_VIEW,face:10.72};

type DropMark={id:string,point:readonly number[]};
type Pose={eye:T.Vector3;aim:T.Vector3};
function mixPose(a:Pose,b:Pose,w:number){
 const x=a.eye.clone().sub(a.aim),y=b.eye.clone().sub(b.aim);
 const r=Math.exp(lerp(Math.log(x.length()),Math.log(y.length()),w));
 const aim=a.aim.clone().lerp(b.aim,w);
 return {aim,eye:aim.clone().addScaledVector(x.normalize().lerp(y.normalize(),w).normalize(),r)};
}

export function eyeCamera(s:number,mark:LiftMark,spray:readonly DropMark[]){
 // The full long shot advances at precisely the same physical time in
 // both choices. In particular no water emitter or bird cue is retimed.
 const base=longCamera(s,mark,spray);
 if(s<=9.23||s>=FACE_BACK)return {...base,eyeBlend:0,eyeWeight:0};
 const adoption=E(s,9.23,10.095)*(1-E(s,12.25,FACE_BACK));
 const toEye=E(s,EYE_GIVE-.370,EYE_GIVE+.370)*(1-E(s,12.50,FACE_BACK));
 const fish=mark.fishVisible?mark.fish:mark.head;
 const theta=base.viewAz,back=V(Math.sin(theta),0,Math.cos(theta));
 const right=V(Math.cos(theta),0,-Math.sin(theta));
 // Make room to read the near amber eye around the held fish, without
 // changing yaw or moving the mouth. Its motion remains the real actor.
 const aim=mark.eye.clone().lerp(fish,.247).addScaledVector(right,.022+.056*E(s,9.82,11.80));
 aim.y-=.033;
 const camera=aim.clone().addScaledVector(back,.752+.214*E(s,11.24,12.86));
 camera.y=Math.min(fish.y-.204,aim.y-.279);
 const a={aim:V(...base.aim),eye:V(...base.eye)},z=mixPose(a,{aim,eye:camera},adoption);
 // Interpolate a real point in depth, rather than a focus value attached
 // to a moving camera. At the crossing the near eye takes the glass plane.
 const along=a.aim.clone().sub(a.eye).normalize();
 const focusPoint=a.eye.clone().addScaledVector(along,base.focus).lerp(mark.eye,toEye);
 const axis=z.aim.clone().sub(z.eye).normalize();
 const focus=Math.max(.058,focusPoint.sub(z.eye).dot(axis));
 return {...base,eye:arr(z.eye),aim:arr(z.aim),
  fov:lerp(base.fov,42.2+.9*E(s,11.55,12.67),adoption),
  near:Math.exp(lerp(Math.log(base.near),Math.log(.025),adoption)),
  aperture:lerp(base.aperture,.78,.72*adoption),
  focus,eyeBlend:adoption,eyeWeight:toEye};
}
