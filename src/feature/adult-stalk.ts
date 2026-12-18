import {beat,clamp,ease,type Pose} from '../pose';
import {CREST_GROUP} from '../crests-final';
import {adultLegSolver,airborne,angleMix,blendXZ,footMark,offset,sides,standingAt,toward,
  type AdultMotion,type AdultRig,type Footing,type FootMark,type Side,type XZ} from './adult-foot-contact';

export type StalkBeat={
  /** Film seconds. Consecutive beats need not be contiguous: leave an actual standstill. */
  from:number,to:number,end:XZ,steps?:number,
  /** A glance in the following gap, -1 or 1 relative to the bird. */
  look?:Side,
};
export type StalkOptions={
  start:XZ,beats:readonly StalkBeat[],firstFoot?:Side,heading?:number,
  /** A stance measured at the end of the preceding performance. */
  entry?:AdultMotion,
};
export const FEATURE_ADULT_CLOSE_STALK={
  start:[23,-9.40],
  beats:[
    {from:209.4,to:212.53,end:[24,-9.54],steps:3,look:1},
    {from:213.50,to:216.55,end:[25.07,-9.73],steps:3,look:-1},
    {from:217.48,to:219.90,end:[26.22,-9.94],steps:4,look:1},
  ],
} as const satisfies StalkOptions;

type Pair=[FootMark,FootMark];
type Step={
  from:number,to:number,
  heading:number,priorHeading:number,
  retract:FootMark,landing:FootMark,plant:Pair,side:Side,index:number,touch:number,height:number,
};
type Drift={from:number,to:number,a:XZ,b:XZ,profile:number[]};
const ready:Pose={upright:.195,body:-.082,neck:.244,pitch:.156,puff:.014};
const mix=(a:number,b:number,x:number)=>a+(b-a)*x;
const rampArea=(u:number)=>u*u*u*(1-.5*u);

// Integrate a speed which builds once per run of steps, cruises while feet
// alternate, then decelerates once. A step boundary no longer applies its
// own stop and restart to the body's translation.
function flow(t:number,from:number,to:number){
  const duration=to-from,x=clamp(t-from,0,duration);
  const head=Math.min(.44,.18*duration),tail=Math.min(.49,.20*duration);
  const area=duration-.5*(head+tail);
  if(x<head)return head*rampArea(x/head)/area;
  if(x>duration-tail)return 1-tail*rampArea((duration-x)/tail)/area;
  return (x-.5*head)/area;
}

// Monotone interpolant through the sampled ground under the trunk. Toe
// support is solved separately against the full mesh, not this curve.
function supportProfile(heights:number[],u:number){
  const n=heights.length-1,x=u*n,i=Math.min(n-1,Math.floor(x)),f=x-i;
  const a=heights[i],b=heights[i+1],d=b-a;
  const prev=a-(heights[i-1]??a),next=(heights[i+2]??b)-b;
  const tangent=(p:number,q:number)=>p*q>0?2*p*q/(p+q):0;
  return mix(a,b,f*f*(3-2*f))+f*(1-f)*((1-f)*tangent(prev,d)-f*tangent(d,next));
}

