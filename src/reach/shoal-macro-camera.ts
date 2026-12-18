import * as T from 'three';
import {clamp} from '../pose';
import {reachCameraAt,reachRecoil} from './route';
import type {Triplet} from '../feature/route';

export const MACRO_START=46.80;
export const SOURCE_END=56.80;
export const MACRO_SPEED=.035;
export const MACRO_RAMP=[5.435,5.675,7.455,7.755] as const;
const [down,shelf,unshelf,restore]=MACRO_RAMP;
const lost=(1-MACRO_SPEED)*.5*(unshelf+restore-down-shelf);
export const length=(macro:boolean)=>SOURCE_END-MACRO_START+(macro?lost:0);
export const MACRO_ANCHORS={touch:52.100955529,grip:52.210,exit:52.292772656,
 detached:52.355,apex:52.37695,wetEdge:52.433,fish:52.79,fold:53.63} as const;
export const LENS_ANCHORS={push:5.35,orbIn:6.095,orbOut:7.055,clear:7.745,fish:7.91,wide:10.55} as const;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const mix=T.MathUtils.lerp;
const curve=(t:number,a:number,b:number)=>{
 const x=clamp((t-a)/(b-a));return x*x*x*(x*(6*x-15)+10);
};
function speedArea(t:number,a:number,b:number){
 const u=clamp((t-a)/(b-a));return (b-a)*u*u*u*(1-u*.5)+Math.max(0,t-b);
}
/** A single source clock for the real world. Focus, aim and camera move on
 * presentation s. The hat removes 1.97825s, not a constant frame number;
 * profile remains strictly increasing throughout the orbit. */
export function macroSource(s:number,macro:boolean){
 s=clamp(s,0,length(macro));
 if(!macro||s<=down)return MACRO_START+s;
 if(s>=restore)return Math.min(SOURCE_END,MACRO_START+s-lost);
 return MACRO_START+s-(1-MACRO_SPEED)*(speedArea(s,down,shelf)-speedArea(s,unshelf,restore));
}
export function macroScreen(source:number,macro:boolean){
 if(!macro)return clamp(source-MACRO_START,0,length(false));
 const target=clamp(source,MACRO_START,SOURCE_END);
 if(target<=MACRO_START)return 0;
 if(target>=SOURCE_END)return length(true);
 let a=0,b=length(true);
 for(let k=0;k<39;k++){
  const m=(a+b)/2;
  if(macroSource(m,true)<target)a=m;else b=m;
 }
 return b;
}
export type MacroMark={center:T.Vector3;radius:number;visible:boolean;axialRadius?:number};
export type FishMark={center:T.Vector3;head:T.Vector3;shown:boolean};
type Pose={eye:T.Vector3;aim:T.Vector3;fov:number;near:number};
const heading=(az:number,elevation:number)=>v(Math.sin(az)*Math.cos(elevation),Math.sin(elevation),Math.cos(az)*Math.cos(elevation));

function aimed(at:T.Vector3,az:number,el:number,distance:number,fov:number,near:number):Pose {
 return {eye:at.clone().addScaledVector(heading(az,el),distance),aim:at.clone(),fov,near};
}
/** Interpolate interest and line of sight, not two crossing look-at rays.
 * In a macro move subject scale is non-linear in working distance, so
 * ease its logarithm. Angular movement doesn't inherit the drop clock. */
