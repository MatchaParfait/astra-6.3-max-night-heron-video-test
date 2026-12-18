// Local to the two adult actions. Never patch geometry or pose methods on
// the reviewed cast; put explicit world-space contacts through its leg rig.
import * as T from 'three';
import type {makeHeron} from '../bird';
import {clamp,type Pose} from '../pose';

export type AdultRig=ReturnType<typeof makeHeron>;
export type XZ=readonly [x:number,z:number];
export type Footing=(x:number,z:number)=>number;
export type Side=-1|1;
export type FootMark={point:T.Vector3,yaw:number,pitch:number,curl:number,planted:boolean};
export type AdultMotion={
  root:T.Vector3,heading:number,pose:Pose,
  feet:readonly [left:FootMark,right:FootMark],
};
const Y=new T.Vector3(0,1,0),mix=T.MathUtils.lerp;
export const sides=[-1,1] as const;
const curlAxis=(index:number)=>index===3?-.22:.40+.068*index;
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
export function offset(p:XZ,heading:number,across:number,forward:number):XZ{
  return [p[0]+Math.cos(heading)*across+Math.sin(heading)*forward,
    p[1]-Math.sin(heading)*across+Math.cos(heading)*forward];
}
export const angleMix=(a:number,b:number,f:number)=>a+f*Math.atan2(Math.sin(b-a),Math.cos(b-a));
export const toward=(a:XZ,b:XZ)=>Math.atan2(b[0]-a[0],b[1]-a[1]);
export const blendXZ=(a:XZ,b:XZ,f:number):XZ=>[mix(a[0],b[0],f),mix(a[1],b[1],f)];
export function standingAt(at:XZ,floor:Footing){
  const y=floor(...at);
  if(!Number.isFinite(y))throw new RangeError(`Adult action: no footing at (${at[0].toFixed(3)},${at[1].toFixed(3)})`);
  return v(at[0],y,at[1]);
}

// Match the approved rig's sole padding. Approximate the supported toe
// plane using the very same world surface that draws the mud/stone, not y=0.
export function footMark(at:XZ,bodyHeading:number,side:Side,size:number,floor:Footing,
  stride=.018+.092*side,width=.135):FootMark {
  const center=offset(at,bodyHeading,side*width*size,stride*size), yaw=bodyHeading+.105*side;
  const end=(-.164)*size,start=.230*size;
  const probe=(x:number,z:number)=>floor(...offset(center,yaw,x*size,z));
  const point=standingAt(center,floor);
  const front=probe(0,start),back=probe(0,end);
  const pitch=Number.isFinite(front)&&Number.isFinite(back)?clamp(Math.atan2(back-front,start-end),-.29,.29):0;
  for(const [dx,dz] of [[0,start],[.144,.19*size],[-.144,.19*size],[.036*side,end]]){
    const h=probe(dx,dz);
    if(Number.isFinite(h))point.y=Math.max(point.y,h+Math.sin(pitch)*dz);
  }
  point.y+=.024*size;
  return {point,yaw,pitch,curl:0,planted:true};
}

export function airborne(a:FootMark,b:FootMark,f:number,lift:number,curl:number,
  pitch:number,floor:Footing,size:number):FootMark{
  const point=a.point.clone().lerp(b.point,f);
  point.y+=lift;
  const surface=floor(point.x,point.z);
  if(Number.isFinite(surface)) point.y=Math.max(point.y,surface+.024*size);
  return {point,yaw:angleMix(a.yaw,b.yaw,f),pitch:mix(a.pitch,b.pitch,f)+pitch,curl,planted:false};
}

