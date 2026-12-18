import * as T from 'three';
import {beat,clamp,ease,type Pose} from '../pose';
import type {TrackKnot} from '../feature/route';
import {adultLegSolver,airborne,footMark,offset,
  type AdultRig,type Footing,type FootMark,type Side,type XZ} from '../feature/adult-foot-contact';

// This close encounter only. The sandbar, landing, other shore transit and
// the next juvenile shot continue to use the previously approved route.
export const JUVENILE_SHORE={inAt:186.84,first:187.55,last:200.48,outAt:201.58} as const;
// side, surveyed legacy stance sample, new lift, new plant, foot arc height.
// These are differently timed, one-off steps, not repetitions of a gait.
const marks=[
  [ 1,188.66,187.96,188.59,.091],[-1,190.04,189.28,189.98,.104],
  [ 1,192.04,191.08,191.83,.101],[-1,194.19,192.72,193.46,.113],
  [ 1,195.94,195.17,195.89,.099],[-1,197.105,196.38,197.03,.104],
  [ 1,197.935,197.26,197.89,.092],[-1,198.652,198.04,198.63,.096],
  [ 1,199.300,198.73,199.27,.087],[-1,199.907,199.38,199.89,.085],
  [ 1,200.480,199.96,200.465,.081],
] as const;
type Feet=[FootMark,FootMark];
type Pass={
  side:Side,lift:number,land:number,arc:number,leave:FootMark,arrive:FootMark,
  sceneRoot:T.Vector3,facing:number,
};
type Legacy=(t:number)=>Pose;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const Y=v(0,1,0),mix=T.MathUtils.lerp;
const curlAngle=(digit:number)=>digit===3?-.22:.40+.068*digit;
const shortAngle=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const eased=(x:number)=>x*x*x*(x*(x*6-15)+10);
const empty=():FootMark=>({point:v(),yaw:0,pitch:0,curl:0,planted:true});
const SHIN=.329,THIGH=.339; // immutable link lengths before the two seam blends

// Use the measured incoming/outgoing velocities instead of stopping the
// body at the boundary of the take. Internal knots still cannot overshoot.
function bodyAt(rows:readonly TrackKnot[],t:number,inSpeed:number[],outSpeed:number[]){
  const end=rows.length-1;
  if(t<=rows[0][0])return rows[0].slice(1);
  if(t>=rows[end][0])return rows[end].slice(1);
  let i=0;
  while(t>rows[i+1][0])i++;
  const a=rows[i],b=rows[i+1],span=b[0]-a[0],u=(t-a[0])/span,q=u*u,r=q*u;
  function velocity(row:number,field:number){
    if(row===0)return inSpeed[field-1];
    if(row===end)return outSpeed[field-1];
    const previous=rows[row-1],current=rows[row],next=rows[row+1];
    const l=(current[field]-previous[field])/(current[0]-previous[0]);
    const h=(next[field]-current[field])/(next[0]-current[0]);
    return l*h<=0?0:2*l*h/(l+h);
  }
  return a.slice(1).map((v,k)=>
    (2*r-3*q+1)*v+(r-2*q+u)*span*velocity(i,k+1)+
    (-2*r+3*q)*b[k+1]+(r-q)*span*velocity(i+1,k+1));
}

