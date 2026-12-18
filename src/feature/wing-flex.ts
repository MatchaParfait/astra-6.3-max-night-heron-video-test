// An opt-in movement skin, bound only to the actor performing this action.
// The original mesh, materials, morph arrays and other four birds are shared
// read-only. Local copies take part in shadows and CPU contact checks too.
import * as T from 'three';
import type {makeHeron} from '../bird';
import {CREST_GROUP} from '../crests-final';
import {beat,ease} from '../pose';
import type {WingChain} from './wing-shake';
type Bird=ReturnType<typeof makeHeron>;
const {sin,cos,PI}=Math;
const localY=new T.Vector3(0,1,0),localZ=new T.Vector3(0,0,1);
const axisAngle=(axis:T.Vector3,a:number)=>new T.Quaternion().setFromAxisAngle(axis,a);
const isMesh=(m:T.Object3D):m is T.Mesh=>m instanceof T.Mesh;
const active=new WeakMap<Bird,ReturnType<typeof bind>>();
const fanShape=Array.from({length:22},(_,i)=>i<12?-1:i-12);

function flightRipples(w:WingChain){
  // UV rows run quill to tip. Propagate the load from the innermost
  // secondary to the far primary, including a brief reversal after braking.
  return fanShape.map((k,i)=>{
    const primary=k>=0;
    const q=w.t-(primary?.008*k:.002*i);
    const b=(a:number,c:number,d:number,e:number)=>beat(q,a,c,d,e);
    const bend=-.191*b(.33,.488,.523,.61)+.068*b(.545,.648,.653,.753)
      +.129*b(.674,.774,.795,.886)-.134*b(.817,.896,.926,1.024)
      +.081*b(.94,1.035,1.048,1.16);
    // Feather edges catch the air separately. While half open the outer
    // set is a tight stack, not ten fully spread feathers in miniature.
    const tension=(primary?.87:.22+.41*ease(i,5,11))*(1+.081*sin(i*4.14));
    const splay=primary?(k-4.5)*(.028*b(.51,.61,.682,.788)-.086*(1-w.fan)):0;
    const inflection=sin(82*(q-.69))*.016*b(.54,.694,.81,1.028);
    return {lift:tension*(bend+inflection),splay};
  });
}

