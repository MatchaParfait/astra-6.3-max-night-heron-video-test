import {beat, ease, type Pose} from '../pose';

type Contact=Readonly<Required<Pick<Pose,'neck'|'pitch'|'upright'|'body'>>>;
export type ShoalAccent=(t:number,original:Pose,tap:Contact)=>Pose;

/** A cautious, closed-bill test of the shallows, not a second fishing strike.
 * Resolve against the calibrated pose, never an uncalibrated angle or a
 * globally shifted film clock. Called before posing the feet and throat. */
export const feelForWater:ShoalAccent=(t,p,tap)=>{
 if(t<=49.08||t>=53.02||(t>=52.10&&t<=52.18))return p;
 const neck=p.neck??0,pitch=p.pitch??0,up=p.upright??0,body=p.body??0;
 const f=(a:number,b:number)=>ease(t,a,b);
 if(t<52.10){
  // The eye fixes while the body leans. Let the base of the neck creep,
  // load the legs slightly, then let the distal neck and pointed bill pass.
  const at=.325+.153*f(49.12,50.82)+.074*f(50.54,51.91)+(tap.neck-.552)*f(51.72,52.10);
  const angle=.35+.081*f(49.18,50.98)+.068*f(50.68,51.90)+(tap.pitch-.499)*f(51.79,52.10);
  const lift=.45-.186*f(49.25,51.35)-.186*f(51.11,52.00)+(tap.upright-.078)*f(51.78,52.10);
  const lean=tap.body*f(49.25,52.10)-.021*beat(t,51.23,51.69,51.71,52.08);
  const gate=f(49.08,49.25);
  return {...p,neck:neck+(at-neck)*gate,pitch:pitch+(angle-pitch)*gate,
   upright:up+(lift-up)*gate,body:body+(lean-body)*gate,
   pupil:(p.pupil??0)+.34*beat(t,50.70,51.15,51.66,52.09)};
 }
 // Keep the existing 80 ms contact. Bill lifts, neck gathers, shoulders
 // follow 100 ms later. The original blink and look away remain on time.
 return {...p,
   neck:tap.neck-.516*f(52.20,52.60)-.269*f(52.38,52.93)+(neck-.085)*f(52.76,52.80),
   pitch:tap.pitch-(tap.pitch-.31)*f(52.18,52.50)-.22*f(52.41,52.91)+(pitch-.09)*f(52.76,52.80),
   upright:tap.upright+(.45-tap.upright)*f(52.28,53.02),
   body:tap.body*(1-f(52.32,52.70)),
 };
};
