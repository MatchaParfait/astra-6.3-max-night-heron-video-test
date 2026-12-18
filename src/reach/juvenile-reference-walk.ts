import * as T from 'three';
import {beat,clamp,ease,type Pose} from '../pose';
import {adultLegSolver,footMark,angleMix,offset,
 type AdultRig,type Footing,type FootMark,type Side} from '../feature/adult-foot-contact';
import {JUVENILE_FORWARD as W,type LateJuvenileRoute} from './juvenile-forward';

type Transit=(t:number,pose:Pose)=>Pose;
type Step={i:number;land:number;lift:number;arc:number;mark:FootMark;leave:FootMark;legacy:boolean};
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const Y=v(0,1,0),mix=T.MathUtils.lerp;
const THIGH=.339,SHIN=.329; // C/D-approved limb lengths, unchanged
const side=(i:number):Side=>i===0?-1:1;
const toeCurl=(digit:number)=>digit===3?-.22:.40+.068*digit;
const stridePhrases=[.86,1.08,1.06,.94,1.13,.84,1.04,1.02];

// This is a weight transfer within a continuous walk, not a restart.
// Measured floor contacts at 235.22 / 235.92 / 236.43 / 237.08 / 237.73.
// The chest leads, the pelvis rolls over the second support, the flatter
// silhouette carries through the next step rather than bouncing back.
export const JUVENILE_SHOULDER={lead:234.98,mark:236.19,release:238.60} as const;
function shoulderPhrase(t:number){
 const sustain=1-ease(t,237.17,JUVENILE_SHOULDER.release);
 const roll=.11*ease(t,235.03,235.31)+.57*ease(t,235.35,235.96)+.32*ease(t,235.93,236.29);
 const tip=.383*roll*sustain;
 const lead=.036*beat(t,JUVENILE_SHOULDER.lead,235.30,235.65,236.22)+.020*roll*sustain;
 return {tip,lead};
}

// The socket follows the tipped belly. In the full forward posture the
// old right attachment was too close to the narrowing front of the shell.
export const juvenileShoulderSetback=(t:number)=>.18*shoulderPhrase(t).tip;

