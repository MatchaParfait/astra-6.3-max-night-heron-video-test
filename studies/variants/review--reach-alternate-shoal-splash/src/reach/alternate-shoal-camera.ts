import * as T from 'three';
import { reachCameraAt, reachRecoil } from './route';
import type { Triplet } from '../feature/route';

export const ALT_START=46.8;
export const ALT_END=56.8;
export const ALT_SPEED=.245;
export const ALT_SPEED_CUES=[5.17,5.30,7.10,7.42] as const;
const [down,shelf,unshelf,restore]=ALT_SPEED_CUES;
const lag=(1-ALT_SPEED)*.5*(unshelf+restore-down-shelf);
export const altLength=(alt:boolean)=>ALT_END-ALT_START+(alt?lag:0);
const {clamp,lerp,smootherstep}=T.MathUtils;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const to3=(p:T.Vector3)=>p.toArray() as Triplet;
function rampArea(t:number,a:number,b:number){
 const u=clamp((t-a)/(b-a),0,1);
 return (b-a)*u*u*u*(1-u*.5)+Math.max(0,t-b);
}
export function altSource(s:number,alt:boolean){
 s=clamp(s,0,altLength(alt));
 if(!alt||s<=down)return ALT_START+s;
 if(s>=restore)return Math.min(ALT_END,ALT_START+s-lag);
 return ALT_START+s-(1-ALT_SPEED)*(rampArea(s,down,shelf)-rampArea(s,unshelf,restore));
}
export function altScreen(t:number,alt:boolean){
 t=clamp(t,ALT_START,ALT_END);
 if(!alt||t<=ALT_START+down)return t-ALT_START;
 if(t>=ALT_END)return altLength(alt);
 let lo=0,hi=altLength(alt);
 for(let i=0;i<40;i++){const s=(lo+hi)*.5;if(altSource(s,true)<t)lo=s;else hi=s;}
 return (lo+hi)*.5;
}
// A low side view that shares the bird and the event near the bottom of
// frame. One upward reframe follows the actual lift. No macro reversal.
export function alternateShoalCamera(s:number,alt:boolean,impact:T.Vector3){
 const t=altSource(s,alt),base=reachCameraAt(t),r=reachRecoil(t);
 if(!alt||s<=.66||t>=56.48)return {...base,near:.06,source:t,lightAim:base.aim,recoil:r};
 const form=smootherstep(s,.66,5.455);
 const escape=smootherstep(t,54.33,56.48);
 const lift=smootherstep(t,52.265,52.692);
 const target=v(impact.x-.243-.183*lift,lerp(.383,.942,lift)+.042*smootherstep(t,53.01,53.74)*(1-smootherstep(t,54.25,54.88)),impact.z-.155-.105*lift);
 const d=lerp(2.72,2.33,smootherstep(s,5.28,7.55))+.16*smootherstep(t,53.0,54.67);
 const az=lerp(-.448,-.321,smootherstep(t,52.21,54.75));
 const el=lerp(.157,.101,smootherstep(t,52.20,53.05));
 const p=target.clone().add(v(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(d));
 const w=form*(1-escape);
 const fov=lerp(base.fov,lerp(39.5,36.2,lift),w);
 return {eye:to3(v(...base.eye).lerp(p,w)),aim:to3(v(...base.aim).lerp(target,w)),fov,
  near:lerp(.06,.036,w),source:t,lightAim:base.aim,recoil:{pitch:r.pitch*(1-w*.65),roll:r.roll}};
}
