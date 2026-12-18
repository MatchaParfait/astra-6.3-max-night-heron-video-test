import type {makeHeron} from '../bird';
import {beat,clamp,ease,type Pose} from '../pose';
import {WING_CUE,pierPhysical} from './route';
import {wingPose,applyWingShake} from './wing-shake';
import {applyCloseFlex} from './wing-close-flex';

type Bird=ReturnType<typeof makeHeron>;
export type BridgeTake='A'|'B';
const down=.36,hold=2.68,up=.54,slow=.25;
const p0=down*(1+slow)/2,p1=p0+hold*slow,p2=p1+up*(1+slow)/2;
const integral=(u:number)=>u*u*u*(1-.5*u);
export const CLOSE_SLOW={
 downAt:WING_CUE,slowAt:WING_CUE+down,recoverAt:WING_CUE+down+hold,normalAt:WING_CUE+down+hold+up,
 rate:slow,p0,p1,p2,
};
export function closeBridgePhysics(t:number){
 const s=t-WING_CUE;
 if(s<=0)return s;
 if(s<down)return s-(1-slow)*down*integral(s/down);
 if(s<down+hold)return p0+(s-down)*slow;
 if(s<down+hold+up){
  const d=s-down-hold;
  return p1+slow*d+(1-slow)*up*integral(d/up);
 }
 return p2+s-down-hold-up;
}
export function bridgeTimeAt(p:number,take:BridgeTake){
 if(p<=0)return WING_CUE+p;
 let a=WING_CUE,b=WING_CUE+Math.max(5.5,p+4);
 const clock=take==='A'?pierPhysical:closeBridgePhysics;
 for(let i=0;i<41;i++){
  const m=(a+b)*.5;if(clock(m)<p)a=m;else b=m;
 }
 return (a+b)*.5;
}

// Slow clock duration is intentionally not used here. All wave and bend
// phases are in real action seconds at both audit speeds.
export const CLOSE_BEATS={
 grip:.202,nearShoulder:.293,elbow:.430,wrist:.571,spread:.704,
 downstroke:.824,land:.987,bodyQuiet:1.42,lastPlume:1.94,
} as const;

export function closeChain(p:number,side:number){
 const far=side>0,delay=far?.083-.042*ease(p,.59,.93):0;
 const t=p-delay;
 const b=(a:number,c:number,d:number,e:number)=>beat(t,a,c,d,e);
 // Lead small shoulder roll while arm is still folded. The span follows it,
 // not the reverse. A short, restrained braking movement then returns.
 const turn=b(.164,.311,.371,.653);
 const arm=b(.237,.654,.785,1.218);
 const check=b(.938,1.053,1.072,1.195);
 const surface=.942*arm+.129*b(.227,.367,.393,.574)+.158*check+.066*b(1.139,1.236,1.264,1.418);
 const morph=ease(surface,.02,.98);
 const push=b(.681,.862,.881,1.010);
 const raise=b(.273,.478,.623,.801);
 const shoulder=(far?.914:1)*(.166*turn+.183*raise-.484*push+.104*check);
 const scapula=(far?.174:-.291)*turn+.039*raise-.075*push;
 const sweep=(far?-.111:.139)*turn+(far?.13:-.123)*b(.541,.699,.766,.975);
 const elbow=.32*b(.276,.425,.490,.661)-.224*b(.698,.839,.872,.976)+.107*check;
 // The still-tucked hand tightens into the advancing elbow; the next
 // reversal makes the wrist and the long vanes catch a short edge light.
 const wrist=-.72*b(.359,.464,.521,.666)+.132*b(.557,.682,.724,.882)
   -.357*b(.771,.888,.901,1.028)+.199*b(.93,1.049,1.078,1.233);
 const pronation=(far?-.22:.484)*b(.393,.578,.67,.883)
   +.301*b(.719,.854,.874,1.055)-.131*check;
 const coverNear=ease(t,.282,.598)*(1-ease(t,.955,1.233));
 const hand=ease(t,.397,.662)*(1-ease(t,.831,1.167));
 const trim=b(.583,.697,.743,.897);
 return {t,side,surface,morph,shoulder,scapula,sweep,elbow,wrist,pronation,coverNear,hand,trim};
}
export type CloseChain=ReturnType<typeof closeChain>;

export function closeWingPose(p:number):Pose{
 if(p<=0)return wingPose(p);
 if(p>=1.97)return wingPose(2);
 const b=(a:number,c:number,d:number,e:number)=>beat(p,a,c,d,e);
 const watch=1-ease(8.57+p,8.56,8.65);
 const touch=b(.045,.099,.226,.449);
 const brace=b(.123,.245,.296,.518);
 const lift=b(.394,.594,.765,1.113);
 const recoil=b(.918,1.042,1.075,1.334);
 const settle=ease(p,1.105,1.734);
 const q=clamp((p-.552)/(CLOSE_BEATS.land-.552));
 const hop=.153*4*q*(1-q);
 const left=closeChain(p,-1),right=closeChain(p,1);
 return {
  upright:.28-.197*brace-.162*lift-.121*recoil+.34*settle,
  neck:.036+.045*watch+.065*touch+.293*lift+.033*settle,
  body:-.108*brace+.035*b(.372,.488,.521,.656)-.084*recoil+.020*b(1.144,1.233,1.283,1.417),
  yaw:.09*watch-.489*touch-.082*lift+.108*b(1.127,1.259,1.365,1.751),
  pitch:.115+.07*watch+.237*touch-.223*lift+.142*recoil-.105*settle,
  tilt:.035*watch+.088*touch-.126*lift+.093*recoil+.042*b(1.158,1.233,1.262,1.410),
  blink:.93*b(.963,.997,1.011,1.081),
  pupil:.46*watch-.92*touch-.42*b(.313,.40,.61,.827)+.43*b(1.197,1.285,1.405,1.752),
  puff:.103*brace-.038*lift+.091*recoil+.043*b(1.154,1.267,1.291,1.546),
  gape:.151*b(.384,.488,.612,.818),
  hop,wings:Math.max(left.surface,right.surface),
 };
}

/** Opt-in station-4 motion. Uses unchanged approved feathers and foot mesh.
 * After setting the same anchor/heading as R1c, call once for every shown
 * time, including the end and reverse seeks. Rendering frames never sets
 * the clock. The frozen take continues to use its original solver. */
export function poseBridgeWing(bird:Bird,p:number,t:number,take:BridgeTake='B'){
 if(take==='A'){bird.pose(wingPose(p),t);applyWingShake(bird,p);return;}
 const base=closeWingPose(p);
 bird.pose(base,t);
 applyClosePose(bird,p,base.hop??0);
}

/** Motion-only post-process when the director needs to add an eyeline or idle. */
export function applyClosePose(bird:Bird,p:number,hop:number){
 applyCloseFlex(bird,p,closeChain(p,-1),closeChain(p,1),hop);
}
