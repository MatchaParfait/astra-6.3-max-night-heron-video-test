import {clamp} from '../pose';
import {track,type TrackKnot,type Triplet} from '../feature/route';
import {reachCameraAt as baseCamera,reachRecoil} from './route';

export const SHOAL_WINDOW=[46.80,56.80] as const;
export const SHOAL_CUES={entry:52.100955529,bite:52.21,exit:52.292772656,firstBead:52.355,grip:52.79,fold:53.63,swallow:54.228} as const;
const [from,to]=SHOAL_WINDOW;
const ahead=[46.94,47.30,49.46,49.89] as const;
export const SHOAL_SLOW=[51.25,51.43,52.31,52.54] as const;
const rate=.34;
const [a,b,c,d]=SHOAL_SLOW;
const duration=([p0,p1,p2,p3]:readonly [number,number,number,number])=>.5*(p2+p3-p0-p1);
const borrowed=(1-rate)*duration(SHOAL_SLOW);
const boost=borrowed/duration(ahead);

// Exact integral of each speed ramp; no accumulated history or held frames.
// The extra .7161s is borrowed solely from the pre-catch approach. The
// swallow/camera exit use 1× local time and the shot is still ten seconds.
function area(t:number,u:number,v:number){
 const w=clamp((t-u)/(v-u));
 return (v-u)*w*w*w*(1-.5*w)+Math.max(0,t-v);
}
const pulseArea=(t:number,[u,v,x,y]:readonly [number,number,number,number])=>area(t,u,v)-area(t,x,y);
export function shoalSourceAt(t:number,reframe:boolean){
 if(!reframe||t<=ahead[0]||t>=d)return t;
 return t+boost*pulseArea(t,ahead)-(1-rate)*pulseArea(t,SHOAL_SLOW);
}
export function shoalScreenAt(src:number,reframe:boolean){
 if(!reframe||src<=ahead[0]||src>=d)return src;
 let l:number=from,r:number=to;
 for(let i=0;i<35;i++){
  const m=(l+r)/2;
  if(shoalSourceAt(m,true)<src)l=m;
  else r=m;
 }
 return r;
}

// One lower oblique arc. No custom look-at tracking of the head/fish, no
// vertical swing, no cut, and no dolly zoom. Rim vegetation and part of the
// flank hold location in frame as the line of sight comes slightly around.
// All offsets and FOV derivative return to zero before the last half second.
const around=[
 [46.80,0,0,0,0,0,0,0],
 [47.55,.022,-.052,-.11,.020,-.018,.015,-.72],
 [49.30,.145,-.155,-.37,-.006,-.057,.045,-1.10],
 [50.62,.290,-.288,-.72,-.105,-.042,.014,.42],
 [51.43,.433,-.376,-.91,-.258,-.024,-.052,1.94],
 [52.12,.518,-.389,-.98,-.284,-.012,-.042,2.29],
 [52.59,.681,-.266,-.73,-.210,.095,-.014,2.85],
 [53.30,.626,-.204,-.59,-.105,.116,-.032,2.23],
 [54.17,.466,-.154,-.47,-.022,.087,.010,1.86],
 [55.18,.176,-.075,-.27,-.052,.042,.008,1.1],
 [56.25,0,0,0,0,0,0,0],
 [56.80,0,0,0,0,0,0,0],
] as const satisfies readonly TrackKnot[];
export function shoalCameraAt(t:number,reframe:boolean){
 const source=shoalSourceAt(t,reframe),orig=baseCamera(source);
 const recoil=reachRecoil(source);
 if(!reframe||t<=from||t>=56.25)return {...orig,recoil,source,lightAim:orig.aim};
 const [x,y,z,u,v,w,f]=track(around,t);
 const eye=[orig.eye[0]+x,orig.eye[1]+y,orig.eye[2]+z] as Triplet;
 const aim=[orig.aim[0]+u,orig.aim[1]+v,orig.aim[2]+w] as Triplet;
 return {eye,aim,fov:orig.fov+f,source,lightAim:orig.aim,
  recoil:{pitch:recoil.pitch*.78,roll:recoil.roll*.78}};
}
