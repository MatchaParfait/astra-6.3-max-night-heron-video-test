import * as T from 'three';
import {V} from '../loft';
import {ease} from '../pose';
import {EGRET_TOUCH,egretMotion} from './egret-liftoff-motion';
type Motion=ReturnType<typeof egretMotion>;
const stores=(o:T.Mesh)=>{
 const p=o.geometry.getAttribute('position') as T.BufferAttribute;
 const n=o.geometry.getAttribute('normal') as T.BufferAttribute;
 p.setUsage(T.DynamicDrawUsage);n.setUsage(T.DynamicDrawUsage);o.frustumCulled=false;
 return {p,n,rest:p.clone(),normal:n.clone()};
};
type Geo=ReturnType<typeof stores>;
const shank=175*33,digit=97*21,tipDigits=19*17,claws=tipDigits*4,chain=2*shank+digit*4;
const fingerYaw=[-.72,-.01,.76,2.95] as const;
const Y=V(0,1,0);
const Q=()=>new T.Quaternion();

/** Solve the existing two shanks on their original joint lengths, then
 * reorient each original patch rigidly. Feet never inherit a body swing. */
export function bindFlightLegs(root:T.Group,atRelease:(time:number)=>T.Matrix4){
 const find=(n:string)=>root.getObjectByName(n) as T.Mesh;
 const leg=stores(find('Tarsus and four articulated toes on each foot')),claw=stores(find('Eight curved claw tips'));
 if(leg.p.count!==2*chain||claw.p.count!==2*claws)throw Error('Unexpected egret leg topology');
 const trousers=root.children.filter(o=>o.name==='Feathered tibia').map(o=>stores(o as T.Mesh));
 const hocks=root.children.filter(o=>o.name==='Hock'),bases=root.children.filter(o=>o.name==='Toe base');
 const p=V(0,0,0),n=V(0,0,0);
 function transform(g:Geo,start:number,end:number,p0:T.Vector3,p1:T.Vector3,q:T.Quaternion){
  for(let i=start;i<end;i++){
   p.fromBufferAttribute(g.rest,i).sub(p0).applyQuaternion(q).add(p1);
   n.fromBufferAttribute(g.normal,i).applyQuaternion(q);
   g.p.setXYZ(i,p.x,p.y,p.z);g.n.setXYZ(i,n.x,n.y,n.z);
  }
  g.p.needsUpdate=g.n.needsUpdate=true;
 }
 const rigs=[-1,1].map((side,i)=>{
  const close=side<0,hip=V(side*11,272,454-(close?445:435)),hock=hocks[i].position.clone(),ankle=bases[i].position.clone();
  const u0=hock.clone().sub(hip),v0=ankle.clone().sub(hock),L=u0.length(),S=v0.length();
  const d0=ankle.clone().sub(hip).normalize();
  const bend0=u0.clone().addScaledVector(d0,-u0.dot(d0)).normalize();
  u0.normalize();v0.normalize();
  const pin=root.localToWorld(ankle.clone());
  const mountPin=pin.clone().applyMatrix4(atRelease(EGRET_TOUCH[i]).invert());
  const target=V(0,0,0),heel=V(0,0,0),dir=V(0,0,0),orth=V(0,0,0),sag=V(0,0,0);
  const a=V(0,0,0),b=V(0,0,0),approach=Q(),qu=Q(),qv=Q(),qt=Q(),qtoe=Q(),fan=Q(),restRot=new T.Euler();
  const at=i*chain;let forced=0;
  function solve(m:Motion,t:number,draw:boolean,corrected:boolean){
   const f=m.free[i],trail=m.trail[i],release=EGRET_TOUCH[i],after=t-release;
   // Until the kick the pad is absolutely world-locked. At release, move
   // it first upward, then trail it long behind, measured from its own hip.
   const pull=ease(after,0,.50);
   const localTarget=V(hip.x+side*(5+11*trail),hip.y-225+191*trail,hip.z-110-141*trail);
   // Past the last real toe-water release, the feet follow the underside
   // of the tail, not the surface of the wing. Local -Y matters: the
   // positive body pitch already raises all geometry aft of the pelvis.
   const down=corrected?ease(t,279.108,279.57):0,fold=corrected?ease(t,279.25,279.59):0;
   b.set(side*7.2,-111+side*5,-245+side*2.2).normalize().multiplyScalar(L+S-1.48).add(hip);
   localTarget.lerp(b,down);
   a.copy(mountPin).lerp(localTarget,pull);root.localToWorld(a);
   target.copy(pin).lerp(a,ease(after,0,.074));
   target.y+=.105*ease(after,0,.15)*(1-ease(after,.27,.58));
   root.worldToLocal(target);
   dir.copy(target).sub(hip);
   const want=dir.length();
   // Switch the turning plane only as the shanks approach extension.
   // This removes the high, outward hock without a mid-air knee flip.
   const easeThrough=corrected?ease(t,279.14,279.35)*(1-ease(t,279.43,279.61)):0;
   const reach=T.MathUtils.lerp(want,L+S-.88,easeThrough);
   const d=T.MathUtils.clamp(reach,Math.abs(L-S)+.0003,L+S-.0003);
   forced=Math.max(0,reach-d);
   dir.normalize();target.copy(hip).addScaledVector(dir,d);
   approach.setFromUnitVectors(d0,dir);
   orth.copy(bend0).applyQuaternion(approach);
   if(corrected&&t>279.095){
    sag.set(0,-dir.z,dir.y).normalize();
    sag.applyAxisAngle(dir,side*Math.PI*fold);
    orth.lerp(sag,ease(t,279.095,279.21)).normalize();
   }
   const k=(L*L-S*S+d*d)/(2*d),g=Math.sqrt(Math.max(0,L*L-k*k));
   heel.copy(hip).addScaledVector(dir,k).addScaledVector(orth,g);
   qu.setFromUnitVectors(u0,a.copy(heel).sub(hip).normalize());
   qv.setFromUnitVectors(v0,b.copy(target).sub(heel).normalize());
   // The spread standing toes must stay untouched until the kick. In air
   // each curved toe/claw turns about its own foot base; no shortening.
   const toeTilt=.53*f+2.32*trail-(1-f)*m.pitch;
   qt.setFromEuler(restRot.set(toeTilt,side*.08*trail,side*.04*f,'YXZ'));
   if(!draw)return;
   transform(trousers[i],0,trousers[i].p.count,hip,hip,qu);
   transform(leg,at,at+shank,hip,hip,qu);
   transform(leg,at+shank,at+2*shank,hock,heel,qv);
   const narrow=corrected?ease(after,.14,.48):0;
   for(let k=0;k<4;k++){
    const gather=k===3?0:-side*fingerYaw[k]*.83*narrow;
    qtoe.copy(qt).multiply(fan.setFromAxisAngle(Y,gather));
    const off=at+2*shank+k*digit,c=i*claws+k*tipDigits;
    transform(leg,off,off+digit,ankle,target,qtoe);
    transform(claw,c,c+tipDigits,ankle,target,qtoe);
   }
   hocks[i].position.copy(heel);hocks[i].quaternion.copy(qv);
   bases[i].position.copy(target);bases[i].quaternion.copy(qt);
  }
  function read(t:number){
   const toeYaw=(close?-.089:.096)-side*.01;
   const tip=V(Math.sin(toeYaw)*60.87,-5.95,Math.cos(toeYaw)*60.87).applyQuaternion(qt).add(target);
   return {pin:pin.toArray(),ankle:root.localToWorld(target.clone()).toArray(),
     tip:root.localToWorld(tip).toArray(),hip:root.localToWorld(hip.clone()).toArray(),
     hock:root.localToWorld(heel.clone()).toArray(),range:[L,S],forced,grounded:t<EGRET_TOUCH[i]};
  }
  function reset(){
   hocks[i].position.copy(hock);hocks[i].quaternion.identity();
   bases[i].position.copy(ankle);bases[i].quaternion.identity();
  }
  return {solve,reset,read};
 });
 function reset(){
  for(const g of [leg,claw,...trousers]){
   g.p.array.set(g.rest.array);g.n.array.set(g.normal.array);g.p.needsUpdate=g.n.needsUpdate=true;
  }
  for(const r of rigs)r.reset();
 }
 return {pose:(m:Motion,t:number,draw=true,corrected=true)=>rigs.forEach(r=>r.solve(m,t,draw,corrected)),
   audits:(t:number)=>rigs.map(r=>r.read(t)),reset};
}
