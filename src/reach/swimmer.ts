import * as T from 'three';
import {makeDetailedHeron} from '../bird';
import {createCrownBreeze} from '../feature/crown-breeze';
import {kickAt,swimMotion,SWIM_SPAN} from './swim-path';
import type {makeSwimWake} from './swim-wake';

const v=()=>new T.Vector3(),up=new T.Vector3(0,1,0);
type Adult=ReturnType<typeof makeDetailedHeron>;

/** Fold the existing long legs back under the bird instead of hanging
 * vertically like the standing pose. The toes trail on the recovery. */
function swimmingFeet(rig:Adult){
 const parts=rig.head.parent!.children;
 const legs=parts.flatMap((foot,i)=>{
  if(!(foot instanceof T.Group)||foot.children.length!==8)return [];
  const [upper,shin,ankle]=parts.slice(i-3,i);
  if(!(upper instanceof T.Mesh&&shin instanceof T.Mesh&&ankle instanceof T.Mesh))return [];
  return [{side:foot.scale.x,upper,shin,ankle,foot}];
 });
 if(legs.length!==2)throw Error('Expected two adult legs for the swimming action');
 const segment=v(),hip=v();
 function pull(t:number){
  for(const {side,upper,shin,ankle,foot} of legs){
   const {press,fold}=kickAt(t,side);
   hip.copy(up).applyQuaternion(upper.quaternion).multiplyScalar(upper.scale.y).add(upper.position);
   const a=.89+.13*press-.02*fold,b=.15+.46*press+.16*fold;
   segment.set(-side*.062,Math.cos(a),Math.sin(a)).normalize();
   upper.quaternion.setFromUnitVectors(up,segment);
   upper.position.copy(hip).addScaledVector(segment,-upper.scale.y);
   ankle.position.copy(upper.position);
   segment.set(-side*(.083+.075*press),Math.cos(b),Math.sin(b)).normalize();
   shin.quaternion.setFromUnitVectors(up,segment);
   shin.position.copy(upper.position).addScaledVector(segment,-shin.scale.y);
   foot.position.copy(shin.position);
   foot.rotation.set(-.13+.49*press+2.10*fold,side*(.10+.26*press),side*.37*fold);
  }
 }
 return {pull,legs};
}

export function createReachSwimmer(scene:T.Scene,wake:ReturnType<typeof makeSwimWake>,finishAdult?:(root:T.Object3D)=>void){
 const bird=makeDetailedHeron(scene,v(),0,1.01,1);
 bird.root.name='2 独弯（空弯浮游）';
 finishAdult?.(bird.root);
 bird.root.visible=false;
 bird.root.traverse(o=>{
  if(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial)o.castShadow=o.receiveShadow=true;
 });
 const feet=swimmingFeet(bird),breeze=createCrownBreeze([bird]);
 function apply(t:number,enabled=true,wind=1){
  bird.root.visible=enabled&&t>=SWIM_SPAN[0]&&t<=SWIM_SPAN[1];
  if(!bird.root.visible){wake.apply();return;}
  const p=swimMotion(t);
  breeze.restore();
  bird.anchor.set(p.x,p.y,p.z);
  bird.root.rotation.set(p.pitch,p.yaw,p.roll,'YXZ');
  bird.pose(p.pose,t);
  feet.pull(t);
  breeze.apply(t,wind);
  wake.apply(p);
 }
 return {bird,apply,legs:feet.legs};
}