/** Mutable rig is only the destination; sampling depends on film time and static footing. */
export function createAdultStalk(rig:AdultRig,floor:Footing,{start,beats,heading,firstFoot=-1,entry}:StalkOptions){
  if(!beats.length)throw new RangeError('Adult stalk needs at least one timed stride beat');
  const size=rig.root.scale.y,legs=adultLegSolver(rig);
  const plumes=rig.head.getObjectByName(CREST_GROUP)?.children??[];
  const initialHeading=heading??entry?.heading??toward(start,beats[0].end);
  const base=standingAt(start,floor);
  if(entry&&entry.root.distanceTo(base)>.006)throw new RangeError('Pass the true preceding stance at the same terrain anchor');
  const firstPair=(entry?.feet??sides.map(side=>legs.clear(footMark(start,initialHeading,side,size,floor),side,floor))) as Pair;
  const idle=entry?.pose??ready;
  const steps:Step[]=[];
  const drives:Drift[]=[];
  let at=start,priorHeading=initialHeading,plant=firstPair;
  let foot:Side=firstFoot,until=-Infinity;
  for(const [i,b] of beats.entries()){
    const distance=Math.hypot(b.end[0]-at[0],b.end[1]-at[1]);
    if(b.from<until||b.to<=b.from||distance<.001||![b.from,b.to,...b.end].every(Number.isFinite))
      throw new RangeError('Stalk beats must progress on the ground and in time without overlap');
    const count=b.steps??Math.ceil(distance/(.335*size));
    if(!Number.isInteger(count)||count<1||distance/count>.43*size)
      throw new RangeError('Stalk stride exceeds the leg reach; add a step or shorten the beat');
    const direction=toward(at,b.end),weights=Array.from({length:count},(_,k)=>1+.13*Math.cos(2.43*k+1.81*i));
    const total=weights.reduce((a,c)=>a+c,0);
    const heights=[standingAt(at,floor).y];
    let time=b.from,elapsed=0;
    for(let k=0;k<count;k++){
      elapsed+=weights[k]/total;
      const end=blendXZ(at,b.end,k===count-1?1:(k+1)/count);
      const to=k===count-1?b.to:mix(b.from,b.to,elapsed);
      const swing=foot===-1?0:1,index=steps.length,touch=[.62,.57,.66,.61][index%4];
      const landing=legs.clear(footMark(end,direction,foot,size,floor,k===count-1?.151:.186),foot,floor);
      heights.push(standingAt(end,floor).y);
      steps.push({from:time,to,heading:direction,priorHeading,
        retract:plant[swing],landing,plant,side:foot,index,touch,height:size*[.146,.120,.158,.111,.139][index%5]});
      plant=foot===-1?[landing,plant[1]]:[plant[0],landing];
      priorHeading=direction;foot=foot===-1?1:-1;time=to;
    }
    // The first toe probes before the trunk advances. Later runs borrow a
    // small lean from the preceding two-foot stance; let the last weight
    // transfer resolve after the foot has already found its support.
    const ahead=i?Math.min(.13,.17*(b.from-beats[i-1].to)):0;
    const carry=Math.min(.23,.30*((beats[i+1]?.from??b.to+.8)-b.to));
    drives.push({from:b.from+(i? -ahead:Math.min(.13,.10*(b.to-b.from))),to:b.to+carry,
      a:at,b:b.end,profile:heights});
    at=b.end;until=b.to;
  }
  const contacts=steps.map(s=>({
    at:mix(s.from,s.to,s.touch),side:s.side,point:s.landing.point.clone(),yaw:s.landing.yaw,
  }));
  const startAt=beats[0].from,endAt=beats[beats.length-1].to;

  function sample(t:number):AdultMotion{
    if(!Number.isFinite(t))throw new RangeError('Use a finite film time');
    let s:Step|undefined,previous:Step|undefined;
    for(const step of steps){
      if(t<step.from)break;
      if(t<step.to){s=step;break;}
      previous=step;
    }
    const resting=!s;
    let yaw=s?.heading??previous?.heading??initialHeading,
      feet:Pair=previous?(previous.side===-1?[previous.landing,previous.plant[1]]:[previous.plant[0],previous.landing]):firstPair;
    let point=start,y=base.y;
    for(const drive of drives){
      if(t<drive.from)break;
      const distance=flow(t,drive.from,drive.to);
      point=blendXZ(drive.a,drive.b,distance);
      y=supportProfile(drive.profile,distance);
      if(t<drive.to)break;
    }
    let shift=0,load=0,peek=0,glance=0,blink=0,breath=0;
    const lower=entry?ease(t,startAt-1.70,startAt+.54):ease(t,startAt-1.38,startAt);

    if(s){
      const f=clamp((t-s.from)/(s.to-s.from)),contact=s.touch;
      // Rounded heel-to-toe travel without an artificial stop in midair.
      // The toe slows as it touches; the planted foot then stays exactly
      // there while the shoulder drops onto it a fraction later.
      const reach=ease(f,.025,contact);
      const lift=s.height*(ease(f,.018,.245)-ease(f,.285,contact));
      const curl=.89*beat(f,.02,.23,.32,contact);
      const moving=f<contact?legs.clear(airborne(s.retract,s.landing,reach,lift,curl,.072*curl,floor,size),s.side,floor):s.landing;
      feet=s.side===-1?[moving,s.plant[1]]:[s.plant[0],moving];
      shift=s.side*(-.013*beat(f,.018,.25,contact-.12,contact+.12)+.016*beat(f,contact-.045,contact+.19,.86,1))*size;
      yaw=angleMix(s.priorHeading,s.heading,ease(f,.13,.89));
      point=offset(point,yaw,shift,0);
      load=beat(f,contact-.02,contact+.18,.87,1);
      peek=beat(f,.10,.37,contact-.04,.92);
      glance=(s.index===0?.31:s.index===3?-.26:0)*beat(f,0,.20,.36,.65);
    }
    if(resting){
      const i=beats.findIndex((b,k)=>t>=b.to&&t<(beats[k+1]?.from??b.to+2.6));
      if(i>=0){
        const b=beats[i],gap=(beats[i+1]?.from??(b.to+2.6))-b.to,u=clamp((t-b.to)/gap);
        glance=(b.look??0)*(gap>1.8?.75:1)*beat(u,.04,.31,.53,.96);
        const shut=Math.min(.15,.12/gap);
        blink=beat(u,.58,.58+shut*.36,.58+shut*.58,.58+shut);
        breath=beat(u,0,.36,.52,1)+.32*beat(u,.55,.75,.82,1);
      }
    }
    if(entry){
      // In the pause after the short dance, inspect where the lead foot
      // will go. No jump from a completely still pose into a 0.5s tuck.
      glance+=.38*beat(t,startAt-2.69,startAt-2.2,startAt-1.72,startAt-.32);
      breath+=.68*beat(t,startAt-2.36,startAt-1.52,startAt-1.28,startAt-.19);
    }
    // Keep the forward silhouette stable even at the hips' small diagonal
    // transfer. The eyes then break the lock only at a deliberate pause.
    const soften=ease(t,endAt+.65,endAt+2.25);
    const pose:Pose={
      upright:mix(idle.upright??.195,.023,lower)+.088*soften,
      body:mix(idle.body??-.082,-.175,lower)-.013*load+.013*breath+.028*soften,
      neck:mix(idle.neck??.244,.585,lower)+.012*peek-.016*Math.abs(glance)-.069*soften,
      pitch:mix(idle.pitch??.156,.238,lower)+.008*load+.013*peek+.026*glance,
      yaw:mix(idle.yaw??0,0,lower)+.192*glance-1.27*shift,
      tilt:mix(idle.tilt??0,0,lower)-.052*glance+.023*load*(s?.side??1),
      puff:mix(idle.puff??.014,.017,lower)+.028*load+.024*breath,
      pupil:clamp(mix(idle.pupil??0,0,lower)+.25*peek+.79*glance,-1,1),
      blink:Math.max((idle.blink??0)*(1-lower),blink),wings:0,fish:0,
    };
    const root=base.clone().set(point[0],y,point[1]);
    // Marks are reused during stance. Return copies so a camera/probe can't
    // corrupt future frames by editing the position it just sampled.
    const copied=feet.map(m=>({...m,point:m.point.clone()})) as Pair;
    return {root,heading:yaw,pose,feet:copied};
  }
  function apply(t:number){
    const q=sample(t);
    rig.anchor.copy(q.root);rig.root.rotation.y=q.heading;
    rig.pose(q.pose,t);
    // A direct seek from the dance also clears its local crest recoil.
    for(const plume of plumes){plume.rotation.y=0;plume.rotation.z=0;}
    legs.pin(q.feet,q.heading);
    return q;
  }
  return {sample,apply,startAt,endAt,contacts,feet:legs.feet};
}
