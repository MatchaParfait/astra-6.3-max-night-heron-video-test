// Separate evidence entry point. The offline viewer doesn't run these checks.
import * as T from 'three';
import {makeDetailedHeron} from './bird';
import {stageBirds} from './blockout/layout';
import {act2} from './acts/dart';
import {applyAct5} from './acts/thief';
import {storyActionTime} from './story-timing';
import {storyBirdIdle} from './story-bird-idle';
import {CREST_GROUP,CREST_NAMES} from './crests-final';
import type {Pose} from './pose';

const check=(ok:boolean,msg:string)=>{if(!ok)throw new Error(msg);};
const matching=(a:ArrayLike<number>|undefined,b:ArrayLike<number>|undefined)=>{
 if(a===b)return true;
 if(!a||!b||a.length!==b.length)return false;
 for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;
 return true;
};
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
type Rig=ReturnType<typeof makeDetailedHeron>;
function bill(b:Rig){
 const jaws=b.head.children.filter(n=>n instanceof T.Mesh ||
  n instanceof T.Group && n.name!==CREST_GROUP && n.children.length===1 && n.children[0] instanceof T.Mesh).slice(0,2);
 return jaws.map(n=>(n instanceof T.Mesh?n:n.children[0]) as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>);
}

function run(){
 const legacy=stageBirds(new T.Scene()),newScene=new T.Scene();
 const refined=legacy.stations.map(s=>makeDetailedHeron(newScene,V(s.x,s.y,s.z),s.heading,s.size,s.id));
 const nodes=(b:Rig)=>{const children:T.Object3D[]=[];b.root.traverse(n=>children.push(n));return children;};
 let matrixPairs=0,positions=0,morphs=0;
 function rig(before:Rig,after:Rig,label:string){
  before.root.updateMatrixWorld(true);after.root.updateMatrixWorld(true);
  const a=nodes(before),b=nodes(after);
  check(a.length===b.length,label+' child count');
  for(let j=0;j<a.length;j++){
   check(matching(a[j].matrixWorld.elements,b[j].matrixWorld.elements)
    &&a[j].type===b[j].type&&a[j].visible===b[j].visible,label+' transform / visibility '+j);
   matrixPairs++;
   const aMesh=a[j],bMesh=b[j];
   if(aMesh instanceof T.Mesh&&bMesh instanceof T.Mesh){
    for(const key of ['position','normal']){
     const at=aMesh.geometry.getAttribute(key),bt=bMesh.geometry.getAttribute(key);
     check(matching(at?.array,bt?.array),label+' '+key+' '+j);
     if(key==='position')positions+=at.count;
     const am=aMesh.geometry.morphAttributes[key]??[],bm=bMesh.geometry.morphAttributes[key]??[];
     check(am.length===bm.length&&am.every((att:T.BufferAttribute,i:number)=>matching(att.array,bm[i].array)),
       label+' morph '+key+' '+j);
     if(key==='position')for(const m of am)morphs+=m.count;
    }
    check(matching(aMesh.geometry.index?.array,bMesh.geometry.index?.array),label+' indices '+j);
    check(matching(aMesh.morphTargetInfluences,bMesh.morphTargetInfluences),label+' morph weighting '+j);
   }
  }
  check(before.billWorld().equals(after.billWorld()),label+' bill anchor');
 }
 const poses:Pose[]=[
  {neck:0,body:-.035,pitch:.093},{neck:.28,body:-.015,yaw:.17,gape:.3,blink:.74,pupil:.41},
  {upright:.88,neck:.58,pitch:.143,yaw:-.084},{neck:.18,wings:.58,pitch:.115},
  {neck:.12,wings:1,pitch:.117,hop:.19},{neck:1,pitch:.825,body:-.012},
 ];
 const stamps=new Set<string>(),individuals=[];
 function byteStamp(data:Uint8Array){
  let H=2166136261;
  for(const b of data)H=Math.imul(H^b,16777619);
  return (H>>>0).toString(16);
 }
 for(let id=0;id<5;id++){
  const before=legacy.birds[id],after=refined[id];
  for(const [ix,p] of poses.entries()){before.pose(p,2.5);after.pose(p,2.5);rig(before,after,`bird ${id+1}/pose ${ix+1}`);}
  const A=bill(before),B=bill(after);
  check(A.length===2&&B.length===2,'Mandibles available');
  const marks=A.map((m,i)=>{
   const a=m.material.roughnessMap!.image.data as Uint8Array,b=B[i].material.roughnessMap!.image.data as Uint8Array;
   check(matching(a,b),'Existing stain/abrasion masks untouched '+id+' '+i);
   return byteStamp(a);
  }).join('.');
  const plumes=after.head.getObjectByName(CREST_GROUP)!;
  check(plumes.children.length>0,'Long adult nape plumes kept');
  stamps.add(marks);individuals.push({name:CREST_NAMES[id],scale:after.root.scale.x,plumes:plumes.children.length,marks});
 }
 check(stamps.size===5,'Five adult mark identities distinct');
 let separation=NaN;
 for(const t of [23.95,24.20,24.24,24.68]){
  const p=storyBirdIdle(1,act2(storyActionTime(1,t)),t);
  legacy.birds[1].pose(p,t);refined[1].pose(p,t);
  rig(legacy.birds[1],refined[1],'strike '+t);
  if(t===24.2)separation=refined[1].billWorld().distanceTo(legacy.strike);
 }
 check(separation<.00001,'02 bill really touches calibrated water contact');
 let maxFishGap=0,held=0;
 for(const t of [74,75.5,78,79.9,80.1,81,83]){
  const a=legacy.birds[4],b=refined[4],at=storyActionTime(4,t);
  applyAct5(a,at,t,storyBirdIdle);applyAct5(b,at,t,storyBirdIdle);rig(a,b,'fish '+t);
  const f=b.head.children.find(n=>n instanceof T.Group&&n.children.length===5)!;
  check(f.visible,'05 fish is shown at '+t);
  const gap=f.localToWorld(V(.025,-.034,0)).distanceTo(b.head.localToWorld(V(0,-.122,.578)));
  maxFishGap=Math.max(gap,maxFishGap);
  if(t>=78&&t<=81)held++;
 }
 check(maxFishGap<.00001,'05 fish stays in the bill');
 return {matrixPairs,positions,morphs,individuals,strikeError:separation,maxFishGap,held};
}
Object.assign(window,{auditAdultRig:run});
