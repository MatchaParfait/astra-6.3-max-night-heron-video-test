import * as T from 'three';
import {adultLegSolver,type AdultRig} from '../feature/adult-foot-contact';
import {ease} from '../pose';

// A geometry-only skin: it reads the already solved bones, never feeds
// positions back to the contact, toe or gait systems. The former thigh was
// an uncapped loft whose wide proximal ring could live outside the belly.
const SHANK=14,KNEE=7,THIGH=13,INSET=11,RINGS=SHANK+KNEE+THIGH+INSET;
const RIB=24;
const X=new T.Vector3(1,0,0),Z=new T.Vector3(0,0,1);
const mix=T.MathUtils.lerp;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const quad=(a:T.Vector3,b:T.Vector3,c:T.Vector3,t:number)=>
 a.clone().multiplyScalar((1-t)**2).addScaledVector(b,2*(1-t)*t).addScaledVector(c,t*t);
const cubic=(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3,t:number)=>
 a.clone().multiplyScalar((1-t)**3).addScaledVector(b,3*(1-t)**2*t)
  .addScaledVector(c,3*(1-t)*t*t).addScaledVector(d,t**3);

function tube(){
 const n=RINGS*RIB,indices:number[]=[],g=new T.BufferGeometry();
 const position=new T.BufferAttribute(new Float32Array((n+2)*3),3).setUsage(T.DynamicDrawUsage);
 const color=new T.BufferAttribute(new Float32Array((n+2)*3),3);
 for(let i=0;i<RINGS-1;i++)for(let j=0;j<RIB;j++){
  const a=i*RIB+j,b=i*RIB+(j+1)%RIB,c=a+RIB,d=b+RIB;
  indices.push(a,c,b,b,c,d);
 }
 for(let j=0;j<RIB;j++){
  const k=(j+1)%RIB,last=(RINGS-1)*RIB;
  indices.push(n,j,k,n+1,last+k,last+j);
 }
 g.setAttribute('position',position);g.setAttribute('color',color);g.setIndex(indices);
 return {g,position,color};
}
function pigment(geometry:T.BufferGeometry,u:number,j:number){
 const a=geometry.getAttribute('color'),row=Math.round(48*u),ring=j*16/RIB,k=Math.floor(ring);
 const t=a.count===49*17?row*17:0;
 return new T.Color(a.getX(t+k),a.getY(t+k),a.getZ(t+k))
   .lerp(new T.Color(a.getX(t+k+1),a.getY(t+k+1),a.getZ(t+k+1)),ring-k);
}
function colors(upper:T.BufferGeometry,shin:T.BufferGeometry,color:T.BufferAttribute){
 for(let i=0;i<RINGS;i++)for(let j=0;j<RIB;j++){
  let c:T.Color;
  if(i<SHANK)c=pigment(shin,.93*i/(SHANK-1),j);
  else if(i<SHANK+KNEE)c=pigment(shin,.96,j).lerp(pigment(upper,.055,j),ease(i-SHANK,0,KNEE-1));
  else if(i<SHANK+KNEE+THIGH)c=pigment(upper,mix(.08,.75,(i-SHANK-KNEE)/(THIGH-1)),j);
  else c=pigment(upper,mix(.76,1,(i-SHANK-KNEE-THIGH)/(INSET-1)),j);
  color.setXYZ(i*RIB+j,c.r,c.g,c.b);
 }
 for(const [i,src] of [[RINGS*RIB,0],[RINGS*RIB+1,(RINGS-1)*RIB]])
  color.setXYZ(i,color.getX(src),color.getY(src),color.getZ(src));
}