export function adultLegSolver(rig:AdultRig){
  const ground=rig.head.parent!,parts=ground.children;
  const legs=parts.flatMap((o,i)=>{
    if(!(o instanceof T.Group)||o.children.length!==8||Math.abs(o.scale.x)!==1||
       o.children.some(m=>!(m instanceof T.Mesh)))return [];
    const [upper,shin,ankle]=parts.slice(i-3,i);
    return upper instanceof T.Mesh&&shin instanceof T.Mesh&&ankle instanceof T.Mesh?
      [{upper,shin,ankle,foot:o}]:[];
  }).sort((a,b)=>a.foot.scale.x-b.foot.scale.x);
  if(legs.length!==2)throw new Error('Adult action needs the unmodified two-leg heron rig');
  // A few cuticle cross-sections from the approved geometry are enough
  // to fit the toe envelope into the surveyed mud. At a landing, only
  // correcting the foot group origin can bury the lowered, curled claw
  // even while the computed foot pad is still above the ground.
  const sole=legs.map(({foot})=>foot.children.flatMap((o,k)=>{
    const coord=(o as T.Mesh).geometry.getAttribute('position'),talon=k%2===1;
    const ribs=talon?14:39,sections=talon?9:11,points:number[][]=[];
    for(let row=0;row<=ribs;row+=talon?2:6){
      for(let col=0;col<sections;col+=2){
        const i=row*sections+col;
        points.push([coord.getX(i),coord.getY(i),coord.getZ(i),curlAxis(k>>1)]);
      }
    }
    return points;
  }));
  function clear(mark:FootMark,side:Side,floor:Footing){
    const sy=Math.sin(mark.yaw),cy=Math.cos(mark.yaw),size=rig.root.scale.y;
    const {point}=mark;
    for(const [u,v,w,curl] of sole[side<0?0:1]){
      const p=mark.pitch+curl*mark.curl,cp=Math.cos(p),sp=Math.sin(p);
      const x=u*side*size,z=(w*cp+v*sp)*size;
      const y=floor(point.x+x*cy+z*sy,point.z+z*cy-x*sy);
      if(Number.isFinite(y))point.y=Math.max(point.y,y-(v*cp-w*sp)*size+.0023*size);
    }
    return mark;
  }
  function fit(part:T.Mesh,start:T.Vector3,end:T.Vector3){
    const direction=end.clone().sub(start);
    part.position.copy(start);
    part.scale.y=direction.length();
    part.quaternion.setFromUnitVectors(Y,direction.normalize());
  }
  function pin(feet:AdultMotion['feet'],heading:number){
    ground.updateWorldMatrix(true,false);
    const inverse=ground.matrixWorld.clone().invert();
    for(let i=0;i<2;i++){
      const {upper,shin,ankle,foot}=legs[i],mark=feet[i];
      const hip=Y.clone().multiplyScalar(upper.scale.y).applyQuaternion(upper.quaternion).add(upper.position);
      const to=mark.point.clone().applyMatrix4(inverse);
      const axis=to.clone().sub(hip),d=Math.max(.025,axis.length());
      axis.normalize();
      // Two-link bend chosen to keep the loaded shin straighter. If a high
      // patch of stone is near the reach limit, preserve the contact rather
      // than sliding the entire foot to manufacture a fit.
      const reach=Math.max(1,(d+.005)/.492);
      const thigh=.268*reach,shank=.224*reach;
      const along=Math.min(thigh,(d*d+thigh*thigh-shank*shank)/(2*d));
      const bend=v(sides[i]*.09,0,-1);
      bend.addScaledVector(axis,-bend.dot(axis)).normalize();
      const joint=hip.clone().addScaledVector(axis,along)
        .addScaledVector(bend,Math.sqrt(Math.max(0,thigh*thigh-along*along)));
      // An uncurling toe lets its shin take weight nearer the vertical,
      // like the standing rig. The flexed swing leg keeps its deeper fold.
      const support=to.clone().add(v(sides[i]*.009,.205,-.047));
      joint.lerp(support,.56*(1-clamp(Math.abs(mark.curl)*1.8)));
      fit(upper,joint,hip);fit(shin,to,joint);
      ankle.position.copy(joint);foot.position.copy(to);
      foot.rotation.set(mark.pitch,mark.yaw-heading,0,'YXZ');
      foot.children.forEach((digit,k)=>{
        digit.rotation.x=mark.curl*curlAxis(k>>1);
      });
    }
  }
  return {pin,clear,feet:legs.map(l=>l.foot),legs};
}
