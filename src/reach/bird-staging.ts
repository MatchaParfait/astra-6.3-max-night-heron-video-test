/** Isolated handoffs on the untouched R3.3 trajectory. No camera targets,
 * lens changes, tall-neck scale tricks, new terrain or replacement actors. */
import * as T from 'three';
import {beat, ease} from '../pose';
import {makePondHeron} from '../pond-heron';
import {makeGreatEgret} from '../great-egret';
import {bindEgretLiftoff} from './egret-liftoff';
import {egretMotion} from './egret-liftoff-motion';
import {makeRuddyShelduck} from './ruddy-shelduck';
import {AMBIENT,PLATE,REFERENCE,shelduckPose,shelduckWake} from './shelduck-swim';

const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const windows=[
 {id:'pond',start:100,end:110,key:103.80,name:'池鹭',gloss:'桥脚浅滩',
  note:'看左下浅水。池鹭探了探头，镜头越过它，桥头芦苇后的夜鹭才露出来。'},
 {id:'duck',start:PLATE[0],end:PLATE[1],key:REFERENCE,name:'赤麻鸭',gloss:'河面横游',
  note:'看两只夜鹭后方。赤麻鸭从开阔的水面游过，原来的距离、泳姿和水纹都没改。'},
 {id:'egret',start:273,end:281,key:279.52,name:'大白鹭',gloss:'水口远洲',
  note:'看右侧小洲前沿。镜头抬过水面，先看见白色长颈，再看它和倒影一起停在远处。'},
] as const;
export type Guest=typeof windows[number]['id'];

