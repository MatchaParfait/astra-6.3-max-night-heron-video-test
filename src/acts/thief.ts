import * as T from 'three';
import type {makeHeron} from '../bird';
import {beat,ease,type Pose} from '../pose';

type Bird = ReturnType<typeof makeHeron>;
const Y = new T.Vector3(0,1,0);
const HOLD_AT = 12.01;
export const ACT5_HOLD = [HOLD_AT,12.33] as const;

// Distances are in world units along the bird's locked heading. Advance is
// paired with explicit per-foot swing windows, not the rig's looping walk.
export function act5Gait(t:number) {
 const left1=ease(t,11.17,11.60);
 const right1=.58*ease(t,11.60,HOLD_AT)+.42*ease(t,12.33,12.65);
 const left2=ease(t,12.65,12.92);
 const right2=ease(t,12.92,13.23);
 const lift=(u:number)=>4*u*(1-u);
 const leftSwing=t<11.6?left1:left2;
 const rightSwing=t<12.65?right1:right2;
 return {
  travel:.115*left1+.170*right1+.170*left2+.190*right2,
  left:.305*left1+.330*left2,
  right:.395*right1+.255*right2,
  leftLift:.105*lift(leftSwing),rightLift:.108*lift(rightSwing),
 };
}

export function act5(t:number):Pose {
 const gait=act5Gait(t);
 const stopped=beat(t,11.91,12.08,12.31,12.52);
 const eyes=beat(t,11.93,12.01,12.29,12.42);
 const hurry=ease(t,12.31,12.63);
 const swing=gait.leftLift+gait.rightLift;
 return {
  // Complete pose rather than offsets: at rest it matches the approved perch.
  upright:.075+.11*stopped-.035*hurry,
  neck:.109+.027*stopped+.100*hurry+.14*swing,
  pitch:.06-.056*stopped+.095*hurry-.20*swing,
  yaw:-.43*stopped+.07*hurry,
  pupil:-.87*eyes+.31*hurry,
  blink:beat(t,12.24,12.27,12.29,12.32),
  tilt:-.113*stopped+.12*(gait.leftLift-gait.rightLift),
  body:.098*swing-.010*stopped,
  puff:.075*stopped,gape:.17,fish:1,travel:gait.travel,
 };
}

type Leg={upper:T.Mesh,shin:T.Mesh,ankle:T.Mesh,foot:T.Group};
type Details={legs:Leg[],fish:T.Group};
const details=new WeakMap<Bird,Details>();
function getDetails(bird:Bird):Details {
 const cached=details.get(bird);
 if(cached)return cached;
 // Use the existing rig's two foot groups and the immediately preceding
 // upper link, shin and ankle; leave the common model unchanged.
 const ground=bird.head.parent!;
 const legs=ground.children.flatMap((node,i):Leg[]=>{
  if(!(node instanceof T.Group)||node.children.length!==8||Math.abs(node.scale.x)!==1||
     node.children.some(part=>!(part instanceof T.Mesh)))return [];
  const [upper,shin,ankle]=ground.children.slice(i-3,i);
  if(!(upper instanceof T.Mesh)||!(shin instanceof T.Mesh)||!(ankle instanceof T.Mesh))return [];
  return [{upper,shin,ankle,foot:node}];
 }).sort((a,b)=>a.foot.scale.x-b.foot.scale.x);
 const fish=bird.head.children.find((node):node is T.Group=>node instanceof T.Group&&
   node.children.length===5&&Math.abs(node.position.z-.55)<.001);
 if(legs.length!==2||!fish)throw new Error('#5 action needs the locked natural heron rig');
 const result={legs,fish};details.set(bird,result);return result;
}
function link(mesh:T.Mesh,from:T.Vector3,to:T.Vector3){
 const delta=to.clone().sub(from);
 mesh.position.copy(from);mesh.scale.y=delta.length();
 mesh.quaternion.setFromUnitVectors(Y,delta.normalize());
}

export function applyAct5(bird:Bird,actionTime:number,realTime:number,
 overlay?:(index:number,base:Pose,t:number)=>Pose) {
 const {legs,fish}=getDetails(bird);
 const base=act5(actionTime),gait=act5Gait(actionTime);
 // Optional story accents must precede both leg solving and the fish grip.
 bird.pose(overlay ? overlay(4,base,realTime) : base,realTime);
 legs.forEach(({upper,shin,ankle,foot},i)=>{
  const hip=Y.clone().multiplyScalar(upper.scale.y).applyQuaternion(upper.quaternion).add(upper.position);
  const shift=((i===0?gait.left:gait.right)-gait.travel)/bird.root.scale.y;
  const lift=(i===0?gait.leftLift:gait.rightLift)/bird.root.scale.y;
  const target=foot.position.clone().add(new T.Vector3(0,lift,shift));
  const bend=ankle.position.clone().add(new T.Vector3(0,.59*lift,.55*shift));
  link(upper,bend,hip);link(shin,target,bend);
  foot.position.copy(target);ankle.position.copy(bend);
 });
 // Wobble around a stationary grip inside the mandibles, not around the
 // object's origin, so the fish never detaches when its tail swings.
 const sway=(gait.leftLift-gait.rightLift)*.7;
 // Angle the silver flank toward the river-side camera; the distal end
 // hangs below the dark bill instead of being lost edge-on behind it.
 fish.rotation.set(.09+sway,3.84,-.54+.09*Math.sin(actionTime*4.9)+sway);
 const pinch=new T.Vector3(.025,-.034,0).applyEuler(fish.rotation);
 fish.position.set(0,-.122,.578).sub(pinch);
}
