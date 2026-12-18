import * as T from 'three';
import {beat,clamp,ease,type Pose} from '../pose';
import {adultLegSolver,footMark,angleMix,offset,
 type AdultRig,type Footing,type FootMark,type Side} from '../feature/adult-foot-contact';

// The view is already close at 233.88 and follows the young bird almost to
// 251.5. Blend in before the move comes clear and back out behind the camera.
export const JUVENILE_FORWARD={enter:231.95,full:233.30,relax:251.38,exit:254.20,
 previewFrom:233.44,previewTo:244.64} as const;
type RouteMark={p:T.Vector3,yaw:number};
export type LateJuvenileRoute={
 stride:number;
 at:(t:number)=>{p:T.Vector3,s:number};
 pointAt:(s:number)=>T.Vector3;
 facing:(s:number)=>number;
 contact:(index:number,k:number)=>RouteMark;
};
type Legacy=(t:number,pose:Pose)=>Pose;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const Y=v(0,1,0),mix=T.MathUtils.lerp;
const THIGH=.339,SHIN=.329; // same links as the accepted early juvenile D
const angle=(digit:number)=>digit===3?-.22:.40+.068*digit;

export function createJuvenileForward(rig:AdultRig,floor:Footing,path:LateJuvenileRoute,legacy:Legacy){
 const solver=adultLegSolver(rig),legs=solver.legs,scale=rig.root.scale.y;
 const {enter,full,relax,exit}=JUVENILE_FORWARD;
 const from=path.at(enter).s,through=path.at(252.18).s;
 const approved=new Map<string,FootMark>();
 function site(i:number,k:number):FootMark{
  const key=i+':'+k,old=approved.get(key);
  if(old)return old;
  const source=path.contact(i,k),side=i===0?-1:1;
  const land=(2*k+i-1)*path.stride;
  // Keep the contact which is already down when we enter, and use the
  // unrevised marks again after the last in-frame stride. Never interpolate
  // two heights over one planted phase just to hide a patch boundary.
  const patched=land>from&&land<=through;
  const mark=patched
   ?solver.clear(footMark([source.p.x,source.p.z],source.yaw-side*.105,side,scale,floor,0,0),side,floor)
   :{point:source.p.clone(),yaw:source.yaw,pitch:0,curl:0,planted:true};
  approved.set(key,mark);return mark;
 }
 function foot(i:number,s:number,strength:number,moving:number):FootMark{
  const phase=(s/path.stride+1-i)/2,k=Math.floor(phase),f=phase-k;
  const a=site(i,k),target=site(i,k+1);
  const landing=(2*k+i+1)*path.stride;
  // If the first seam lands in the middle of a swing, restore its exact
  // incoming tangent; any corrected landing height arrives during swing.
  const seam=landing>from&&from>(2*k+i-1+1.08)*path.stride;
  const arrival=seam?ease(s,from,landing):1;
  const raw=arrival<1?path.contact(i,k+1):undefined;
  const b=raw?{...target,point:raw.p.clone().lerp(target.point,arrival),pitch:target.pitch*arrival}:target;
  const begins=.54+.045*strength,u=clamp((f-begins)/(1-begins));
  if(u===0)return a;
  const travel=ease(u,0,1),arc=(ease(u,0,.38)-ease(u,.47,1))*.082*scale;
  const oldArc=.067*Math.sin(Math.PI*travel)*moving;
  const pt=a.point.clone().lerp(b.point,travel);
  const terrain=floor(pt.x,pt.z);
  if(Number.isFinite(terrain))pt.y=Math.max(pt.y,terrain+.015);
  pt.y+=mix(oldArc,arc,strength);
  const curl=.61*strength*beat(u,.015,.245,.50,.965);
  const oldPitch=.09*Math.sin(Math.PI*travel)*moving;
  const mark={point:pt,yaw:angleMix(a.yaw,b.yaw,travel),
   pitch:mix(a.pitch,b.pitch,travel)+oldPitch*(1-strength)-.082*curl,
   curl,planted:false};
  const checked=solver.clear({...mark,point:pt.clone()},i===0?-1:1,floor);
  pt.y=mix(pt.y,checked.point.y,strength);
  return mark;
 }
 function apply(t:number,base:Pose){
  if(t<=enter||t>=exit)return false;
  const w=beat(t,enter,full,relax,exit);
  const {p:position,s}=path.at(t),facing=path.facing(s);
  const ahead=path.at(t+.18).p,behind=path.at(t-.18).p;
  const advance=Math.hypot(ahead.x-behind.x,ahead.z-behind.z);
  const moving=ease(advance,0,.04);
  // Weight goes toward the stance foot, not laterally away from it. Keep
  // the original along-bank momentum; no per-step stop on a contact.
  const swingPhase=Math.PI*s/path.stride;
  const over=.027*Math.sin(swingPhase+.07);
  const press=.0045*Math.cos(2*swingPhase-.28);
  const drive=w*ease(advance,.025,.088);
  const xz=offset([position.x,position.z],facing,over*drive,.034*drive);
  const softenedY=.57*position.y+.215*(path.at(t-.14).p.y+path.at(t+.14).p.y);
  const root=v(xz[0],mix(position.y,softenedY,drive),xz[1]);
  // Less perched torso about the existing breast pivot, not a copy of
  // the completely horizontal adult hunting crouch. The head keeps its
  // horizon while the chest takes the inclination.
  const up=clamp((base.upright??.54)-(.286+.010*Math.sin(swingPhase-.6))*drive);
  const oldHip=.527+.233*(base.upright??.54)+(base.body??0)+.014*Math.cos(s*9)*moving;
  const hip=mix(oldHip,.552+press,drive);
  const pose:Pose={...base,upright:up,body:hip-.527-.233*up,travel:0,
   neck:(base.neck??.08)+.027*drive,pitch:(base.pitch??0)-.097*((base.upright??.54)-up),
   headLift:(base.headLift??0)+.035*drive};
  let originalKnees:T.Vector3[]|undefined;
  let lengths=[[THIGH,SHIN],[THIGH,SHIN]];
  if(w<1){
   // Exact old pose/lengths on the two transitions only. The rest uses
   // fixed dimensions, not the variable stretching in background transit.
   legacy(t,base);rig.root.updateMatrixWorld(true);
   originalKnees=legs.map(l=>l.ankle.getWorldPosition(v()));
   lengths=legs.map(l=>[mix(l.upper.scale.y,THIGH,w),mix(l.shin.scale.y,SHIN,w)]);
  }
  const marks=[foot(0,s,w,moving),foot(1,s,w,moving)];
  const pads=marks.map(f=>f.point.clone().sub(root).applyAxisAngle(Y,-facing).divideScalar(scale));
  const hips=legs.map((_l,i)=>v(i===0?-.134:.134,.527+.233*up,.076+(i===0?-.085:.085)-.14*up));
  let body=pose.body??0;
  for(let i=0;i<2;i++){
   const h=hips[i],p=pads[i],limit=lengths[i][0]+lengths[i][1]-.012*w;
   body=Math.min(body,p.y+Math.sqrt(Math.max(.0001,limit**2-(p.x-h.x)**2-(p.z-h.z)**2))-h.y);
  }
  rig.anchor.copy(root);rig.root.rotation.y=facing;rig.pose({...pose,body},t);
  for(let i=0;i<2;i++){
   const [thigh,shin]=lengths[i],side:Side=i===0?-1:1,l=legs[i],p=pads[i],h=hips[i];
   const mark=marks[i];
   h.y+=body;
   const dvec=p.clone().sub(h),d=Math.max(dvec.length(),1e-5),axis=dvec.multiplyScalar(1/d);
   const along=clamp((d*d+thigh*thigh-shin*shin)/(2*d),-thigh,thigh);
   const bend=v(side*.090,.025,-1).addScaledVector(axis,-v(side*.090,.025,-1).dot(axis)).normalize();
   if(originalKnees){
    const old=originalKnees[i].clone().sub(root).applyAxisAngle(Y,-facing).divideScalar(scale).sub(h);
    old.addScaledVector(axis,-old.dot(axis));
    if(old.lengthSq()>1e-8)bend.copy(old.normalize().lerp(bend,w).normalize());
   }
   const knee=h.clone().addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,thigh**2-along**2)));
   l.upper.position.copy(knee);l.upper.scale.y=thigh;
   l.upper.quaternion.setFromUnitVectors(Y,h.clone().sub(knee).normalize());
   l.shin.position.copy(p);l.shin.scale.y=shin;
   l.shin.quaternion.setFromUnitVectors(Y,knee.clone().sub(p).normalize());
   l.ankle.position.copy(knee);l.foot.position.copy(p);
   if(w===1)l.foot.rotation.set(mark.pitch,mark.yaw-facing,0,'YXZ');
   else{
    const order0=new T.Quaternion().setFromEuler(new T.Euler(mark.pitch,mark.yaw-facing,0,'XYZ'));
    const order1=new T.Quaternion().setFromEuler(new T.Euler(mark.pitch,mark.yaw-facing,0,'YXZ'));
    l.foot.quaternion.copy(order0.slerp(order1,w));
   }
   l.foot.children.forEach((finger,k)=>{finger.rotation.x=mark.curl*angle(k>>1);});
  }
  return true;
 }
 return {apply};
}
