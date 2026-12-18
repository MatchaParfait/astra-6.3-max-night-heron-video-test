import * as T from 'three';
import type {makeHeron} from '../bird';
import {CREST_GROUP} from '../crests-final';
import {beat,ease} from '../pose';
import type {CloseChain} from './wing-close';
type Bird=ReturnType<typeof makeHeron>;
type Kind='arm'|'coverts'|'open';
const {PI,sin,cos,exp}=Math;
const X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1);
const identity=new T.Quaternion(),axis=new T.Quaternion();
const rigs=new WeakMap<Bird,ReturnType<typeof bind>>();
const isMesh=(o:T.Object3D):o is T.Mesh=>o instanceof T.Mesh;
const materialNormal=(geo:T.BufferGeometry)=>geo.getAttribute('normal') as T.BufferAttribute;

// Remex patches are separate sheets with their own base centre. Obtain
// these from their actual index topology; their atlas UV origin is not zero.
function slices(g:T.BufferGeometry,expected:number){
 const ids=g.index!,total=g.getAttribute('position').count;
 const offset:number[]=[];let last=-1;
 for(let k=0;k<ids.count;k+=3){
  const a=ids.getX(k),b=ids.getX(k+1),c=ids.getX(k+2);
  if(a>last)offset.push(a);
  last=Math.max(last,a,b,c);
 }
 if(offset.length!==expected||last+1!==total)throw Error('The look no longer matches the approved wing layout.');
 offset.push(total);
 return offset;
}
function skin(mesh:T.Mesh,kind:Kind){
 const original=mesh.geometry,geo=original.clone(),raw=original.attributes.position;
 const alt=original.morphAttributes.position?.[0]??raw,uv=original.attributes.uv;
 const normal=original.attributes.normal,altNormal=original.morphAttributes.normal?.[0]??normal;
 const pos=geo.attributes.position as T.BufferAttribute,norm=materialNormal(geo);
 pos.setUsage(T.DynamicDrawUsage);norm.setUsage(T.DynamicDrawUsage);
 const ox=mesh.position.x,oy=mesh.position.y,oz=mesh.position.z;
 const open=kind==='open',count=kind==='arm'?1:open?41:42,starts=slices(original,count);
 const restCull=mesh.frustumCulled;
 const weights=new Float32Array(raw.count*4);
 const roots:T.Vector3[]=[];
 for(let v=0;v<count;v++){
  const a=starts[v],z=starts[v+1]-1,u0=uv.getX(a),du=uv.getX(z)-u0;
  let lead=a;
  while(lead+1<=z&&Math.abs(uv.getX(lead+1)-u0)<1e-6)lead++;
  const i=Math.floor((a+lead)*.5);
  roots.push(new T.Vector3(raw.getX(i)+ox,raw.getY(i)+oy,raw.getZ(i)+oz));
  for(let i=a;i<=z;i++){
   const u=(uv.getX(i)-u0)/du,d=-alt.getZ(i)-oz;
   weights[4*i]=ease(d,.19,.61);
   weights[4*i+1]=ease(d,.72,1.34);
   weights[4*i+2]=u*u*(.68+.32*u);
   weights[4*i+3]=v;
  }
 }
 return {
  reset(){
   mesh.geometry=original;mesh.frustumCulled=restCull;
  },
  update(w:CloseChain){
   const {morph:m,t,elbow,wrist,pronation}=w;
   if(open){
    mesh.visible=(m>.105&&Math.max(w.coverNear,w.hand)>.005);
    if(!mesh.visible)return;
    mesh.scale.setScalar(1);
   }else mesh.morphTargetInfluences![0]=0;
   mesh.geometry=geo;mesh.frustumCulled=false;
   const ce=cos(elbow),se=sin(elbow),cw=cos(wrist),sw=sin(wrist);
   const ce2=ce*cw-se*sw,se2=se*cw+ce*sw;
   const bank=cos(pronation),roll=sin(pronation);
   const vane=roots.map((r,i)=>{
    const primary=open&&i>=12&&i<22,station=i-12;
    const late=primary?.011*station:i<12?.0038*i:.0029*(i%9);
    const q=t-late;
    const unroll=primary?ease(q,.427,.665)*(1-ease(q,.846,1.162)):
      ease(q,.347,.583)*(1-ease(q,.871,1.226));
    const support=primary?Math.max(w.hand*.72,unroll):Math.max(w.coverNear*.83,unroll);
    const fanC=(primary?-.760-(station*.030):-.349-.014*(i%7))*(1-unroll);
    // This pivots each blade about its own root. Beyond clearance the
    // plume keeps its length; the observed shape change is cupping/splay.
    const flag=fanC+(primary?(station-4.25)*.041*w.trim:.016*sin(i*2.2)*w.trim);
    const tension=primary?1:.29+.27*ease(i,3,11);
    const bend=tension*(-.121*beat(q,.423,.512,.554,.667)
      +.157*beat(q,.669,.755,.793,.908)-.124*beat(q,.809,.889,.916,1.026)
      +.089*beat(q,.910,.984,1.016,1.154)
      +.019*sin(94*(q-.77))*beat(q,.73,.80,.92,1.118));
    const covertLift=(.018+.009*cos(i*5.31))*(beat(q,.164,.311,.347,.599)+.83*beat(q,1.011,1.133,1.165,1.418));
    return {r,edge:cos(flag),splay:sin(flag),bend,covertLift,
      clear:ease(support,.07,.69),rail:.62+.38*ease(m,.11,.94)};
   });
   for(let i=0;i<raw.count;i++){
    const j=4*i,e=weights[j],h=weights[j+1],u=weights[j+2],v=vane[weights[j+3]];
    const x0=raw.getX(i),y0=raw.getY(i),z0=raw.getZ(i);
    let x=x0+(alt.getX(i)-x0)*m+ox;
    let y=y0+(alt.getY(i)-y0)*m+oy;
    let z=z0+(alt.getZ(i)-z0)*m+oz;
    let nx=normal.getX(i)*(1-m)+m*altNormal.getX(i);
    let ny=normal.getY(i)*(1-m)+m*altNormal.getY(i);
    let nz=normal.getZ(i)*(1-m)+m*altNormal.getZ(i);
    if(open){
     const {r,edge,splay,clear,rail}=v;
     const dy=y-r.y,dz=z-r.z;
     // Start inside the cuff, then first elude it in rotation. We do
     // not render an entire fan at tiny scale during the shoulder roll.
     z=r.z*rail+(splay*dy+edge*dz)*clear;
     y=r.y+(edge*dy-splay*dz)*clear;
     x=r.x+(x-r.x)*clear-(1-clear)*.034-v.bend*u*clear;
     const sy=edge*ny-splay*nz;nz=splay*ny+edge*nz;ny=sy;
    }else if(kind==='coverts'){
     x+=v.covertLift*u*(1-.42*m);
    }
    const torque=.23*e+.77*h,tx=x+.051,ty=y+.057;
    x+=torque*((bank-1)*tx-roll*ty);
    y+=torque*((bank-1)*ty+roll*tx);
    const ex=(x+.115)*(ce-1)+(z+.414)*se;
    const ez=(z+.414)*(ce-1)-(x+.115)*se;
    const wx=(x+.022)*(cw-1)+(z+1.025)*sw;
    const wz=(z+1.025)*(cw-1)-(x+.022)*sw;
    pos.setXYZ(i,x+e*ex+h*(ce*wx+se*wz)-ox,y-oy,z+e*ez+h*(ce*wz-se*wx)-oz);
    const a=1+e*(ce-1)+h*(ce2-ce),b=e*se+h*(se2-se);
    const tx2=nx+torque*((bank-1)*nx-roll*ny),ty2=ny+torque*((bank-1)*ny+roll*nx);
    norm.setXYZ(i,a*tx2+b*nz,ty2,a*nz-b*tx2);
   }
   pos.needsUpdate=norm.needsUpdate=true;
  }
 };
}
function footController(foot:T.Object3D){
 const digits=foot.children.filter(isMesh).filter((_,i)=>i%2===0).map(mesh=>{
  const original=mesh.geometry,geo=original.clone(),raw=original.attributes.position,
   pos=geo.attributes.position as T.BufferAttribute,uv=original.attributes.uv;
  pos.setUsage(T.DynamicDrawUsage);
  return {mesh,original,geo,raw,pos,uv};
 });
 return (load:number,air:number)=>{
  digits.forEach(({mesh,original,geo,raw,pos,uv},i)=>{
   // Plant the terminal claw throughout grip. Bring the knuckle up and
   // back towards the foot; the opposite rear toe answers much less.
   const power=(i===3?.45:[.92,1.,.76][i])*load;
   if(!power)mesh.geometry=original;
   else{
    for(let j=0;j<raw.count;j++){
     const u=uv.getX(j),v=sin(PI*u)**2;
     const lift=(.024*v+.013*sin(2.4*u*PI)*v)*power;
     pos.setXYZ(j,raw.getX(j),raw.getY(j)+lift,raw.getZ(j)-.023*v*power*(i===3?-1:1));
    }
    pos.needsUpdate=true;geo.computeVertexNormals();mesh.geometry=geo;
   }
   const swing=(i===3?-.23:.26+.070*i)*air;
   mesh.rotation.x=swing;foot.children[i*2+1].rotation.x=swing;
  });
 };
}
function crestController(plume:T.Mesh,i:number){
 const original=plume.geometry,geo=original.clone(),raw=original.attributes.position,uv=original.attributes.uv;
 const pos=geo.attributes.position as T.BufferAttribute;
 pos.setUsage(T.DynamicDrawUsage);
 return (p:number)=>{
  const t=p-i*.038;
  const first=beat(t,.113,.234,.284,.542)-.61*beat(t,.457,.577,.613,.774);
  const drop=beat(t,.752,.873,.901,1.119);
  const late=beat(t,.976,1.065,1.099,1.834)*exp(-3.1*(t-1.06))*sin(29*(t-1.011));
  if(!first&&!drop&&!late){plume.geometry=original;return;}
  for(let k=0;k<raw.count;k++){
   const u=uv.getX(k),m=u*u*(.40+.60*u);
   pos.setXYZ(k,raw.getX(k)+m*(.137*first+.048*drop+.116*late),
    raw.getY(k)+m*(-.069*first+.063*drop+.036*late),raw.getZ(k)+.066*m*(drop-.48*late));
  }
  pos.needsUpdate=true;geo.computeVertexNormals();plume.geometry=geo;
 };
}
function bind(bird:Bird){
 const ground=bird.head.parent!;
 const feet=ground.children.filter(o=>o.children.length===8&&o.children.every(isMesh));
 const crests=bird.head.getObjectByName(CREST_GROUP)?.children.filter(isMesh)??[];
 const pivots:T.Group[]=[];
 ground.traverse(o=>{
  if(o instanceof T.Group&&o.children.length===3&&o.children.every(isMesh)&&
    o.children[0].morphTargetInfluences?.length===1&&o.children[1].morphTargetInfluences?.length===1)pivots.push(o);
 });
 if(feet.length!==2||pivots.length!==2||crests.length!==3)throw Error('The macro movement is made for the R1c three-crested actor.');
 return {feet:feet.map(footController),crests:crests.map(crestController),
  wings:pivots.map(pivot=>({pivot,side:pivot.parent!.scale.x,
    meshes:pivot.children.map((part,i)=>skin(part as T.Mesh,i===0?'arm':i===1?'coverts':'open'))}))};
}
export function applyCloseFlex(bird:Bird,p:number,left:CloseChain,right:CloseChain,hop:number){
 let rig=rigs.get(bird);
 if(!rig){
  if(p<=0||p>=1.97)return;
  rig=bind(bird);rigs.set(bird,rig);
 }
 const max=Math.max(left.morph,right.morph);
 for(const {pivot,side,meshes} of rig.wings){
  if(p<=.13||p>=1.57){meshes.forEach(m=>m.reset());continue;}
  const w=side<0?left:right;
  pivot.quaternion.slerp(identity,max?1-w.morph/max:0)
   .premultiply(axis.setFromAxisAngle(Z,w.shoulder))
   .premultiply(axis.setFromAxisAngle(Y,w.sweep))
   .premultiply(axis.setFromAxisAngle(X,w.scapula));
  meshes.forEach(m=>m.update(w));
 }
 for(const [i,foot] of rig.feet.entries()){
  const t=p-i*.021;
  const grip=(i===0?1:.66)*beat(t,.074,.198,.282,.484)
   +(i===0?.94:.61)*beat(t,.986,1.066,1.11,1.316);
  const air=hop>0?beat(t,.571,.636,.838,.983):0;
  foot(grip,air);
 }
 for(const crest of rig.crests)crest(p);
}
