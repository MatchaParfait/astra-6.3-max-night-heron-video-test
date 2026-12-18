import * as T from 'three';
import {V} from '../loft';
import type {makeGreatEgret} from '../great-egret';
import {bindFlightNeck} from './egret-flight-neck';
import {bindFlightLegs} from './egret-flight-legs';
import {bindFlightWings} from './egret-flight-wings';
import {egretMotion,EGRET_STIR,EGRET_TOUCH} from './egret-liftoff-motion';

export function bindEgretLiftoff(egret:ReturnType<typeof makeGreatEgret>){
 const {root}=egret,origin=root.position.clone(),heading=root.rotation.y,scalar=root.scale.x;
 const wings=bindFlightWings(root),neck=bindFlightNeck(egret);
 const center=V(0,241,-6).multiplyScalar(scalar);
 const y=V(0,1,0),yaw=new T.Quaternion(),tilt=new T.Quaternion(),e=new T.Euler();
 const standPivot=center.clone().applyAxisAngle(y,heading),lead=V(0,0,0),p=V(0,0,0);
 let last=NaN,enabled=false,refined=true,underTail=false,settled=false;
 const state=()=>egretMotion(last);
 function placement(m:ReturnType<typeof egretMotion>,pos:T.Vector3,rot:T.Quaternion){
  const a=heading-m.turn;
  yaw.setFromAxisAngle(y,a);tilt.setFromEuler(e.set(m.pitch,0,m.bank,'YXZ'));
  rot.copy(yaw).multiply(tilt);
  lead.set(Math.sin(heading-m.turn*.50),0,Math.cos(heading-m.turn*.50));
  pos.copy(origin).addScaledVector(lead,m.d).add(standPivot).sub(p.copy(center).applyQuaternion(rot));
  pos.y+=m.rise;
 }
 const legs=bindFlightLegs(root,t=>{
  const q=new T.Quaternion(),v=V(0,0,0);
  placement(egretMotion(t),v,q);return new T.Matrix4().compose(v,q,root.scale);
 });
 // Derive a fixed, seek-safe surface event once from the actual model.
 // Bisection probes the stance solver, without rebuilding any meshes.
 const touches=EGRET_TOUCH.map((edge,i)=>{
  const test=(t:number)=>{
   const m=egretMotion(t);placement(m,root.position,root.quaternion);
   root.updateMatrixWorld(true);legs.pose(m,t,false);
   return legs.audits(t)[i].tip;
  };
  let a:number=edge,b:number=edge+.40;
  if(test(a)[1]>=0||test(b)[1]<=0)throw Error('Missing egret toe crossing');
  for(let n=0;n<18;n++){const mid=(a+b)*.5;if(test(mid)[1]>0)b=mid;else a=mid;}
  const [x,,z]=test(b);
  return {t:b,x,z};
 });
 root.position.copy(origin);root.quaternion.setFromAxisAngle(y,heading);root.updateMatrixWorld(true);
 function pose(t:number,active:boolean,corrected=true,ventral=false,settle=false){
  active=active&&t>EGRET_STIR;
  if(!active){
   if(enabled){
    root.position.copy(origin);root.quaternion.setFromAxisAngle(y,heading);
    wings.reset();legs.reset();neck.pose(0);root.updateMatrixWorld(true);
   }
   last=t;const reset=enabled;enabled=false;return {active,reset};
  }
  if(last===t&&enabled&&refined===corrected&&underTail===ventral&&settled===settle)return {active,reset:false};
  last=t;enabled=true;refined=corrected;underTail=ventral;settled=settle;
  const m=state();placement(m,root.position,root.quaternion);
  root.updateMatrixWorld(true);
  neck.pose(m.fold);legs.pose(m,t,true,corrected,ventral,settle);wings.pose(m);
  root.updateMatrixWorld(true);
  return {active,reset:false};
 }
 const audits=()=>{
  if(!enabled)return {active:false,last,scale:root.scale.x,root:root.position.toArray()};
  const m=state(),sample=V(0,0,0);
  let minWing=Infinity,maxWing=-Infinity,spanX=[Infinity,-Infinity];
  for(const {wing} of wings.sides)if(wing.visible)wing.traverseVisible(o=>{
   if(!(o instanceof T.Mesh))return;
   const a=o.geometry.getAttribute('position');
   for(let k=0;k<a.count;k++){
    sample.fromBufferAttribute(a,k).applyMatrix4(o.matrixWorld);
    minWing=Math.min(minWing,sample.y);maxWing=Math.max(maxWing,sample.y);
    spanX[0]=Math.min(spanX[0],sample.x);spanX[1]=Math.max(spanX[1],sample.x);
   }
  });
  return {active:true,last,refined,underTail,settled,scale:root.scale.x,root:root.position.toArray(),motion:{d:m.d,rise:m.rise,fold:m.fold,deploy:m.deploy,contact:m.contact},
   wing:{min:isFinite(minWing)?minWing:null,max:isFinite(maxWing)?maxWing:null,spanX},neck:neck.metrics(m.fold),legs:legs.audits(last)};
 };
 return {pose,audits,touches};
}
