import {beat,clamp,type Pose} from '../pose';

// Selected actions only. Older, superseded catch and lead attempts are not part of this cut.
/** Opt-in, standalone study. Keep the approved blink, gaze and breast
 * undercurrent. Neck flex and the roll of breath trail the eyes. */
export function watchBank(t:number):Pose{
  const up=beat(t,21.91,22.40,23.77,24.77);
  const near=beat(t,24.12,24.91,26.55,28.06);
  const neck=beat(t,24.27,25.05,26.73,28.13);
  const inhale=beat(t,19.42,20.49,20.69,21.89);
  const release=beat(t,23.08,24.23,24.36,25.89);
  return {
    upright:.83,neck:.020+.006*inhale+.019*neck+.005*release,
    pitch:.12-.048*up+.091*near,yaw:.124*up-.105*near,
    tilt:-.067*up+.021*near,
    pupil:.68*beat(t,21.5,22.2,24.3,25.9),
    blink:.91*beat(t,26.38,26.53,26.58,26.65),
    puff:.035+.013*Math.sin(t*1.37)+.021*inhale+.014*release,
  };
}
type Additive=Pick<Pose,'neck'|'pitch'|'yaw'|'tilt'|'pupil'|'puff'|'blink'>;
function add(p:Pose,x:Additive):Pose{
 if(!Object.values(x).some(value=>value!==0))return p;
 return {...p,neck:(p.neck??.03)+(x.neck??0),pitch:(p.pitch??0)+(x.pitch??0),
   yaw:(p.yaw??0)+(x.yaw??0),tilt:(p.tilt??0)+(x.tilt??0),
   pupil:clamp((p.pupil??0)+(x.pupil??0),-1,1),puff:(p.puff??0)+(x.puff??0),
   blink:Math.max(p.blink??0,x.blink??0)};
}

// Same accepted bridge glance, with absolute editorial time, not the slow
// physical clock. It fully returns the original before the splash.
function watchWater(t:number,p:Pose){
 const eye=beat(t,115.80,116.02,117.40,118.10);
 const bow=beat(t,115.95,116.58,117.46,118.65);
 const chest=beat(t,116.23,116.65,117.30,118.43);
 const after=beat(t,116.50,116.96,121.20,123.38);
 return add(p,{pupil:.47*eye,yaw:-.038*bow-.008*after,pitch:.065*bow+.016*after,
   neck:.041*bow+.007*after,puff:.018*chest});
}

// A half-second of orienting to the reed side. The contour of the cheek
// clears the shoulder for a beat; the bill doesn't hunt the camera.
function listenInReeds(t:number,p:Pose){
 const eye=beat(t,38.15,38.42,39.43,40.68);
 const turn=beat(t,38.49,39.14,40.66,42.25);
 const cant=beat(t,39.01,39.44,40.05,41.87);
 const quiet=beat(t,40.81,41.53,42.33,43.77);
 return add(p,{pupil:-.56*eye,yaw:-.105*turn-.028*cant,pitch:-.032*turn+.030*quiet,
   tilt:.094*cant+.028*turn,neck:.038*turn+.008*quiet,
   puff:.012*quiet,blink:.83*beat(t,42.60,42.65,42.70,42.79)});
}

export function filmWaiting(site:'willow'|'shoal'|'pier',t:number,p:Pose):Pose {
 if(site==='willow'&&t>19.42&&t<28.13)return watchBank(t);
 if(site==='shoal'&&t>38.15&&t<43.77)return listenInReeds(t,p);
 if(site==='pier'&&t>115.80&&t<123.38)return watchWater(t,p);
 return p;
}