export function installJuvenileLegCoupling(rig:AdultRig){
 const grounded=rig.head.parent!,posture=grounded.children[0],torso=posture.children[0];
 if(!(posture instanceof T.Group&&torso instanceof T.Group))throw Error('Juvenile leg needs the original torso binding.');
 const legs=adultLegSolver(rig).legs;
 const skins=legs.map(({upper,shin,ankle},i)=>{
  const loot=tube(),skin=new T.Mesh(loot.g,upper.material);
  skin.name=`Juvenile ${i===0?'left':'right'} continuous ventral leg skin`;
  skin.castShadow=upper.castShadow||shin.castShadow||ankle.castShadow;
  skin.receiveShadow=upper.receiveShadow;skin.visible=false;skin.frustumCulled=false;
  colors(upper.geometry,shin.geometry,loot.color);grounded.add(skin);
  return {...loot,skin};
 });

 function form(i:number,setback:number){
  const {upper,shin,ankle,foot}=legs[i],{g,position}=skins[i];
  upper.updateMatrix();
  const pad=foot.position.clone(),hock=ankle.position.clone();
  const hip=v(0,1,0).applyMatrix4(upper.matrix);
  const lower=hock.clone().sub(pad).normalize(),rising=hip.clone().sub(hock).normalize();
  const side=i===0?-1:1;
  // Bind the inner end to the mantle's moving torso, not to the extension
  // of the swing bone. A roofed end section is buried inside the plumage.
  const anchor=grounded.worldToLocal(torso.localToWorld(v(side*.114,.682,.050+side*.043-setback)));
  const bottom=pad.clone().addScaledVector(lower,.005);
  const jointIn=hock.clone().addScaledVector(lower,-.035);
  const jointOut=hock.clone().addScaledVector(rising,.040);
  const shoulder=hock.clone().lerp(hip,.72);
  const shoulderControl=shoulder.clone().addScaledVector(rising,.070);
  const roofControl=anchor.clone().sub(v(0,.069,0));

  const row:T.Vector3[]=[],radius:number[]=[],flat:number[]=[];
  function add(p:T.Vector3,r:number,ellipse:number){row.push(p);radius.push(r);flat.push(ellipse);}
  for(let n=0;n<SHANK;n++){
   const f=n/SHANK,u=.94*f;
   const r=.017+.012*(1-ease(u,0,.18))+.010*ease(u,.74,1);
   add(bottom.clone().lerp(jointIn,f),mix(.016,r,ease(f,0,.125)),.95);
  }
  for(let n=0;n<KNEE;n++){
   const f=n/KNEE;
   add(quad(jointIn,hock,jointOut,f),.0235+.0031*Math.sin(Math.PI*f),mix(.95,1.05,f));
  }
  for(let n=0;n<THIGH;n++){
   const f=n/THIGH,u=mix(.12,.72,f);
   add(jointOut.clone().lerp(shoulder,f),.027+.050*ease(u,.12,.72),mix(1.05,1.14,f));
  }
  for(let n=0;n<INSET;n++){
   const f=n/(INSET-1);
   add(cubic(shoulder,shoulderControl,roofControl,anchor,f),mix(.077,.041,ease(f,.14,1)),
    mix(1.14,1,f));
  }
  const a=v(),b=v(),tangent=v();
  for(let k=0;k<row.length;k++){
   tangent.copy(row[Math.min(k+1,RINGS-1)]).sub(row[Math.max(0,k-1)]).normalize();
   a.copy(Math.abs(tangent.dot(X))>.95?Z:X).addScaledVector(tangent,
    -tangent.dot(Math.abs(tangent.dot(X))>.95?Z:X)).normalize();
   b.copy(a).cross(tangent).normalize();
   for(let n=0;n<RIB;n++){
    const angle=2*Math.PI*n/RIB,r=radius[k],c=row[k],x=Math.cos(angle)*r,z=Math.sin(angle)*r*flat[k];
    position.setXYZ(k*RIB+n,c.x+a.x*x+b.x*z,c.y+a.y*x+b.y*z,c.z+a.z*x+b.z*z);
   }
  }
  position.setXYZ(RINGS*RIB,bottom.x,bottom.y,bottom.z);
  position.setXYZ(RINGS*RIB+1,anchor.x,anchor.y,anchor.z);
  position.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
 }

 function apply(enabled:boolean,setback=0){
  if(enabled)grounded.updateWorldMatrix(true,true);
  for(const [i,{upper,shin,ankle}] of legs.entries()){
   skins[i].skin.visible=enabled;
   upper.visible=shin.visible=ankle.visible=!enabled;
   if(enabled)form(i,setback);
  }
 }
 // These remain draw-only meshes, separate from the immutable foot solver.
 return {apply,meshes:skins.map(s=>s.skin)};
}