export function createJuvenileShore(rig:AdultRig,floor:Footing,legacy:Legacy,basePose:Legacy,
  adultAt:()=>XZ){
  const mechanics=adultLegSolver(rig),legs=mechanics.legs,ground=rig.head.parent!,size=rig.root.scale.y;
  const from=JUVENILE_SHORE.first,to=JUVENILE_SHORE.last;
  function neutralDigits(){
    for(const l of legs)for(const d of l.foot.children)d.rotation.x=0;
  }
  function liveFoot(i:number):FootMark{
    const f=legs[i].foot;
    return {point:f.getWorldPosition(v()),yaw:rig.root.rotation.y+f.rotation.y,
      pitch:f.rotation.x,curl:0,planted:Math.abs(f.rotation.x)<1e-8};
  }
  function fitSole(raw:FootMark,side:Side){
    const {point,yaw}=raw;
    const mark=footMark([point.x,point.z],yaw-side*.105,side,size,floor,0,0);
    if(!raw.planted)mark.pitch=raw.pitch;
    mark.point.y=Math.max(mark.point.y,raw.point.y);
    return mechanics.clear(mark,side,floor);
  }
  function snapshot(t:number){
    neutralDigits();legacy(t);rig.root.updateMatrixWorld(true);
    return {root:rig.root.position.clone(),heading:rig.root.rotation.y,
      feet:[fitSole(liveFoot(0),-1),fitSole(liveFoot(1),1)] as Feet};
  }
  function edgeSpeed(t:number){
    const d=.008;
    legacy(t-d);
    const a=rig.root.position.clone(),heading=rig.root.rotation.y;
    legacy(t+d);
    const rate=rig.root.position.clone().sub(a).divideScalar(2*d).toArray();
    return [...rate,shortAngle(heading,rig.root.rotation.y)/(2*d)];
  }
  const entrance=snapshot(from),passes:Pass[]=[];
  const inSpeed=edgeSpeed(from),outSpeed=edgeSpeed(to);
  const current=[...entrance.feet] as Feet;
  for(const [side,sceneAt,lift,land,arc] of marks){
    const source=snapshot(sceneAt),idx=side===-1?0:1;
    const arrive=source.feet[idx];
    passes.push({side,lift,land,arc,leave:current[idx],arrive,
      sceneRoot:source.root,facing:source.heading});
    current[idx]=arrive;
  }

  // Only the in-shot pelvis clock is rephrased. Endpoints and each
  // surveyed landing are on the original route, at the original marks.
  const bodyTrack:TrackKnot[]=[[from,...entrance.root.toArray(),entrance.heading]];
  for(const [i,p] of passes.entries()){
    const previous=bodyTrack[bodyTrack.length-1];
    const delay=p.lift-.17;
    if(i&&delay-previous[0]>.24)bodyTrack.push([delay,...previous.slice(1)]);
    const nextLift=passes[i+1]?.lift??to;
    const settle=Math.min(.145,(nextLift-p.land)*.62);
    const turn=previous[4]+shortAngle(previous[4],p.facing);
    bodyTrack.push([i===passes.length-1?to:p.land+settle,...p.sceneRoot.toArray(),turn]);
  }
  function pathFeet(t:number):Feet{
    const feet=[...entrance.feet] as Feet;
    for(const e of passes){
      const i=e.side===-1?0:1;
      if(t<=e.lift)break;
      if(t>=e.land){feet[i]=e.arrive;continue;}
      const s=clamp((t-e.lift)/(e.land-e.lift)),advance=eased(s);
      const curl=.74*beat(s,.018,.235,.45,.916);
      const clear=e.arc*(ease(s,.012,.42)-ease(s,.48,1))*size;
      const swing=airborne(e.leave,e.arrive,advance,clear,curl,-.078*curl,floor,size);
      feet[i]=mechanics.clear(swing,e.side,floor);
      break;
    }
    return feet;
  }

  function expression(t:number,root:T.Vector3,baseYaw:number){
    const [ax,az]=adultAt(),d=Math.atan2(ax-root.x,az-root.z);
    const difference=clamp(shortAngle(baseYaw,d),-.58,.58);
    // A quiet, specific look at the adult. Eye leads head; sternum and
    // hips follow, rather than the whole bird turning like a chess piece.
    const eye=beat(t,192.35,192.53,193.86,194.78);
    const head=beat(t,192.67,193.20,193.81,194.88);
    const chest=beat(t,193.06,193.56,194.07,195.14);
    const away=beat(t,197.81,198.34,198.77,199.58);
    const breathe=beat(t,190.16,190.62,190.76,191.22)+.65*beat(t,193.70,194.44,194.55,195.08)
      +.82*beat(t,195.90,196.37,196.49,196.92);
    const groundLook=beat(t,192.41,192.81,193.10,193.51)+.78*beat(t,195.78,196.12,196.45,196.88);
    let side=0,load=0;
    for(const s of passes){
      // Move across the two planted feet BEFORE the leading toe lifts.
      // Hip weight changes the other way only after the toe is down.
      side+=s.side*(-.043*beat(t,s.lift-.26,s.lift-.047,s.land-.16,s.land+.128)
        +.020*beat(t,s.land-.045,s.land+.135,s.land+.18,s.land+.39));
      load+=beat(t,s.land-.016,s.land+.12,s.land+.16,s.land+.34);
    }
    const base=basePose(t);
    return {
      side,heading:baseYaw+.135*difference*chest,
      pose:{
        ...base,step:undefined,travel:0,
        body:-.047-.014*load+.013*breathe+.018*chest,
        upright:(base.upright??.53)-.024*load+.030*chest,
        neck:(base.neck??.08)+.063*head+.028*groundLook-.018*chest,
        pitch:(base.pitch??.14)+.088*groundLook+.036*away-.070*head-.017*load,
        yaw:.54*difference*head+.080*away,
        tilt:-.044*head+.027*groundLook,
        pupil:clamp(.89*eye*Math.sign(difference)-.29*groundLook+.19*away,-1,1),
        puff:(base.puff??0)+.023*breathe+.013*load,
        blink:Math.max(base.blink??0,.98*beat(t,194.80,194.877,194.914,195.02)),
      } satisfies Pose,
    };
  }

  function pin(t:number,root:T.Vector3,facing:number,pose:Pose,feet:Feet,weights:number[][],
    older?:{knees:T.Vector3[],weight:number}){
    const up=clamp(pose.upright??0),eps=.009*(older?.weight??1);
    const toes=feet.map(f=>f.point.clone().sub(root).applyAxisAngle(Y,-facing).divideScalar(size));
    const hips=toes.map((_p,i)=>v((i===0?-1:1)*.134,.527+.233*up,.076+(i===0?-.085:.085)-.14*up));
    let body=pose.body??0;
    // A limit on pelvis *height*, never on pad position or bone length: in
    // a long step, flex a little more instead of stretching the two bones.
    for(const [i,toe] of toes.entries()){
      const hip=hips[i],cap=weights[i][0]+weights[i][1]-eps;
      const ceiling=toe.y+Math.sqrt(Math.max(.005,cap**2-(toe.x-hip.x)**2-(toe.z-hip.z)**2))-hip.y;
      body=Math.min(body,ceiling);
    }
    rig.anchor.copy(root);rig.root.rotation.y=facing;rig.pose({...pose,body},t);
    for(const [i,l] of legs.entries()){
      const side=i===0?-1:1,mark=feet[i],hip=hips[i],foot=toes[i];
      hip.y+=body;
      const [thigh,shin]=weights[i],axis=foot.clone().sub(hip),d=axis.length();
      axis.normalize();
      const along=clamp((d*d+thigh*thigh-shin*shin)/(2*d),-thigh,thigh);
      const plane=v(side*.085,.02,-1);
      plane.addScaledVector(axis,-plane.dot(axis)).normalize();
      if(older){
        const old=older.knees[i].clone().sub(root).applyAxisAngle(Y,-facing).divideScalar(size).sub(hip);
        old.addScaledVector(axis,-old.dot(axis));
        if(old.lengthSq()>1e-8)plane.copy(old.normalize().lerp(plane,older.weight).normalize());
      }
      const knee=hip.clone().addScaledVector(axis,along)
        .addScaledVector(plane,Math.sqrt(Math.max(0,thigh*thigh-along*along)));
      l.upper.position.copy(knee);
      l.upper.quaternion.setFromUnitVectors(Y,hip.clone().sub(knee).normalize());l.upper.scale.y=thigh;
      l.shin.position.copy(foot);
      l.shin.quaternion.setFromUnitVectors(Y,knee.clone().sub(foot).normalize());l.shin.scale.y=shin;
      l.ankle.position.copy(knee);l.foot.position.copy(foot);
      l.foot.rotation.set(mark.pitch,mark.yaw-facing,0,'YXZ');
      l.foot.children.forEach((part,k)=>{part.rotation.x=mark.curl*curlAngle(k>>1);});
    }
    ground.updateWorldMatrix(true,false);
  }
  function blend(old:Pose,newer:Pose,gain:number):Pose{
    const result={...old};
    for(const k of Object.keys(newer) as (keyof Pose)[]){
      const target=newer[k];
      if(target!==undefined)result[k]=mix(old[k]??0,target,gain);
    }
    return result;
  }

  /** Return false outside the encounter; caller can use any other scene. */
  function apply(t:number){
    if(t<=JUVENILE_SHORE.inAt||t>=JUVENILE_SHORE.outAt){neutralDigits();return false;}
    const core=t>=from&&t<=to;
    let root:T.Vector3,facing:number,feet:Feet,pose:Pose;
    let older:undefined|{knees:T.Vector3[],weight:number};
    const lengths=[[THIGH,SHIN],[THIGH,SHIN]];
    if(core){
      const q=bodyAt(bodyTrack,t,inSpeed,outSpeed);
      root=v(q[0],q[1],q[2]);facing=q[3];feet=pathFeet(t);
      const performance=expression(t,root,facing),xz=offset([root.x,root.z],facing,performance.side*size,0);
      root.set(xz[0],root.y,xz[1]);facing=performance.heading;pose=performance.pose;
    }else{
      neutralDigits();
      const original=legacy(t);rig.root.updateMatrixWorld(true);
      const weight=ease(t,JUVENILE_SHORE.inAt,from)*(1-ease(t,to,JUVENILE_SHORE.outAt));
      older={weight,knees:legs.map(l=>l.ankle.getWorldPosition(v()))};
      root=rig.root.position.clone();facing=rig.root.rotation.y;
      const performance=expression(t,root,facing);
      const xz=offset([root.x,root.z],facing,weight*performance.side*size,0);
      root.set(xz[0],root.y,xz[1]);facing=mix(facing,performance.heading,weight);
      pose=blend(original,performance.pose,weight);
      feet=[empty(),empty()];
      for(const [i,l] of legs.entries()){
        lengths[i]=[mix(l.upper.scale.y,THIGH,weight),mix(l.shin.scale.y,SHIN,weight)];
        const measured=liveFoot(i),corrected=fitSole(measured,i===0?-1:1);
        feet[i]={...measured,point:measured.point.clone().lerp(corrected.point,weight),
          pitch:mix(measured.pitch,corrected.pitch,weight)};
      }
    }
    pin(t,root,facing,pose,feet,lengths,older);
    return true;
  }
  return {apply,reset:neutralDigits,passes};
}