function skin(mesh:T.Mesh,kind:'arm'|'coverts'|'fan'){
  const original=mesh.geometry,geo=original.clone(),isFan=kind==='fan';
  const rest=original.getAttribute('position'),normal=original.getAttribute('normal');
  const full=original.morphAttributes.position?.[0]??rest;
  const spreadNormal=original.morphAttributes.normal?.[0]??normal;
  const pos=geo.getAttribute('position') as T.BufferAttribute;
  const norm=geo.getAttribute('normal') as T.BufferAttribute;
  pos.setUsage(T.DynamicDrawUsage);norm.setUsage(T.DynamicDrawUsage);
  // Weights are in the *extended* anatomical coordinate, so a vane stays
  // attached to the same section of arm even while the envelope is folded.
  const offset=mesh.position;
  const weight=new Float32Array(rest.count*4);
  // UVs are allowed to move into an atlas (the detailed adult). Use
  // contiguous, disjoint indexed patches rather than looking for u==0.
  const index=original.index!;
  let last=-1;
  const starts:number[]=[];
  for(let k=0;k<index.count;k+=3){
    const a=index.getX(k),b=index.getX(k+1),c=index.getX(k+2);
    if(a>last)starts.push(a);
    last=Math.max(last,a,b,c);
  }
  const expected=isFan?41:kind==='coverts'?42:1;
  if(starts.length!==expected||last+1!==rest.count)throw new Error('Unexpected wing topology.');
  starts.push(rest.count);
  const uv=original.getAttribute('uv');
  for(let vane=0;vane<expected;vane++){
    const start=starts[vane],end=starts[vane+1];
    const baseU=uv.getX(start),width=uv.getX(end-1)-baseU;
    for(let i=start;i<end;i++){
      const d=-full.getZ(i)-offset.z,u=(uv.getX(i)-baseU)/width;
      weight[4*i]=ease(d,.272,.61); // elbow
      weight[4*i+1]=ease(d,.917,1.383); // wrist
      weight[4*i+2]=u*u*(.7+.3*u);
      weight[4*i+3]=vane;
    }
  }
  // The model keeps its rest morph during reset; in the action we do
  // the morph before the two weighted rotations, not after them.
  const originalCull=mesh.frustumCulled;
  return {
    reset(){
      mesh.geometry=original;
      mesh.frustumCulled=originalCull;
    },
    deform(w:WingChain){
      if(isFan){
        mesh.visible=w.fan>.004;
        if(!mesh.visible)return;
        mesh.scale.setScalar(1);
      }else mesh.morphTargetInfluences![0]=0;
      mesh.geometry=geo;mesh.frustumCulled=false;
      const {morph:m,t}=w;
      const ripple=kind==='fan'?flightRipples(w):[];
      const liftCoverts=Array.from({length:kind==='coverts'?42:0},(_,i)=>{
        const q=t-i*.0021,late=q-1.03;
        return (.013+.005*cos(i*4.1))*(beat(q,.19,.294,.315,.413)
          +beat(q,1.03,1.13,1.177,1.55)*(.58-.47*cos(late*53)));
      });
      const ce=cos(w.elbow),se=sin(w.elbow),cw=cos(w.wrist),sw=sin(w.wrist);
      const cw2=ce*cw-se*sw,sw2=se*cw+ce*sw;
      const span=w.fan,chord=span*(.78+.22*span);
      // The near hand rolls towards the wind, the trailing hand feathers
      // out of it. Rotate around the arm's long axis, not the feather tips.
      const roll=(w.side<0?.338:-.235)*beat(t,.33,.537,.691,.916)
        +.286*beat(t,.729,.858,.894,1.044)-.135*beat(t,.92,.987,1.02,1.105);
      const cr=cos(roll),sr=sin(roll);
      const px=offset.x,py=offset.y,pz=offset.z;
      for(let i=0;i<rest.count;i++){
        const k=4*i,upper=weight[k],outer=weight[k+1],edge=weight[k+2],id=weight[k+3];
        const x0=rest.getX(i),y0=rest.getY(i),z0=rest.getZ(i);
        let x=isFan?px+x0*span:x0+m*(full.getX(i)-x0);
        let y=isFan?py+y0*chord:y0+m*(full.getY(i)-y0);
        const z=isFan?pz+z0*span:z0+m*(full.getZ(i)-z0);
        if(kind==='coverts')x+=edge*liftCoverts[id];
        if(isFan&&id<ripple.length){
          x-=span*edge*ripple[id].lift;
          y+=span*edge*ripple[id].splay;
        }
        // Blend E(p) and E(W(p)), not two independent displacements.
        // The rotations occur about the curved arm's elbow and wrist.
        const torque=.34*upper+.66*outer,axisX=x+.041,axisY=y+.033;
        x+=torque*((cr-1)*axisX-sr*axisY);
        y+=torque*((cr-1)*axisY+sr*axisX);
        const dx=(x+.108)*(ce-1)+(z+.442)*se;
        const dz=(z+.442)*(ce-1)-(x+.108)*se;
        const wx=(x-.008)*(cw-1)+(z+1.135)*sw;
        const wz=(z+1.135)*(cw-1)-(x-.008)*sw;
        pos.setXYZ(i,x+upper*dx+outer*(ce*wx+se*wz)-px,y-py,
          z+upper*dz+outer*(ce*wz-se*wx)-pz);
        const nx=normal.getX(i)*(1-m)+m*spreadNormal.getX(i);
        const ny=normal.getY(i)*(1-m)+m*spreadNormal.getY(i);
        const nz=normal.getZ(i)*(1-m)+m*spreadNormal.getZ(i);
        const c=1+upper*(ce-1)+outer*(cw2-ce),s=upper*se+outer*(sw2-se);
        const rx=nx+torque*((cr-1)*nx-sr*ny),ry=ny+torque*((cr-1)*ny+sr*nx);
        norm.setXYZ(i,c*rx+s*nz,ry,c*nz-s*rx);
      }
      pos.needsUpdate=norm.needsUpdate=true;
    }
  };
}

