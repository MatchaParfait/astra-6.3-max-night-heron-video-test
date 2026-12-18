import * as T from 'three';
import {CREST_GROUP,CREST_CROSS_STEPS,CREST_LENGTH_STEPS} from '../crests-final';
import {shoreWindDelay,shoreWindSweep,shoreWindGust,shoreWindCrossRatio} from '../blockout/reed-wind';

type BearingBird={head:T.Group;root:T.Group};
const N=CREST_LENGTH_STEPS,cols=CREST_CROSS_STEPS+1;
const pin=8;
const dt=1/60, horizon=126, {sin,sqrt,exp}=Math;
const limit=T.MathUtils.clamp;
const vec=()=>new T.Vector3();

type Kernel=Float64Array;
/** Transfer function of a unit-gain damped oscillator, evaluated off-line
 * as a fixed quadrature. The sign reversal of the Green function supplies
 * a little elastic recoil without any previous-render dependence. */
function mode(omega:number,damping:number):Kernel{
 const w=omega*sqrt(1-damping*damping);
 const k=new Float64Array(horizon+1);
 let dc=0;
 for(let i=0;i<=horizon;i++){
  const u=i*dt;
  k[i]=dt*omega*omega/w*exp(-damping*omega*u)*sin(w*u);
  if(i===horizon)k[i]*=.5;
  dc+=k[i];
 }
 for(let i=0;i<=horizon;i++)k[i]/=dc;
 return k;
}

function shoreResponse(t:number,wa:Kernel,wb:Kernel){
 let x=0,z=0,upperX=0,upperZ=0;
 for(let i=0;i<=horizon;i++){
  const u=t-i*dt;
  // Same broad +X gust with weak +Z drift as reedWind. There are no
  // stem-specific high-frequency terms from another blade's geometry.
  const dx=(shoreWindSweep(u)+.025*shoreWindGust(u))/.061;
  const dz=shoreWindCrossRatio*dx+.087*sin(2.02*u+.31);
  x+=wa[i]*dx;z+=wa[i]*dz;
  upperX+=wb[i]*dx;upperZ+=wb[i]*dz;
 }
 return {x,z,upperX,upperZ};
}

type CrestMesh=T.Mesh<T.BufferGeometry>;
const depth=(p:T.Vector3)=>sqrt((p.x/.235)**2+((p.y+.018)/.192)**2+((p.z-.009)/.267)**2);