function approach(a:Pose,b:Pose,w:number):Pose{
 if(w<=0)return a;if(w>=1)return b;
 const alpha=a.eye.clone().sub(a.aim),beta=b.eye.clone().sub(b.aim);
 const d1=alpha.length(),d2=beta.length(),center=a.aim.clone().lerp(b.aim,w);
 const ray=alpha.normalize().lerp(beta.normalize(),w).normalize();
 const distance=Math.exp(mix(Math.log(d1),Math.log(d2),w));
 return {eye:center.clone().addScaledVector(ray,distance),aim:center,fov:mix(a.fov,b.fov,w),
  near:Math.exp(mix(Math.log(a.near),Math.log(b.near),w))};
}
const as3=(p:T.Vector3)=>p.toArray() as Triplet;
export function macroCamera(s:number,macro:boolean,bead:MacroMark,fish:FishMark){
 const t=macroSource(s,macro),old=reachCameraAt(t),recoil=reachRecoil(t);
 const base:Pose={eye:v(...old.eye),aim:v(...old.aim),fov:old.fov,near:.06};
 if(!macro||s<=.66||s>=LENS_ANCHORS.wide)return {...old,source:t,near:base.near,
  aperture:0,optics:0,lightAim:old.aim,recoil};
 // Begin slowly and diagonally. This first leg still reads both feet and
 // the sandbar. No manufactured foreground plant is needed to cover a cut.
 const lead=curve(s,.66,5.16);
 const opening:Pose={eye:base.eye.clone().add(v(.19,-.275,-.57).multiplyScalar(lead)),
  aim:base.aim.clone().add(v(-.155,-.038,.015).multiplyScalar(lead)),fov:old.fov+.8*lead,near:mix(base.near,.035,lead)};

 // Dip the nodal point *between* the drop and the water plane. Framing
 // the bead from above would show the river bed, not the moving fish.
 // Bind the dolly to the nominal radius, not the springing exterior:
 // small, real shape changes should survive and not become lens pumps.
 const turn=curve(s,5.91,7.32);
 const az=mix(-1.126,-.505,turn),el=mix(-.995,-1.158,turn),fov=68.0;
 const distance=mix(.0281,.02545,curve(s,5.99,6.94));
 const push=curve(s,LENS_ANCHORS.push,LENS_ANCHORS.orbIn),back=curve(s,LENS_ANCHORS.orbOut,7.88);
 const initial=opening.eye.clone().sub(opening.aim);
 const startDist=initial.length(),initialEl=Math.asin(initial.y/startDist);
 const initialAz=Math.atan2(initial.x,initial.z);
 // Choose the free side of the minnow before it crosses our optical
 // axis. Delaying the pan until the last centimetres lets the tail mask
 // the lower bill just as the real drop detaches.
 const azimuth=mix(initialAz,az,curve(s,5.35,5.765));
 const lensIn=curve(s,5.59,6.105),lensOut=curve(s,7.30,7.96);
 const dolly=Math.exp(mix(mix(Math.log(startDist),Math.log(distance),push),Math.log(1.52),back));
 const arrive=push<1 ? (dolly-distance)/(startDist-distance) : 0;
 const acquire=bead.center.clone().lerp(opening.aim,clamp(arrive));
 // Let the camera gain working distance BEFORE it gives up the drop.
 // During the pull-back the real fish rises past the upper edge, takes
 // focus, and the original head becomes the point of interest only once
 // the jaw has begun turning the fish inward.
 const onFish=.78*(1-curve(t,53.59,54.34));
 const held=fish.head.clone().lerp(fish.center,fish.shown?onFish:0);
 const handoff=curve(s,7.32,LENS_ANCHORS.fish);
 const target=acquire.lerp(held,handoff);
 const elevation=mix(mix(initialEl,el,curve(s,5.60,6.104)),.191,curve(s,6.973,7.60));
 // Soft water-plane constraint protects near corners, not just the eye.
 const lower=.0035-target.y;
 const dy=dolly*Math.sin(elevation);
 const safeY=.5*(dy+lower+Math.hypot(dy-lower,.0045*push));
 const tilt=Math.asin(clamp(safeY/dolly,-.993,.993));
 const breathing=curve(s,6.02,6.84)*(1-curve(s,6.94,7.48));
 const vfov=mix(mix(opening.fov,fov,lensIn),32,lensOut)-8.6*breathing;
 const near=Math.exp(mix(mix(Math.log(opening.near),Math.log(.0016),push),Math.log(.032),back));
 let pose=s<=LENS_ANCHORS.push?opening:aimed(target,azimuth,tilt,dolly,vfov,near);
 pose=approach(pose,base,curve(s,8.39,LENS_ANCHORS.wide));
 // Hand focus back *after* the fish re-enters. The bokeh breathes
 // past the true landing by a fraction; the bead itself never does.
 const aperture=curve(s,5.535,5.955)*(1-curve(s,7.24,LENS_ANCHORS.clear));
 const drift=curve(s,5.80,6.46)*(1-curve(s,6.60,7.45));
 pose.aim.addScaledVector(v(Math.cos(az),0,-Math.sin(az)),.00148*drift);
 const optics=bead.visible?curve(s,5.666,5.77)*(1-curve(s,7.512,7.548)):0;
 return {eye:as3(pose.eye),aim:as3(pose.aim),fov:pose.fov,near:pose.near,source:t,
  aperture,optics,lightAim:old.aim,recoil:{pitch:recoil.pitch*(1-push)*.78,roll:recoil.roll*(1-push)*.78}};
}