function bind(bird:Bird){
  const ground=bird.head.parent!;
  const crests=bird.head.getObjectByName(CREST_GROUP)?.children??[];
  const feet=ground.children.filter(o=>o instanceof T.Group&&o.children.length===8&&o.children.every(isMesh));
  const pivots:T.Group[]=[];
  ground.traverse(o=>{
    if(o instanceof T.Group&&o.children.length===3&&o.children.every(isMesh)&&
       o.children[0].morphTargetInfluences?.length===1&&o.children[1].morphTargetInfluences?.length===1)
      pivots.push(o);
  });
  if(pivots.length!==2||feet.length!==2||crests.length!==3)
    throw new Error('The bridge startle requires the three-crested #4 natural heron.');
  const wings=pivots.map(pivot=>({
    pivot,side:pivot.parent!.scale.x,
    sections:pivot.children.map((part,i)=>skin(part as T.Mesh,i===0?'arm':i===1?'coverts':'fan')),
  }));
  // Bow the middle of the digit under pressure; the end and claw stay put.
  const toes=feet.map(foot=>foot.children.filter(isMesh).map((part,i)=>{
    const base=part.geometry;
    const digit=i%2===0?base.clone():null;
    return (load:number,air:number)=>{
      const n=i>>1;
      part.rotation.x=air*(n===3?-.229:.255+.054*n);
      if(!digit)return;
      if(!load){part.geometry=base;return;}
      const source=base.getAttribute('position'),uv=base.getAttribute('uv');
      const target=digit.getAttribute('position');
      for(let j=0;j<source.count;j++){
        const u=uv.getX(j);
        target.setY(j,source.getY(j)+load*.008*sin(PI*u)**2);
      }
      target.needsUpdate=true;part.geometry=digit;
    };
  }));
  return {wings,toes,crests};
}

export function articulate(bird:Bird,p:number,left:WingChain,right:WingChain){
  let rig=active.get(bird);
  if(!rig){
    if(p<=0||p>=2)return;
    rig=bind(bird);active.set(bird,rig);
  }
  const opening=Math.max(left.morph,right.morph);
  for(const {pivot,side,sections} of rig.wings){
    const w=side<0?left:right;
    if(p<=.16||p>=1.67){for(const section of sections)section.reset();continue;}
    // The caller has already evaluated the shared pose at the larger of
    // the two shoulder angles. Subtract the delay on the trailing side.
    pivot.quaternion.slerp(new T.Quaternion(),opening?1-w.morph/opening:0)
      .premultiply(axisAngle(localZ,w.shoulder)).premultiply(axisAngle(localY,w.sweep));
    for(const section of sections)section.deform(w);
  }
  rig.toes.forEach((foot,i)=>{
    const t=p-.009*i;
    const load=beat(t,.083,.164,.297,.478)+beat(t,1.058,1.116,1.182,1.35);
    const air=beat(t,.526,.654,.87,1.055);
    for(const toe of foot)toe(load,air);
  });
  rig.crests.forEach((plume,i)=>{
    const t=p-.023*i;
    const tail=beat(t,1.013,1.141,1.16,1.89)*sin(32*(t-1.05))*Math.exp(-3*(t-1.15));
    // The head solver resets X on every pose; Y and Z are absolute.
    plume.rotation.x+=-.108*beat(t,.265,.36,.423,.618)+.089*beat(t,.676,.739,.784,.96)+.153*tail;
    plume.rotation.y=.047*tail+.054*beat(t,.121,.239,.25,.432);
    plume.rotation.z=-.041*tail;
  });
}