// Site survey() deliberately skips underwater terrain. Raycast only the
// submerged, visible gravel fans and settle both toe pads on their bed.
function foot(root:T.Group,bars:T.Mesh[],x:number,z:number,yaw:number,pads:T.Vector3[]){
 root.rotation.y=yaw;
 root.position.set(x,0,z);root.updateMatrixWorld(true);
 const floor=new T.Box3();
 root.traverseVisible(o=>{if(o instanceof T.Mesh&&!(o.material instanceof T.ShaderMaterial))floor.expandByObject(o,true);});
 const ray=new T.Raycaster(vec(),vec(0,-1,0)),bed=pads.map(offset=>{
  const q=root.localToWorld(offset);ray.ray.origin.set(q.x,4,q.z);
  const hit=ray.intersectObjects(bars,false)[0];
  if(!hit||hit.point.y>=0||hit.point.y<-.45)throw Error('Choose a real, submerged shelf');
  return hit.point.toArray();
 });
 root.position.y=Math.min(...bed.map(p=>p[1]))-floor.min.y-.003;
 root.updateMatrixWorld(true);return bed;
}
// The approved white bird is already at full extension. Only a small
// glance: smooth blend over the cervical shaft, rigid eyes/lores/bill.
// Work from rest on every sample, including reverse scrubs and 3x.
function watch(root:T.Group){
 const head=root.getObjectByName('Closed bill · non-breeding plumage')!;
 const pivot=vec(0,465,89);
 const skins=['White mantle · tail to crown','Throat, nape & breast · silk tips'].map(name=>{
  const geo=(root.getObjectByName(name) as T.Mesh).geometry;
  const live=geo.getAttribute('position') as T.BufferAttribute;
  live.setUsage(T.DynamicDrawUsage);
  const original=live.clone();
  const normals=geo.getAttribute('normal') as T.BufferAttribute;
  const rest=normals.clone();
  return {live,original,normals,rest};
 });
 const q=vec(),p=vec(),rot=new T.Quaternion();
 let previous=NaN;
 return (t:number,force=false)=>{
  const glance=1-ease(t,277.37,278.10)+.12*beat(t,278.10,278.38,278.61,279.43);
  if(!force&&previous===glance)return;
  previous=glance;
  rot.setFromEuler(new T.Euler(.102*glance,-.17*glance,0,'YXZ'));
  head.position.copy(pivot).negate().applyQuaternion(rot).add(pivot);
  head.quaternion.copy(rot);
  for(const {live,original,normals,rest} of skins){
   for(let k=0;k<live.count;k++){
    p.fromBufferAttribute(original,k);
    if(p.y<374)continue;
    const w=ease(p.y,374,488);
    q.copy(p).sub(pivot).applyQuaternion(rot).add(pivot);
    p.lerp(q,w);live.setXYZ(k,p.x,p.y,p.z);
    p.fromBufferAttribute(rest,k);
    q.copy(p).applyQuaternion(rot);p.lerp(q,w).normalize();normals.setXYZ(k,p.x,p.y,p.z);
   }
   live.needsUpdate=normals.needsUpdate=true;
  }
 };
}
export function stageBirds(scene:T.Scene,solids:T.Mesh[],wake:ReturnType<typeof shelduckWake>,earlyLook=false,liftoff=false){
 const pond=makePondHeron(scene),egret=makeGreatEgret(),duck=makeRuddyShelduck(scene);
 scene.add(egret.root);
 // Match the 62 cm folded night heron in the comparison model. Don't
 // reuse this chord for the extended egret; preserve the author's scale.
 const raw=pond.billWorld().distanceTo(pond.tailWorld());
 pond.root.scale.setScalar((2.10119737286*47/62)/raw);
 const left=foot(pond.root,solids,8.42,.30,-2.68,[vec(-.126,0,-.085),vec(.126,0,-.19)]);
 const right=foot(egret.root,solids,61.8,-1.98,2.57,[vec(-19,0,-18),vec(19,0,25)]);
 const look=watch(egret.root),takeoff=liftoff?bindEgretLiftoff(egret):undefined;
 const roots={pond:pond.root,duck:duck.rig,egret:egret.root};
 // Open only beyond the film gate. Keep this source of truth shared
 // with the 60 Hz admission check, including after distant reverse seeks.
 function active(t:number):Guest[]{
  const ids:Guest[]=[];
  if(t>=90&&t<=112)ids.push('pond');
  if(t>=AMBIENT[0]&&t<=AMBIENT[1])ids.push('duck');
  if(t>=272)ids.push('egret');
  return ids;
 }
 let lastReach=0;
 function posePond(t:number,visible:boolean){
  pond.root.visible=visible;
  if(!visible)return;
  const listen=earlyLook ? .28*beat(t,96.70,97.04,97.38,98.60) : 0;
  const reach=listen+.84*beat(t,102.26,102.94,104.63,106.36)+.114*beat(t,102.64,102.92,102.98,103.33);
  if(lastReach!==reach){pond.study(reach);lastReach=reach;}
 }
 function poseDuck(t:number,visible:boolean){
  duck.rig.visible=visible;
  const swim=visible?shelduckPose(t):undefined;
  if(swim)duck.apply(swim);wake.apply(swim);
 }
 function poseEgret(t:number,visible:boolean,fly=false,corrected=true,ventral=false,settle=false){
  egret.root.visible=visible;
  const flight=takeoff?.pose(t,visible&&fly,corrected,ventral,settle);
  if(visible&&!flight?.active)look(t,flight?.reset);
  return {flying:!!flight?.active,contact:flight?.active?egretMotion(t).contact:1};
 }
 function pose(t:number,enabled:boolean,fly=false,corrected=true,ventral=false,settle=false){
  const on=enabled?active(t):[];
  posePond(t,on.includes('pond'));poseDuck(t,on.includes('duck'));
  return poseEgret(t,on.includes('egret'),fly,corrected,ventral,settle);
 }
 const bill=egret.root.getObjectByName('Closed bill · non-breeding plumage')!;
 const landings={left,right};
 const features=()=>({
  pond:[pond.skull.getWorldPosition(vec()),pond.billWorld(),pond.tailWorld()],
  egret:[bill.localToWorld(vec(0,533,126)),bill.localToWorld(vec(0,516.53,203.8)),egret.root.localToWorld(vec(0,257,-5))],
  duck:[duck.skull.getWorldPosition(vec()),duck.rig.localToWorld(vec(0,.15,-1.224))]
 });
 return {pose,posePond,poseDuck,poseEgret,roots,features,landings,active,takeoff:takeoff?.audits,touches:takeoff?.touches};
}
