import {beat,clamp,ease,type Pose} from '../pose';

/** Local river coordinates. The current carries the bird through its two
 * longer glides. Stroke times mark the start of each submerged power phase;
 * they are intentionally unequal, not a sine loop or an animation on rails. */
export const SWIM_SPAN=[84,97] as const;
const centre=88.76;
const starts=[82.03,82.69,83.48,84.12,84.84,85.57,86.11,86.83,87.44,88.00,88.73,
 89.81,90.47,91.03,91.88,92.75,93.36,94.02,94.85,95.59,96.34,97.04,97.68];
const strokes=starts.map((start,i)=>({
 start,side:i%2===0?-1:1,
 thrust:.096+.018*Math.sin(4.24*i),duration:.59+.048*Math.sin(2.84*i+.43),
}));
const smooth=(s:number)=>{const u=clamp(s);return u*u*u*(10+u*(6*u-15));};
const carried=(t:number)=>strokes.reduce((x,k)=>x+k.thrust*smooth((t-k.start)/k.duration),.344*(t-centre));
const origin=carried(centre);
export const BEND=.034;
export function swimPoint(t:number){
 const d=carried(t)-origin;
 // z(x) is the same parabola used by the water shader to recover old
 // portions of the trail. No particle memory is required when seeking.
 return {x:-5.45+d,z:11.44-.227*d+BEND*d*d,slope:-.227+2*BEND*d};
}

export function swimMotion(t:number){
 const p=swimPoint(t);
 let drive=0,bank=0,nod=0;
 for(const k of strokes){
  const u=(t-k.start)/k.duration;
  drive+=k.thrust*10*beat(u,.02,.42,.46,1.04);
  bank+=k.side*(beat(u,.11,.59,.67,1.40)-.26*beat(u,1.02,1.44,1.52,2.18));
  nod+=beat(u,-.13,.25,.39,.94)-.65*beat(u,.46,.82,.97,1.43);
 }
 const drift=Math.sin((t-centre)*2.3+.2);
 const heave=.011*drift+.006*Math.sin(4.27*t+.42)+.008*nod;
 const pitch=.342-.013*nod+.011*Math.sin((t-centre)*2.69+.71);
 const bankAngle=.023*bank+.011*Math.sin(2.12*t+.82);
 const yaw=Math.atan2(1,p.slope)+.013*bank+.008*drift;
 // A glance on the glide. The head levels itself against trunk roll and
 // pitch, then points forward again before the next acceleration.
 const check=beat(t,88.23,88.89,89.38,90.10);
 const neckReach=beat(t,88.71,89.22,89.51,90.12);
 const pose:Pose={
  neck:.108+.061*neckReach+.010*nod,
  pitch:.059-pitch+.058*neckReach-.009*drift,
  yaw:.066+.244*check+.021*Math.sin(t*2.86)-.010*bank,
  tilt:-.81*bankAngle-.052*check,
  pupil:.51*beat(t,88.14,88.58,89.28,89.81)-.16*beat(t,89.81,90.15,90.50,90.88),
  blink:beat(t,89.72,89.78,89.81,89.89),puff:.016+.012*Math.sin(2.71*t-.4),
 };
 return {...p,time:t,y:-.648+heave,yaw,pitch,roll:bankAngle,drive,pose};
}
export type SwimMotion=ReturnType<typeof swimMotion>;

export function kickAt(t:number,side:number){
 let press=0,fold=0;
 for(const k of strokes){
  if(k.side!==side)continue;
  const a=t-k.start;
  press+=beat(a,-.03,.36,.43,.93);
  fold+=beat(a,.28,.52,.64,.96);
 }
 return {press,fold};
}

// Position of each pressure impulse at the water, not a constant offset
// from today's rump. New ripples stay where the feet pushed, then decay.
export const paddles=strokes.map(k=>{
 const at=k.start+.22,{x,z,slope}=swimPoint(at);
 const f=1/Math.hypot(1,slope),lateral=.195*k.side;
 return {at,x:x+f*(-.317+lateral*slope),z:z+f*(-.317*slope-lateral),strength:k.thrust*10};
});
