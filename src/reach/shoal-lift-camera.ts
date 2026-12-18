import * as T from 'three';
import type {Triplet} from '../feature/route';
import {reachCameraAt,reachRecoil} from './route';
import {MACRO_START,SOURCE_END} from './shoal-macro-camera';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const Y=V(0,1,0),{lerp,clamp}=T.MathUtils;
const ease=(s:number,start:number,end:number)=>{
 const u=clamp((s-start)/(end-start),0,1);
 return u*u*u*(u*(6*u-15)+10);
};
export const LIFT_SLOW=.10;
export const LIFT_RAMP=[5.674,5.788,7.020,7.340] as const;
const [low,settle,up,normal]=LIFT_RAMP;
const lag=(1-LIFT_SLOW)*(up+normal-low-settle)*.5;
export const LIFT_DURATION=SOURCE_END-MACRO_START+lag;
export const LIFT_MATCH=10.40;
export const LIFT_VIEW={hold:5.659,spray:6.30,face:7.48};

function timeArea(s:number,a:number,b:number){
 const u=clamp((s-a)/(b-a),0,1);
 return (b-a)*u*u*u*(1-u*.5)+Math.max(0,s-b);
}
export function liftSource(s:number){
 s=clamp(s,0,LIFT_DURATION);
 if(s>=normal)return Math.min(SOURCE_END,MACRO_START+s-lag);
 return MACRO_START+s-(1-LIFT_SLOW)*(timeArea(s,low,settle)-timeArea(s,up,normal));
}
export function liftScreen(t:number){
 if(t<=MACRO_START)return 0;
 if(t>=SOURCE_END)return LIFT_DURATION;
 let a=0,b=LIFT_DURATION;
 for(let i=0;i<42;i++){
  const m=(a+b)*.5;
  if(liftSource(m)<t)a=m;else b=m;
 }
 return b;
}
type Pose={eye:T.Vector3;aim:T.Vector3;fov:number;near:number};
export type LiftMark={
 water:T.Vector3;eye:T.Vector3;head:T.Vector3;fish:T.Vector3;fishVisible:boolean;cluster:T.Vector3;
};
const azOf=(a:T.Vector3,b:T.Vector3)=>Math.atan2(a.x-b.x,a.z-b.z);
const strip=(vec:T.Vector3)=>vec.toArray() as Triplet;
const side=(a:number)=>V(Math.sin(a),0,Math.cos(a));
function pose(aim:T.Vector3,az:number,d:number,dy:number,fov:number,near:number):Pose{
 const eye=aim.clone().addScaledVector(side(az),d);
 eye.y+=dy;
 return {aim,eye,fov,near};
}
function mingle(a:Pose,b:Pose,t:number):Pose{
 if(t<=0)return a;if(t>=1)return b;
 const da=a.eye.clone().sub(a.aim),db=b.eye.clone().sub(b.aim);
 const p=a.aim.clone().lerp(b.aim,t);
 const d=Math.exp(lerp(Math.log(da.length()),Math.log(db.length()),t));
 return {aim:p,eye:p.clone().addScaledVector(da.normalize().lerp(db.normalize(),t).normalize(),d),
 fov:lerp(a.fov,b.fov,t),near:Math.exp(lerp(Math.log(a.near),Math.log(b.near),t))};
}

export function liftCamera(s:number,mark:LiftMark,t=liftSource(s)){
 const normal=reachCameraAt(t);
 const old:Pose={aim:V(...normal.aim),eye:V(...normal.eye),fov:normal.fov,near:.06};
 const recoil=reachRecoil(t);
 const pack=(p:Pose,aperture:number,focus:number,rack:number,lock:number,flight:number)=>({
  aim:strip(p.aim),eye:strip(p.eye),source:t,fov:p.fov,near:p.near,lightAim:normal.aim,
  aperture,focus,optics:0,rack,flight,viewAz:azOf(p.eye,p.aim),
  recoil:{pitch:recoil.pitch*(1-lock),roll:recoil.roll*(1-lock)},
 });
 if(s<=4.68||s>=LIFT_MATCH)return pack(old,0,0,0,0,0);
 const align=ease(s,4.68,5.49),flight=ease(s,5.674,6.160);
 const az=.437-.177*ease(s,9.25,LIFT_MATCH);
 // An ordinary readable shot first. The actual fish rises in sync with
 // the throat while the world clock and the x1 playback have not slowed.
 const face=mark.eye.clone(),lowerHead=mark.head.clone().lerp(face,.64);
 const fish=(mark.fishVisible?mark.fish:lowerHead).clone();
 const liftAim=lowerHead.clone().lerp(fish,.56);
 liftAim.y=Math.max(.40,liftAim.y-.044);
 const open=pose(liftAim,az,lerp(1.88,1.54,ease(s,5.29,5.626)),-.114,43,.041);

 // Track a continuous set of selected real drop trajectories, not an
 // average of whichever drops happened to appear in this frame.
 const target=mark.cluster.clone().add(V(-.018,.024,-.010));
 const depth=lerp(.168,.114,ease(s,6.115,6.52));
 const near=pose(target,az,depth,-.059,54.2,.0073);
 let p=mingle(open,near,flight);
 const rack=ease(s,6.562,7.267);
 const exchange=lowerHead.clone().lerp(fish,s<8.1?.42:lerp(.42,.16,ease(s,8.1,9.37)));
 exchange.y-=.036*ease(s,7.18,7.47)*(1-ease(s,7.75,8.10));
 const retreat=pose(exchange,az,lerp(.55,1.33,ease(s,6.89,8.43)),-.122,46,.032);
 p=mingle(p,retreat,ease(s,6.61,7.63));
 // The exit remains on the same side of the bird. At the matched normal
 // cut, a rotation around its near eye preserves image place and scale.
 const yaw=az-azOf(old.eye,old.aim);
 const match={aim:old.aim.clone().sub(face).applyAxisAngle(Y,yaw).add(face),
   eye:old.eye.clone().sub(face).applyAxisAngle(Y,yaw).add(face),near:old.near,fov:old.fov};
 p=mingle(p,match,ease(s,8.87,LIFT_MATCH-.03));
 p=mingle(old,p,align);
 const focal=mark.cluster.clone().lerp(face,rack);
 const d=focal.sub(p.eye).dot(p.aim.clone().sub(p.eye).normalize());
 const aperture=lerp(.92,.43,rack)*ease(s,5.77,6.11)*(1-ease(s,7.66,8.35));
 return pack(p,aperture,Math.max(.057,d),rack,align,flight);
}