export function createReferenceWalk(rig:AdultRig,floor:Footing,path:LateJuvenileRoute,legacyPose:Transit){
 const solver=adultLegSolver(rig),legs=solver.legs,scale=rig.root.scale.y;
 const s0=path.at(W.enter).s,fitUntil=path.at(252.03).s,gait=path.stride;
 const first=Math.floor(s0/gait)-4;
 const take=Math.ceil(path.at(233.42).s/gait),give=Math.ceil(path.at(251.20).s/gait);
 const length=(give-take)*gait;
 let all=Math.max(2,Math.round(length/.218));
 if((all-(give-take))%2!==0)all++;
 const interval=Array.from({length:all},(_,i)=>stridePhrases[i%stridePhrases.length]);
 const units=interval.reduce((a,b)=>a+b,0);
 const nFor=(n:number)=>(n+1)%2;
 const markAt=(i:number,p:T.Vector3,facing:number,width:number)=>solver.clear(
  footMark([p.x,p.z],facing,side(i),scale,floor,0,width),side(i),floor);
 const steps:Step[]=[];
 const planted:FootMark[]=[];
 function add(i:number,land:number,mark:FootMark,legacy:boolean,slot:number){
  const prev=steps.at(-1);
  const phase=legacy?.92*gait:(land-(prev?.land??land-gait))*(.59+.045*Math.sin(slot*1.7+.4));
  const lift=legacy&&(!prev||prev.legacy)?land-phase:Math.max(land-phase,(prev?.land??land-phase)+.020);
  if(planted[i])steps.push({i,land,lift,mark,leave:planted[i],legacy,arc:.073+.009*Math.sin(slot*2.17+.2)});
  planted[i]=mark;
 }
 function old(n:number){
  const i=nFor(n),j=(n-i+1)/2,land=n*gait,p=path.contact(i,j);
  const mark=land>s0&&land<=fitUntil?markAt(i,p.p,p.yaw-side(i)*.105,0)
   :{point:p.p.clone(),yaw:p.yaw,pitch:0,curl:0,planted:true};
  add(i,land,mark,true,n);
 }
 for(let n=first;n<=take;n++)old(n);
 let accumulated=take*gait;
 for(let j=1;j<all;j++){
  accumulated+=length*interval[j-1]/units;
  const i=nFor(take+j);
  // A ledge glance is a few short steps, not the narrow adult's grip or
  // the juvenile platform's exact stride. Each lead mark is behind the
  // old .27-ahead blocking mark so the hip can pass it before the next step.
  const lead=.145+.021*Math.sin(j*1.48+.41);
  const lane=accumulated+lead;
  const face=path.facing(lane)+.023*Math.sin(j*1.61+.38);
  add(i,accumulated,markAt(i,path.pointAt(lane),face,.151+.013*Math.cos(j*1.91)),false,j);
 }
 for(let n=give;n<=Math.ceil(path.at(W.exit).s/gait)+3;n++)old(n);

 function feet(s:number,w:number,moving:number){
  const j=steps.findIndex(k=>s<k.land);
  const stance=steps[j-1],next=steps[j];
  if(!stance||!next)throw Error('Reference walk outside contact plan.');
  const pair=[steps[j-2].mark,steps[j-2].mark] as [FootMark,FootMark];
  pair[stance.i]=stance.mark;pair[next.i]=next.leave;
  if(s<=next.lift)return {pair,stance,next};
  const u=clamp((s-next.lift)/(next.land-next.lift));
  const {i,leave:from}=next;
  let to=next.mark;
  if(next.legacy&&next.lift<s0&&next.land>s0){
   // We enter in a legacy swing. Keep its derivative at the seam, then
   // join the newly calibrated landing before the toe goes down.
   const raw=path.contact(i,(Math.round(next.land/gait)-i+1)/2);
   const a=ease(s,s0,next.land);
   to={...to,point:raw.p.clone().lerp(to.point,a),pitch:to.pitch*a};
  }
  const newFlight=next.legacy?w*.70:w;
  const f=mix(ease(u,0,1),ease(u,.095,.88),newFlight);
  const pt=from.point.clone().lerp(to.point,f);
  const ground=floor(pt.x,pt.z);
  if(Number.isFinite(ground))pt.y=Math.max(pt.y,ground+.015);
  const arc=(ease(u,.01,.36)-ease(u,.46,1))*next.arc*scale;
  pt.y+=mix(.067*Math.sin(Math.PI*f)*moving,arc,newFlight);
  const curl=.59*newFlight*beat(u,.014,.225,.43,.935);
  const pitch=mix(from.pitch,to.pitch,f)+.09*Math.sin(Math.PI*f)*moving*(1-newFlight)-.082*curl;
  const mark={point:pt,yaw:angleMix(from.yaw,to.yaw,f),pitch,curl,planted:false};
  const clear=solver.clear({...mark,point:pt.clone()},side(i),floor);
  pt.y=mix(pt.y,clear.point.y,w);
  pair[i]=mark;
  return {pair,stance,next};
 }

 function apply(t:number,base:Pose,steady=false,shoulder=false,gazeCarried=false){
  if(t<=W.enter||t>=W.exit)return false;
  const w=beat(t,W.enter,W.full,W.relax,W.exit);
  const {p:guide,s}=path.at(t),facing=path.facing(s);
  const nearby=path.at(t+.18).p.clone().sub(path.at(t-.18).p);
  const pace=Math.hypot(nearby.x,nearby.z);
  const rolling=ease(pace,0,.04),drive=w*ease(pace,.025,.089);
  const {pair,stance,next}=feet(s,w,rolling);
  const phase=clamp((s-stance.land)/(next.land-stance.land));
  // First the reaching toes find mud. The weight arrives after touchdown
  // and passes the pad while the opposite hock is already folding.
  const transfer=ease(phase,.055,.51),press=beat(phase,.06,.31,.52,1);
  const across=.024*side(stance.i)*(2*transfer-1);
  const rootXZ=offset([guide.x,guide.z],facing,drive*across,drive*(.008+.008*press));
  const y=.63*guide.y+.185*(path.at(t-.175).p.y+path.at(t+.175).p.y);
  const root=v(rootXZ[0],mix(guide.y,y,drive),rootXZ[1]);

  // A real bird flexes into a reach and opens out when it goes past the
  // step, instead of tilting a standing model forward for the whole shot.
  // One broader reach on the ledge; no repeated deep nod or eye-loop.
  const ledge=beat(t,238.95,239.92,240.61,242.74);
  const wake=beat(t,235.2,236.15,237.45,238.15);
  const clear=beat(t,243.10,244.08,245.15,246.72);
  const flat=-.026*press+.012*beat(phase,.54,.72,.88,1);
  const up=mix(base.upright??.54,.425-.107*ledge-.038*wake+.049*clear+flat,drive);
  const originalHip=.527+.233*(base.upright??.54)+(base.body??0)+.014*Math.cos(s*9)*rolling;
  const hip=mix(originalHip,.553+.005*press-.012*ledge+.008*clear,drive);
  const neck=mix(base.neck??.08,.138+.105*ledge+.026*wake-.020*clear+.021*beat(phase,.45,.70,.87,1)-.016*press,drive);
  const pitch=mix(base.pitch??0,.137+.044*ledge+.014*clear,drive);
  const pose:Pose={...base,upright:up,body:hip-.527-.233*up,travel:0,neck,pitch,
   headLift:(base.headLift??0)+drive*(.049+.022*press+.022*ledge-.026*clear)};

  let knees:T.Vector3[]|undefined;
  let lengths=[[THIGH,SHIN],[THIGH,SHIN]];
  if(w<1){
   legacyPose(t,base);rig.root.updateMatrixWorld(true);
   knees=legs.map(l=>l.ankle.getWorldPosition(v()));
   lengths=legs.map(l=>[mix(l.upper.scale.y,THIGH,w),mix(l.shin.scale.y,SHIN,w)]);
  }
  const toes=pair.map(f=>f.point.clone().sub(root).applyAxisAngle(Y,-facing).divideScalar(scale));
  const hips=legs.map((_,i)=>v(side(i)*.134,.527+.233*up,.076+side(i)*.085-.14*up));
  let body=pose.body??0;
  for(let i=0;i<2;i++){
   const h=hips[i],p=toes[i],limit=lengths[i][0]+lengths[i][1]-.012*w;
   body=Math.min(body,p.y+Math.sqrt(Math.max(.0001,limit**2-(p.x-h.x)**2-(p.z-h.z)**2))-h.y);
  }
  if(steady){
   // Keep this exact press, hip, torso inclination, landing and neck skin.
   // Only absorb the step-frequency displacement at the head. The longer
   // ledge inspection and the actual camera motion pass through unchanged.
   // Explicit film-time terms, not a previous-frame low pass: a backward
   // seek and 3x playback solve to the same pose.
   const hold=.91;
   const dUp=flat*drive;
   const dNeck=(.021*beat(phase,.45,.70,.87,1)-.016*press)*drive;
   const dBody=.005*press*drive-.233*dUp+(body-(pose.body??0))*drive;
   const dY=dBody+.451*dUp+(.413-1.09*pitch)*dNeck+.022*press*drive;
   const dZ=.796*dNeck-.361*dUp+.008*press*drive/scale;
   // Cancel the small change in bill direction caused by tilting the
   // shoulder, including the resulting lift term in the pose solver.
   const dPitch=.097*dUp;
   pose.pitch=pitch+hold*dPitch;
   pose.headSway=-hold*drive*across/scale;
   pose.headLift=(pose.headLift??0)+hold*(-dY+dPitch*(.13+1.09*neck));
   pose.headReach=-hold*dZ;
  }
  if(shoulder){
   const {tip,lead}=shoulderPhrase(t);
   if(tip||lead){
    // Pose and solve around the same physical pivot: the hocks follow the
    // carried hips but keep their prior pads, toes and link lengths. No
    // fresh footstep, tail bend, pitch on the skull or change in route.
    const z=.076-.14*up,c=Math.cos(tip),s=Math.sin(tip);
    let room=0;
    for(let i=0;i<2;i++){
     const h=hips[i],p=toes[i],dz=h.z-z,limit=lengths[i][0]+lengths[i][1]-.012*w;
     h.y-=dz*s;
     h.z=z+c*dz+lead;
     const ceiling=p.y+Math.sqrt(Math.max(.0001,limit**2-(p.x-h.x)**2-(p.z-h.z)**2));
     room=Math.min(room,ceiling-h.y-body);
    }
    for(const h of hips)h.y+=room;
    pose.thoraxTip=tip;pose.thoraxCarry=lead;pose.thoraxDrop=room;
    if(gazeCarried)pose.gazeFollowsThorax=1;
   }
  }
  rig.anchor.copy(root);rig.root.rotation.y=facing;rig.pose({...pose,body},t);
  for(let i=0;i<2;i++){
   const [thigh,shin]=lengths[i],l=legs[i],p=toes[i],h=hips[i],m=pair[i];
   h.y+=body;
   const axis=p.clone().sub(h),d=Math.max(axis.length(),1e-5);
   axis.divideScalar(d);
   const along=clamp((d*d+thigh*thigh-shin*shin)/(2*d),-thigh,thigh);
   const bend=v(side(i)*.085,.023,-1);
   bend.addScaledVector(axis,-bend.dot(axis)).normalize();
   if(knees){
    const old=knees[i].clone().sub(root).applyAxisAngle(Y,-facing).divideScalar(scale).sub(h);
    old.addScaledVector(axis,-old.dot(axis));
    if(old.lengthSq()>1e-8)bend.copy(old.normalize().lerp(bend,w).normalize());
   }
   const knee=h.clone().addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,thigh**2-along**2)));
   l.upper.position.copy(knee);l.upper.scale.y=thigh;
   l.upper.quaternion.setFromUnitVectors(Y,h.clone().sub(knee).normalize());
   l.shin.position.copy(p);l.shin.scale.y=shin;
   l.shin.quaternion.setFromUnitVectors(Y,knee.clone().sub(p).normalize());
   l.ankle.position.copy(knee);l.foot.position.copy(p);
   if(w===1||m.planted)l.foot.rotation.set(m.pitch,m.yaw-facing,0,'YXZ');
   else{
    const old=new T.Quaternion().setFromEuler(new T.Euler(m.pitch,m.yaw-facing,0,'XYZ'));
    const model=new T.Quaternion().setFromEuler(new T.Euler(m.pitch,m.yaw-facing,0,'YXZ'));
    l.foot.quaternion.copy(old.slerp(model,w));
   }
   l.foot.children.forEach((finger,k)=>{finger.rotation.x=m.curl*toeCurl(k>>1);});
  }
  return true;
 }
 return {apply};
}
