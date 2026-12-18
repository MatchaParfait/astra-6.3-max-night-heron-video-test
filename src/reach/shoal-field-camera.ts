import * as T from 'three';
import {reachCameraAt,reachRecoil} from './route';
import {MACRO_START,SOURCE_END} from './shoal-macro-camera';
import type {Triplet} from '../feature/route';

export const FIELD_SLOW=.076;
export const FIELD_RAMP=[5.415,5.590,7.380,7.720] as const;
const [down,shelf,rise,restore]=FIELD_RAMP;
const lag=(1-FIELD_SLOW)*(rise+restore-down-shelf)*.5;
export const FIELD_DURATION=SOURCE_END-MACRO_START+lag;
export const FIELD_MATCH=10.70;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const unitY=V(0,1,0);
const {lerp,clamp}=T.MathUtils;
const e=(x:number,a:number,b:number)=>{
 const u=clamp((x-a)/(b-a),0,1);
 return u*u*u*(u*(6*u-15)+10);
};
function area(x:number,a:number,b:number){
 const q=clamp((x-a)/(b-a),0,1);
 return (b-a)*q*q*q*(1-.5*q)+Math.max(0,x-b);
}
export function fieldSource(s:number){
 s=clamp(s,0,FIELD_DURATION);
 if(s>=restore)return Math.min(SOURCE_END,MACRO_START+s-lag);
 return MACRO_START+s-(1-FIELD_SLOW)*(area(s,down,shelf)-area(s,rise,restore));
}
export function fieldScreen(source:number){
 if(source<=MACRO_START)return 0;
 if(source>=SOURCE_END)return FIELD_DURATION;
 let lo=0,hi=FIELD_DURATION;
 for(let i=0;i<42;i++){
  const m=(lo+hi)*.5;
  if(fieldSource(m)<source)lo=m;else hi=m;
 }
 return hi;
}
export type FieldMarks={
 water:T.Vector3;
 eye:T.Vector3;
 head:T.Vector3;
 fish:T.Vector3;
 fishVisible:boolean;
};
type Pose={eye:T.Vector3;aim:T.Vector3;fov:number;near:number};
const back=(az:number)=>V(Math.sin(az),0,Math.cos(az));
const array=(a:T.Vector3)=>a.toArray() as Triplet;
const angle=(eye:T.Vector3,aim:T.Vector3)=>Math.atan2(eye.x-aim.x,eye.z-aim.z);
const mod=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
function approach(a:Pose,b:Pose,w:number){
 const center=a.aim.clone().lerp(b.aim,w),A=a.eye.clone().sub(a.aim),B=b.eye.clone().sub(b.aim);
 const d=Math.exp(lerp(Math.log(A.length()),Math.log(B.length()),w));
 const pos=center.clone().addScaledVector(A.normalize().lerp(B.normalize(),w).normalize(),d);
 return {eye:pos,aim:center,fov:lerp(a.fov,b.fov,w),near:Math.exp(lerp(Math.log(a.near),Math.log(b.near),w))};
}

export function fieldCamera(s:number,mark:FieldMarks){
 const t=fieldSource(s),std=reachCameraAt(t);
 const base:Pose={eye:V(...std.eye),aim:V(...std.aim),fov:std.fov,near:.06};
 const pack=(p:Pose,aperture:number,focus:number,recoil:{pitch:number;roll:number},rack:number)=>({
  eye:array(p.eye),aim:array(p.aim),fov:p.fov,near:p.near,lightAim:std.aim,recoil,
  source:t,aperture,focus,optics:0,rack,viewAz:angle(p.eye,p.aim),
 });
 if(s<=4.67||s>=FIELD_MATCH)return pack(base,0,0,reachRecoil(t),0);
 const enter=e(s,4.96,5.65),drive=e(s,5.63,6.69);
 const tilt=e(s,6.36,7.33),lift=e(s,6.48,7.58);
 // The optical axis is defined looking from water towards the face.
 // Tracking the real head moves the whole rig; it never orbits the drop.
 const az=.392-.166*e(s,9.05,FIELD_MATCH);
 const waterFocus=mark.water.clone().add(V(.084,.108,.117));
 const hover=mark.water.clone().add(V(.025,.156,.023));
 const face=mark.eye.clone();
 const inGape=mark.head.clone().lerp(face,.85);
 const held=mark.fishVisible?inGape.clone().lerp(mark.fish,.48):inGape;
 const aim=hover.clone().lerp(held,tilt);
 aim.y-=.065*e(s,6.64,7.08)*(1-e(s,7.46,7.80));
 const d=lerp(.575,.260,drive)+.409*e(s,6.665,7.30);
 const y=lerp(.057+.037*drive,Math.max(.277,held.y-.242),lift);
 const cam=aim.clone().addScaledVector(back(az),d);
 cam.y=y;
 let p:Pose={eye:cam,aim,fov:51+5*e(s,5.76,6.38)-3*e(s,6.73,7.55),near:.012};

 // Retreat along the same axis, keeping both eye and jaws in play.
 const retreat=e(s,7.36,8.44);
 const afterAim=held.clone().lerp(mark.head,.13*retreat);
 const afterEye=afterAim.clone().addScaledVector(back(az),1.33);
 afterEye.y=afterAim.y-.108;
 const after:Pose={aim:afterAim,eye:afterEye,near:.044,fov:43};
 p=approach(p,after,retreat);
 // Once the catch is resolved, widen to a reverse projection of the
 // original frame around the real eye. This preserves subject scale and
 // image position at the cut, without swinging the lens back over water.
 const yaw=mod(az-angle(base.eye,base.aim));
 const matchEye=base.eye.clone().sub(face).applyAxisAngle(unitY,yaw).add(face);
 const matchAim=base.aim.clone().sub(face).applyAxisAngle(unitY,yaw).add(face);
 const match={eye:matchEye,aim:matchAim,near:base.near,fov:base.fov};
 p=approach(p,match,e(s,8.82,FIELD_MATCH-.040));
 p=approach(base,p,enter);
 const rack=e(s,6.52,7.39);
 const focal=waterFocus.lerp(face,rack);
 const direction=p.aim.clone().sub(p.eye).normalize();
 const focus=Math.max(.078,focal.sub(p.eye).dot(direction));
 const aperture=lerp(.91,.45,rack)*e(s,5.41,5.79)*(1-e(s,7.69,8.38));
 const recoil=reachRecoil(t);
 return pack(p,aperture,focus,{pitch:recoil.pitch*(1-enter),roll:recoil.roll*(1-enter)},rack);
}
