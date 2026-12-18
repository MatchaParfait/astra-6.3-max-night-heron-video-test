/** Optional, stateless light flexion for the approved a1ef903 asset. No scaling or
 * mesh substitution. Binding does not edit the undeformed model or its source. */
import * as T from 'three';
import type {makeGreatEgret} from '../great-egret';
import {stitch,section} from '../loft';
type Egret=ReturnType<typeof makeGreatEgret>;
const {min,max,hypot,sin,cos,PI}=Math;
const {clamp,lerp}=T.MathUtils;
const divisions=8,base=13*divisions,last=25*divisions,steps=last-base,ring=137;
// A longer lower bow than the tight turn under the jaw. Each entry is a
// delta from the already curved mantle profile, not a target bone angle.
const turns=[0,-22,-25,-5,38,97,113,106,80,48,20,3,0].map(a=>[-a*PI/180]);
// The flight bend is allowed farther than the old optional standing
// study, but never the extreme unreviewed tight loop.
const lightLimit=.87;
const angles=Array.from({length:steps+1},(_,j)=>section(turns,j/steps)[0]);
const buffer=(m:T.BufferGeometry,key:string)=>m.getAttribute(key).array as Float32Array;
const vec=(n:number)=>new Float64Array(n);

/** 96 consecutive centre-line segments are integrated at constant length.
 * The joints' values are samples of a smooth rotation field, NOT a claim of
 * 96 vertebrae. Both end rotations are zero. The bill stays level. */