function filament(mesh:CrestMesh,index:number,bird:BearingBird){
 const original=mesh.geometry,initialCull=mesh.frustumCulled,
  rest=original.attributes.position as T.BufferAttribute;
 if(rest.count!==(N+1)*cols)return undefined;
 const work=original.clone();
 const baking=work.attributes.position as T.BufferAttribute,norm=work.attributes.normal as T.BufferAttribute;
 baking.setUsage(T.DynamicDrawUsage);norm.setUsage(T.DynamicDrawUsage);
 let current=original;
 const before=Array.from({length:N+1},vec),after=Array.from({length:N+1},vec);
 const turns=Array.from({length:N+1},()=>new T.Quaternion());
 const pos=vec(),tmp=vec(),direction=vec(),bent=vec(),drive=vec(),fine=vec(),w=vec(),tip=vec();
 const inverse=new T.Quaternion(),bank=new T.Quaternion();
 function centres(attribute:T.BufferAttribute){
  let length=0;
  for(let j=0;j<=N;j++){
   const v=before[j].set(0,0,0);
   // The final vertex duplicates the rolled seam.
   for(let col=0;col<cols-1;col++)v.add(pos.fromBufferAttribute(attribute,j*cols+col));
   v.multiplyScalar(1/(cols-1));
   if(j)length+=v.distanceTo(before[j-1]);
  }
  return length;
 }
 const extent=centres(rest);
 const long=limit((extent-.34)/.75,0,1);
 // Longer filaments take longer to follow a gust and have a slightly
 // lower damping ratio. Adjacent vanes have distinct section widths too.
 const omega=(15.2-7.1*long)*(1+.041*sin(index*4.61+.8));
 const drag=.64-.223*long+.022*sin(index*3.2);
 const slow=mode(omega,drag),fast=mode(omega*1.83,.61);
 const phaseDelay=.021*index+.033*long;
 const bendScale=(.168+.108*long)*(.95+.075*sin(index*4.13+.861));

 function restore(){
  if(mesh.geometry===work){
   mesh.geometry=current;
   mesh.frustumCulled=initialCull;
  }
 }
 function bend(strength:number){
  after[0].copy(before[0]);turns[0].identity();
  let guard=1;
  for(let row=1;row<=N;row++){
   if(row<=pin){after[row].copy(before[row]);turns[row].identity();continue;}
   const u=(row-pin-.5)/(N-pin);
   direction.subVectors(before[row],before[row-1]);
   const length=direction.length();
   if(length<1e-9){
    after[row].copy(after[row-1]);turns[row].copy(turns[row-1]);continue;
   }
   direction.multiplyScalar(1/length);
   // Deflection derivative of a loaded cantilever. A weak second mode
   // only affects the upper sections, plus a little tip twist.
   const load=1-(1-u)**3,lf=u*u*u;
   bent.copy(drive).multiplyScalar(load*strength)
     .addScaledVector(fine,lf*.18*strength);
   bent.addScaledVector(direction,1-bent.dot(direction)).normalize();
   after[row].copy(after[row-1]).addScaledVector(bent,length);
   turns[row].setFromUnitVectors(direction,bent)
    .premultiply(bank.setFromAxisAngle(bent,.061*lf*strength*(fine.x-.64*fine.z)));
   // Thicken the notion of a pinned root with a head-local clearance
   // guard, not a free path through the back of the skull.
   const a=depth(tmp.copy(before[row]).applyQuaternion(mesh.quaternion).add(mesh.position));
   const b=depth(tmp.copy(after[row]).applyQuaternion(mesh.quaternion).add(mesh.position));
   const keep=Math.min(a-.0003,1.051);
   if(a<1.34&&b<keep)guard=Math.min(guard,limit((a-keep)/(a-b),0,1));
  }
  return guard;
 }

 function apply(at:number,amount:number){
  restore();
  current=mesh.geometry;
  if(amount<=0)return;
  const raw=current.attributes.position as T.BufferAttribute,baseNormal=current.attributes.normal as T.BufferAttribute;
  if(raw.count!==rest.count||baseNormal.count!==rest.count)return;
  mesh.getWorldPosition(w);
  mesh.getWorldQuaternion(inverse).invert();
  const t=at-shoreWindDelay(w.x,w.z,Math.max(.14,w.y-bird.root.position.y))-phaseDelay;
  const wind=shoreResponse(t,slow,fast);
  drive.set(wind.x,0,wind.z).applyQuaternion(inverse);
  fine.set(wind.upperX-wind.x,0,wind.upperZ-wind.z).applyQuaternion(inverse);
  const strength=bendScale*limit(amount,0,1);
  centres(raw);
  const guard=bend(strength);
  if(guard<.999) {
   const margin=bend(strength*guard*.89);
   if(margin<.999)bend(strength*guard*margin*.81);
  }
  for(let j=0;j<=N;j++)for(let k=0;k<cols;k++){
   const i=j*cols+k;
   if(j<=pin){
    baking.setXYZ(i,raw.getX(i),raw.getY(i),raw.getZ(i));
    norm.setXYZ(i,baseNormal.getX(i),baseNormal.getY(i),baseNormal.getZ(i));
    continue;
   }
   pos.fromBufferAttribute(raw,i).sub(before[j]).applyQuaternion(turns[j]).add(after[j]);
   baking.setXYZ(i,pos.x,pos.y,pos.z);
   pos.fromBufferAttribute(baseNormal,i).applyQuaternion(turns[j]).normalize();
   norm.setXYZ(i,pos.x,pos.y,pos.z);
  }
  baking.needsUpdate=norm.needsUpdate=true;
  mesh.geometry=work;mesh.frustumCulled=false;
 }

 function measure(){
  const raw=current.attributes.position as T.BufferAttribute;
  const shape=mesh.geometry.attributes.position as T.BufferAttribute;
  let rootDrift=0,tipDrift=0,shortest=3,risks=0;
  for(let row=0;row<=N;row++){
   const start=row*cols;
   for(let i=start;i<start+cols;i++){
    const a=pos.fromBufferAttribute(raw,i),b=tmp.fromBufferAttribute(shape,i);
    if(row<=pin)rootDrift=Math.max(rootDrift,a.distanceTo(b));
    else if(row===N)tipDrift=Math.max(tipDrift,a.distanceTo(b));
    const old=depth(tip.copy(a).applyQuaternion(mesh.quaternion).add(mesh.position));
    const next=depth(tip.copy(b).applyQuaternion(mesh.quaternion).add(mesh.position));
    if(row>pin&&next<1.024&&old>1.030)risks++;
    if(row>pin)shortest=Math.min(shortest,next);
   }
  }
  const i=N*cols+2;
  return {name:mesh.name,extent,rootDrift,tipDrift,clearance:shortest,risks,
   position:pos.fromBufferAttribute(shape,i).toArray(),
   action:pos.fromBufferAttribute(raw,i).toArray(),original:pos.fromBufferAttribute(rest,i).toArray(),
   orient:mesh.rotation.toArray().slice(0,3)};
 }
 return {restore,apply,measure};
}

/** One instance owns its mesh copies and no global clock. The caller
 * restores before ALL action solvers, then applies on the new source. */
export function createCrownBreeze(birds:readonly BearingBird[]){
 const slots=birds.map((bird)=>{
  const group=bird.head.getObjectByName(CREST_GROUP);
  return (group?.children??[]).flatMap((o,i)=>{
   if(!(o instanceof T.Mesh))return [];
   const b=filament(o,i,bird);
   return b?[b]:[];
  });
 });
 return {
  restore(){for(const slot of slots)for(const b of slot)b.restore();},
  apply(seconds:number,amount=1){
   if(!Number.isFinite(seconds))return;
   for(const slot of slots)for(const b of slot)b.apply(seconds,amount);
  },
  measure(){return slots.map(slot=>slot.map(b=>b.measure()));},
 };
}