export function bindFlightNeck(egret:Egret){
 const {root}=egret;
 const mantle=(root.getObjectByName('White mantle · tail to crown') as T.Mesh).geometry as T.BufferGeometry;
 const fluff=(root.getObjectByName('Throat, nape & breast · silk tips') as T.Mesh).geometry as T.BufferGeometry;
 const head=root.getObjectByName('Closed bill · non-breeding plumage')!;
 const original=buffer(mantle,'position').slice(),normal=buffer(mantle,'normal').slice();
 const hairs=buffer(fluff,'position').slice(),tips=buffer(fluff,'normal').slice();
 const rows=original.length/(3*ring)-1;
 if(rows!==288||!head)throw Error('Use the a1ef903 egret geometry');
 const face=egret.face.clone(),eye=egret.eye.clone();
 const profile=angles.map((a,j)=>{
  const u=(j+base)*3*ring,d=u+3*68;
  const y=.5*(original[u+1]+original[d+1]),z=.5*(original[u+2]+original[d+2]);
  const ry=original[d+1]-y,rz=original[d+2]-z;
  const r=hypot(ry,rz),w=Math.abs(original[u+3*34]);
  const bow=j>=48?0:sin(j*PI/48)**2*PI/20;
  return {y,z,ry,rz,r,w,a,bow,turn:0,py:y,pz:z,co:1,si:0,ty:0,tz:0};
 });
 // Bind every free fibre vertex once; bracketing the oblique cross sections
 // (rather than just reading world Y) keeps barbs indexed through both folds.
 const binding=vec(hairs.length/3);
 for(let i=0;i<hairs.length;i+=3){
  const along=(k:number)=>{
   const p=profile[k];
   return ((hairs[i+2]-p.z)*p.ry-(hairs[i+1]-p.y)*p.rz)/p.r;
  };
  if(along(0)<=0)continue;
  if(along(steps)>=0){binding[i/3]=steps;continue;}
  let left=0,right=steps;
  while(right-left>1){
   const mid=(left+right)>>1;if(along(mid)>0)left=mid;else right=mid;
  }
  binding[i/3]=left+along(left)/(along(left)-along(right));
 }
 function solve(amplitude:number){
  const fold=clamp(amplitude,0,1)*lightLimit;
  let length=0,volume=0,jacobian=1;
  for(let i=1;i<=steps;i++){
   const p=profile[i],q=profile[i-1];
   // The base moves a little forward before coming to rest. No independent
   // translation of the head; all travel comes from pivoting these sections.
   p.turn=p.a*fold+p.bow*4*fold*(1-fold);
   const a=.5*(p.turn+q.turn),c=cos(a),s=sin(a);
   const dy=p.y-q.y,dz=p.z-q.z;
   const ey=c*dy-s*dz,ez=s*dy+c*dz;
   p.py=q.py+ey;p.pz=q.pz+ez;
   p.co=cos(p.turn);p.si=sin(p.turn);
   p.ty=p.py-p.co*p.y+p.si*p.z;p.tz=p.pz-p.si*p.y-p.co*p.z;
   const ry=p.co*p.ry-p.si*p.rz,rz=p.si*p.ry+p.co*p.rz;
   const uy=q.co*q.ry-q.si*q.rz,uz=q.si*q.ry+q.co*q.rz;
   const chord=hypot(ey,ez);
   length+=chord;
   volume+=PI*.25*(p.w+q.w)*((ry+uy)*ez-(rz+uz)*ey);
   for(const side of [-1,1]){
    const sy=ey+side*(ry-uy),sz=ez+side*(rz-uz);
    jacobian=min(jacobian,(ry*sz-rz*sy)/(p.r*chord));
   }
  }
  const end=profile[steps];
  return {length,volume,jacobian,dy:end.ty,dz:end.tz};
 }
 const rest=solve(0);
 // In audit mode also measure the gap to the visible underside of the bill
 // and throat, which move rigidly with the head. Profile distances disregard
 // transverse separation, a deliberately conservative check for overlap.
 const jaw=buffer((head.getObjectByName('Mandible · darker lower edge') as T.Mesh).geometry,'position');
 const underside=Array.from({length:161},(_,i)=>{
  const v=3*(i*97+24);return {y:jaw[v+1],z:jaw[v+2]};
 });
 for(let r=last;r<=rows;r++){
  const v=3*r*ring;
  underside.push({y:original[v+1],z:original[v+2]});
 }
 function metrics(fold:number){
  const d=solve(fold);
  let clearance=Infinity,jawGap=Infinity;
  for(let i=0;i<steps;i++){
   const p=profile[i];
   if(i<=steps*.75){
    for(const h of underside){
     jawGap=min(jawGap,hypot(h.y+d.dy-p.py,h.z+d.dz-p.pz)-max(p.w,p.r));
    }
   }
   let arc=0;
   for(let j=i+1;j<=steps;j++){
    const q=profile[j],r=profile[j-1];arc+=hypot(q.py-r.py,q.pz-r.pz);
    if(arc<41)continue;
    clearance=min(clearance,hypot(q.py-p.py,q.pz-p.pz)-max(q.w,q.r)-max(p.w,p.r));
   }
  }
  return {fold,length:d.length,volumeRatio:d.volume/rest.volume,inner:d.jacobian,clearance,jawGap,dy:d.dy,dz:d.dz};
 }
 function pose(fold:number){
  const t=clamp(fold,0,1),end=solve(t);
  const pos=buffer(mantle,'position'),plume=buffer(fluff,'position'),norm=buffer(fluff,'normal');
  // Standing gaze also modifies X and lateral fibre normals. Copy all
  // components, including unbound fibres, before the sagittal solve so
  // the same mid-flight time is exact after an instantaneous A/B switch.
  pos.set(original);plume.set(hairs);norm.set(tips);
  if(t===0){
   buffer(mantle,'normal').set(normal);
  }else{
   for(let r=base+1;r<=rows;r++){
    const p=profile[min(steps,r-base)];
    for(let i=r*ring*3,n=i+ring*3;i<n;i+=3){
     pos[i+1]=p.co*original[i+1]-p.si*original[i+2]+p.ty;
     pos[i+2]=p.si*original[i+1]+p.co*original[i+2]+p.tz;
    }
   }
   mantle.computeVertexNormals();stitch(mantle,rows,ring-1);
   for(let i=0;i<hairs.length;i+=3){
    const j=binding[i/3];if(j===0)continue;
    const k=min(steps-1,Math.floor(j)),a=j-k,p=profile[k],q=profile[k+1];
    const co=lerp(p.co,q.co,a),si=lerp(p.si,q.si,a);
    plume[i+1]=co*hairs[i+1]-si*hairs[i+2]+lerp(p.ty,q.ty,a);
    plume[i+2]=si*hairs[i+1]+co*hairs[i+2]+lerp(p.tz,q.tz,a);
    norm[i+1]=co*tips[i+1]-si*tips[i+2];norm[i+2]=si*tips[i+1]+co*tips[i+2];
   }
  }
  for(const geo of [mantle,fluff]){
   geo.getAttribute('position').needsUpdate=geo.getAttribute('normal').needsUpdate=true;
   geo.boundingSphere=null;geo.boundingBox=null;
  }
  head.position.set(0,end.dy,end.dz);head.quaternion.identity();
  egret.face.copy(face).addScaledVector(head.position,root.scale.x);
  egret.eye.copy(eye).addScaledVector(head.position,root.scale.x);
 }
 return {pose,metrics};
}
