import * as T from 'three';
import {makeHeron,makeDetailedHeron} from '../bird';
import {makeYoungHeron} from '../young-heron';
import {act4} from '../acts/startle';
import {applyAct5} from '../acts/thief';
import {beat,clamp,ease,type Pose} from '../pose';
import {track,WING_CUE as BASE_WING_CUE,type TrackKnot} from '../feature/route';
import {createAdultStalk,FEATURE_ADULT_CLOSE_STALK} from '../feature/adult-stalk';
import {createAdultDance,FEATURE_ADULT_DANCE} from '../feature/adult-dance';
import {applyClosePose,closeBridgePhysics,closeWingPose} from '../feature/wing-close';
import {finishCaughtFish} from '../feature/fish-finish';
import {REACH_DARK,REACH_FLIGHT,REACH_MARK,REACH_YOUNG,WING_CUE} from './route';
import {makeReachKnock} from './bridge-cue';
import {createJuvenileShore} from './juvenile-shore';
import {createJuvenileForward,JUVENILE_FORWARD as LATE_YOUNG} from './juvenile-forward';
import {createReferenceWalk,juvenileShoulderSetback} from './juvenile-reference-walk';
import {installJuvenileLegCoupling} from './juvenile-leg-coupling';
import {filmWaiting} from './film-waiting';
import {feelForWater} from './shoal-accent';
import {fishingPose,type CatchCue} from './shoal-catch-a';
import {followJuvenile,isEyeline} from './heart-eyeline';
import {softenGularTurn} from './heart-collar';
import {makeHookRelease} from './hook-release';
import {installOrbitLook} from './hook-orbit';

export type ReachPerformance={readonly catchA?:CatchCue;readonly waiting?:boolean;readonly shoal?:boolean;readonly heart?:boolean;readonly hook?:boolean;readonly juvenile?:boolean;readonly juvenileForward?:boolean;readonly juvenileReference?:boolean;readonly juvenileLegCoupling?:boolean;readonly juvenileSteadyHead?:boolean;readonly juvenileShoulder?:boolean;readonly juvenileGazeCarried?:boolean};
export type ReachLeadFocus={head:T.Vector3;target:T.Vector3;heading:number;scale:number};

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
type Bird=ReturnType<typeof makeHeron>;
type Height=(x:number,z:number)=>number;
const up=V(0,1,0);
const xz=(a:T.Vector3,b:T.Vector3)=>Math.hypot(a.x-b.x,a.z-b.z);
const heading=(a:T.Vector3,b:T.Vector3)=>Math.atan2(b.x-a.x,b.z-a.z);
function bones(o:Bird){
 const parts=o.head.parent!.children;
 return parts.flatMap((h,i)=>{
  if(!(h instanceof T.Group)||h.children.length!==8||Math.abs(h.scale.x)!==1)return [];
  const [f,s,a]=parts.slice(i-3,i);
  return f instanceof T.Mesh&&s instanceof T.Mesh&&a instanceof T.Mesh?[{f,s,a,foot:h}]:[];
 }).sort((a,b)=>a.foot.scale.x-b.foot.scale.x);
}
function link(m:T.Mesh,a:T.Vector3,b:T.Vector3){
 const d=b.clone().sub(a);m.position.copy(a);m.scale.y=d.length();m.quaternion.setFromUnitVectors(up,d.normalize());
}

// Blocking transit only. Holds toes at sampled world contacts during the
// stance. No expressive stalk/dance is implied by this positional rig.
function traverse(rig:Bird,rows:readonly TrackKnot[],feetAt:Height,initial:number,stride=.30){
 const leg=bones(rig),first=rows[0][0],end=rows[rows.length-1][0],total=Math.ceil((end-first)*10);
 const stamps:T.Vector3[]=[],offsets:number[]=[];
 let distance=0;
 function resolve(x:number,y:number,z:number){
  const h=feetAt(x,z);return Number.isFinite(h)?h:y;
 }
 for(let i=0;i<=total;i++){
  const [x,y,z]=track(rows,first+i/10),point=V(x,resolve(x,y,z),z);
  if(i)distance+=xz(point,stamps[i-1]);stamps.push(point);offsets.push(distance);
 }
 function pointAt(d:number){
  const target=clamp(d,0,distance);
  let lo=0,hi=stamps.length-1;
  while(hi-lo>1){const m=(lo+hi)>>1;if(offsets[m]<target)lo=m;else hi=m;}
  const w=offsets[hi]-offsets[lo];
  return stamps[lo].clone().lerp(stamps[hi],w>1e-7?(target-offsets[lo])/w:0);
 }
 const contacts=new Map<string,{p:T.Vector3,yaw:number}>();
 function contact(i:number,k:number){
  const key=i+':'+k,v=contacts.get(key);if(v)return v;
  const d=(2*k+i)*stride,p=pointAt(d);
  const face=d<.02?initial:heading(pointAt(d-.28),pointAt(d+.28));
  const side=i===0?-1:1,width=rig.root.scale.y*.135;
  p.add(V(Math.cos(face)*side*width,0,-Math.sin(face)*side*width));
  p.y=resolve(p.x,p.y,p.z)+.021*rig.root.scale.y;
  const r={p,yaw:face+side*.105};contacts.set(key,r);return r;
 }
 function index(t:number){return clamp((t-first)*10,0,stamps.length-1);}
 function at(t:number){
  const q=index(t),i=Math.floor(q),j=Math.min(i+1,stamps.length-1),u=q-i;
  return {p:stamps[i].clone().lerp(stamps[j],u),s:offsets[i]+u*(offsets[j]-offsets[i])};
 }
 const facing=(s:number)=>s<.025?initial:heading(pointAt(s-.23),pointAt(s+.23));
 const apply=(t:number,p:Pose)=>{
  const status=at(t),d=status.s;
  const g=1-ease(xz(at(t-.18).p,at(t+.18).p),0,.04);
  const yaw=facing(d);
  rig.anchor.copy(status.p);rig.root.rotation.y=yaw;
  const shape={...p,travel:0,body:(p.body??0)+.014*Math.cos(d*9)*(1-g)};
  rig.pose(shape,t);
  rig.root.updateMatrixWorld(true);
  leg.forEach((o,i)=>{
   const turn=(d/stride+1-i)/2,k=Math.floor(turn),part=turn-k,w=ease(part,.54,1);
   const a=contact(i,k),b=contact(i,k+1);
   const target=a.p.clone().lerp(b.p,w);
   if(w>0&&w<1)target.y=Math.max(target.y,resolve(target.x,target.y,target.z)+.015)+Math.sin(Math.PI*w)*.067*(1-g);
   const q=rig.root.worldToLocal(target),was=o.foot.position.clone();
   const hip=up.clone().multiplyScalar(o.f.scale.y).applyQuaternion(o.f.quaternion).add(o.f.position);
   const knee=o.a.position.clone().addScaledVector(q.clone().sub(was),.55);
   link(o.f,knee,hip);link(o.s,q,knee);o.a.position.copy(knee);o.foot.position.copy(q);
   o.foot.rotation.set(.09*Math.sin(Math.PI*w)*(1-g),a.yaw+Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw))*w-yaw,0,'XYZ');
  });
  return shape;
 };
 return Object.assign(apply,{route:{stride,at,pointAt,facing,contact}});
}

export function frameReachCast(scene:T.Scene,ground:Height,footing:Height,acting=false,finishAdult?:(root:T.Object3D)=>void,
 performance?:ReachPerformance){
 const perform=acting?performance:undefined;
 const waiting=(site:Parameters<typeof filmWaiting>[0],t:number,p:Pose)=>perform?.waiting?filmWaiting(site,t,p):p;
 const factory=acting?makeDetailedHeron:makeHeron;
 const make=(name:string,xyz:readonly [number,number,number],yaw:number,size:number,id:number)=>{
  const temp=ground(xyz[0],xyz[2]),p=V(xyz[0],Number.isFinite(temp)&&temp>0?temp:xyz[1],xyz[2]);
  const rig=factory(scene,p,yaw,size,id);rig.root.name=name;
  if(acting)finishAdult?.(rig.root);
  return rig;
 };
 const first=make('1 双白',REACH_MARK.willow,2.86,1.04,0);
 const fourth=make(acting?'4 三梳（慢放 B）':'4 三梳（空间站位）',REACH_MARK.bridgeWing,.39,1,3);
 const fifth=make('5 回钩',REACH_MARK.coveFish,-Math.PI/2,.96,4);
 const adult=make(acting?'3 心形（低伏走、原速短舞）':'3 心形（空间走位）',REACH_MARK.adultStart,1.78,.98,2);
 const young=makeYoungHeron(scene,V(...REACH_MARK.youngStart),1.73,.935);
 young.root.name='褐羽（孤浅滩初见，北岸两次接力）';
 const relaxedYoungFeet=bones(young).map(({foot})=>({foot,rest:foot.quaternion.clone()}));
 const poseYoungRelaxed=(p:Pose,t:number)=>{
  young.pose(p,t);
  // The later grounded solver controls foot orientation; the shoal and
  // flight use the rig's neutral toe angles, regardless of seek history.
  for(const {foot,rest} of relaxedYoungFeet)foot.quaternion.copy(rest);
 };
 for(const rig of [first,fourth,fifth,adult,young])rig.root.traverse(o=>{
  if(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial){o.castShadow=true;o.receiveShadow=true;}
 });
 // This is the same immature bird in all three encounters. On the shoal
 // it only tests a moving water line, rather than replaying Darter's lunge.
 const shoal=V(...REACH_MARK.youngWest),north=V(...REACH_MARK.youngStart);
 shoal.y=ground(shoal.x,shoal.z);north.y=footing(north.x,north.z);
 const shoalYaw=.97,tapAt=52.10;
 const flight=new T.CatmullRomCurve3([shoal,...REACH_FLIGHT.way.map(p=>V(...p)),north]);
 const {from:takeoff,to:land}=REACH_FLIGHT,mat=new T.MeshBasicMaterial({color:0xabbeca,transparent:true,
  opacity:0,depthWrite:false,side:T.DoubleSide});
 const rings=Array.from({length:2},()=>{
  const ring=new T.Mesh(new T.RingGeometry(.936,1,36),mat.clone());
  ring.rotation.x=-Math.PI/2;ring.visible=false;scene.add(ring);return ring;
 });
 const tapP={neck:.87,upright:.01,body:-.012,pitch:.9};
 young.anchor.copy(shoal);young.root.rotation.y=shoalYaw;
 // Calibrate the settled feet at the surveyed height, changing only beak
 // pitch so the closed bill just meets the surface at the cue.
 let lo=.64,hi=1.12;
 for(let k=0;k<24;k++){
  tapP.pitch=(lo+hi)/2;young.pose(tapP,tapAt);
  if(young.billWorld().y>.008)lo=tapP.pitch;else hi=tapP.pitch;
 }
 young.pose(tapP,tapAt);
 const contact=young.billWorld();
 const fry=perform?.catchA?.mount(scene,young,tapP);
 function juvenileOnShoal(t:number){
  const inspecting=beat(t,45.62,48.22,49.08,51.68),tip=beat(t,49.12,52.10,52.18,52.76);
  const dismiss=beat(t,52.8,53.38,54.12,55.94),ready=ease(t,takeoff-.68,takeoff);
  young.anchor.copy(shoal);young.root.rotation.y=shoalYaw;
  const blend=(a:number,b:number)=>a+(b-a)*tip;
  const original:Pose={neck:blend(.085+.24*inspecting+.034*dismiss,tapP.neck),
   upright:blend(.45-.20*ready,tapP.upright),pitch:blend(.09+.26*inspecting-.07*dismiss,tapP.pitch),
   body:blend(-.043*ready,tapP.body),yaw:.22*dismiss+.22*ready,pupil:.57*inspecting-.27*dismiss,
   blink:beat(t,52.82,52.90,52.92,52.98),puff:.018*Math.sin(t*1.42)};
  // One owner per window. Listening has already ended before the water accent starts.
  const pose=perform?.shoal&&t>49.08&&t<53.02?feelForWater(t,original,tapP):waiting('shoal',t,original);
  poseYoungRelaxed(perform?.catchA?.enabled?fishingPose(t,pose,tapP,perform.catchA.trial):pose,t);
 }
 function juvenileCrosses(t:number){
  const q=(t-takeoff)/(land-takeoff),u=ease(q,0,1);
  const place=flight.getPointAt(u),move=flight.getTangentAt(u);
  const flightYaw=Math.atan2(move.x,move.z),turnIn=ease(q,0,.11),touch=ease(q,.85,1);
  const yaw=shoalYaw+Math.atan2(Math.sin(flightYaw-shoalYaw),Math.cos(flightYaw-shoalYaw))*turnIn;
  const envelope=beat(q,0,.14,.83,1),wing=beat(q,0,.12,.71,.91)+.19*beat(q,.905,.95,.96,1);
  young.anchor.copy(place);young.root.rotation.y=yaw+Math.atan2(Math.sin(1.48-yaw),Math.cos(1.48-yaw))*touch;
  poseYoungRelaxed({neck:.085+.34*envelope,pitch:.09-.24*envelope*move.y,body:-.043*(1-ease(q,0,.16)),
   upright:.25-.22*envelope+.29*touch,wings:wing*(.67+.24*Math.sin(q*63)),
   pupil:.23*Math.sin(q*13),yaw:.22*(1-turnIn)},t);
 }
 const movingAdult=traverse(adult,REACH_DARK,footing,1.74,.31);
 const movingYoung=traverse(young,REACH_YOUNG,footing,1.48,.27);
 function youngTransitPose(t:number){
  const bend=beat(t,182.2,185.5,188.19,192.4);
  const test=beat(t,239.05,240.18,241.70,243.09);
  return {neck:.08+.21*bend+.12*test,upright:.54-.20*bend,pitch:.14+.25*bend+.1*test,
   blink:.98*beat(t,195.91,195.96,196.02,196.13),puff:.012*Math.sin(t*1.55)};
 }
 // The exact D short sample: all three switches together. The solver gates
 // the pose and light gait to 190.60–197.00; leave other routes and step locks to R3.3.
 const useJuvenileD=()=>perform?.juvenile===true;
 const juvenileShore=acting?createJuvenileShore(young,footing,t=>movingYoung(t,youngTransitPose(t)),youngTransitPose,
  ()=>[adult.root.position.x,adult.root.position.z],useJuvenileD,useJuvenileD,useJuvenileD):null;
 const juvenileForward=perform?createJuvenileForward(young,footing,movingYoung.route,movingYoung):null;
 let juvenileReference:ReturnType<typeof createReferenceWalk>|undefined;
 let juvenileSkin:ReturnType<typeof installJuvenileLegCoupling>|undefined;
 const fishGroup=fifth.head.children.find(o=>o instanceof T.Group&&o.children.length===5);
 if(acting&&fishGroup instanceof T.Group)finishCaughtFish(fishGroup,{silverReturn:1.62});
 const releaseHook=perform?.hook?makeHookRelease(fifth):undefined;
 if(perform?.hook)installOrbitLook(fifth,()=>true);
 // The same stalk solver owns both feet. During just one pre-stalk cue, use
 // a pose proxy so gaze can follow the already-posed juvenile without
 // taking a second ownership of the torso or using the moving camera as target.
 let gazePose:Pose|undefined;
 const entranceRig=perform?.heart?{...adult,pose:(p:Pose,t:number)=>adult.pose(gazePose??p,t)}:adult;
 const adultEntrance=acting?createAdultStalk(entranceRig,footing,{
  ...FEATURE_ADULT_CLOSE_STALK,
  beats:[...FEATURE_ADULT_CLOSE_STALK.beats,
   {from:222.8,to:229.6,end:[29.08,-10.35],look:-1},
   {from:230.25,to:234.2,end:[31.91,-10.79],look:1},
   {from:234.55,to:241.0,end:[34.5,-11.1]},
  ],
 }):null;
 const dance=adultEntrance?createAdultDance(adult,footing,{
  ...FEATURE_ADULT_DANCE,heading:adultEntrance.sample(254.8).heading,
  entry:adultEntrance.sample(254.8),withBlur:true,
 }):null;
 const exitAt=dance?.endAt??259.2,exitDance=dance?.sample(exitAt);
 const adultExit=exitDance?createAdultStalk(adult,footing,{
  start:[exitDance.root.x,exitDance.root.z],entry:exitDance,
  beats:[{from:261.10,to:268,end:[35.61,-11.38],look:1},{from:269,to:280,end:[36.10,-11.68]}],
 }):null;
 const cue=makeReachKnock(scene,ground);
 const sites=[first,adult,fourth,fifth,young];
 function poseWillow(t:number){
  first.pose(waiting('willow',t,{upright:.83,neck:.020,pitch:.12,pupil:.68*beat(t,21.5,22.2,24.3,25.9),
   blink:.91*beat(t,26.38,26.53,26.58,26.65),puff:.035+.013*Math.sin(t*1.37)}),t);
 }
 function poseTapRings(t:number){
  rings.forEach((r,i)=>{
   const elapsed=t-tapAt-i*.115,b=clamp(elapsed/.86);
   r.visible=!perform?.catchA?.enabled&&elapsed>0&&elapsed<.86;
   r.material.opacity=.49*(1-b)**1.7*ease(elapsed,0,.055);
   r.position.set(contact.x,.006+i*.001,contact.z);
   r.scale.setScalar(.045+.59*b);
  });
 }
 function poseBridge(t:number){
  const local=t-WING_CUE;
  // A validated old pose is used as a sizing stand-in. It is not executed
  // as the requested stand-up slow-motion replacement in this route proof.
  if(acting){
   const p=closeBridgePhysics(BASE_WING_CUE+local),shape=closeWingPose(p);
   fourth.pose(waiting('pier',t,shape),t);applyClosePose(fourth,p,shape.hop??0);cue.at(p);
  }else{
   fourth.pose({...act4(8.18),neck:.065+.06*beat(local,-1.8,-.8,-.34,0),
    pupil:.62*beat(local,-.36,-.20,.02,.48),puff:.027*Math.sin(t*1.9)},t);
   cue.at(-5);
  }
 }
 function poseHook(t:number){
  const aim=track([[0,11.0],[146,11.04],[153,11.13],[157,11.16],[162,11.31],[166,11.82],[171,12.02],[173.05,12.23],[175.4,12.33],[178.0,12.65],[181.1,12.92],[184.0,13.23],[286,13.46]],t)[0];
  applyAct5(fifth,aim,t,(_i,p)=>({...p,pupil:(p.pupil??0)+.46*beat(t,160.3,160.8,161.4,162.2),
   blink:Math.max(p.blink??0,.93*beat(t,178.83,178.91,178.96,179.03)),
   neck:(p.neck??0)-.039*beat(t,183.1,184.15,186.2,187.5),
  }));
  // Match the short sample's order: orbit eye/head above the original fish/leg
  // solver, then the non-overlapping shoulder surface after it. The controller
  // resets its wing mirrors on every seek, including outside its active window.
  releaseHook?.(t,true);
 }
 function poseAdult(t:number){
  // Show occupied staging locations and directional escort only. Adult
  // stalking folds and dance will be replaced with the independent module.
  if(adultEntrance&&dance&&adultExit){
   if(t<FEATURE_ADULT_DANCE.at){
    dance.hideBlur();adultEntrance.apply(t);
   }else if(t<exitAt){
    dance.apply(t);
   }else{
    dance.hideBlur();adultExit.apply(t);
   }
  }else movingAdult(t,{neck:.06,pitch:.15,upright:.68,
   pupil:.50*beat(t,192.65,195.1,198.09,201.8),puff:.015*Math.sin(t*1.73)});
 }
 function poseYoung(t:number){
  poseTapRings(t);
  if(t<=takeoff){juvenileShore?.reset();juvenileOnShoal(t);}
  else if(t<land){juvenileShore?.reset();juvenileCrosses(t);}
  else if(!juvenileShore?.apply(t)){
   const shape=youngTransitPose(t);
   if(perform?.juvenileReference){
    juvenileReference??=createReferenceWalk(young,footing,movingYoung.route,movingYoung);
    if(!juvenileReference.apply(t,shape,perform.juvenileSteadyHead,perform.juvenileShoulder,perform.juvenileGazeCarried))movingYoung(t,shape);
   }else if(!perform?.juvenileForward||!juvenileForward?.apply(t,shape))movingYoung(t,shape);
  }
  const legFix=!!perform?.juvenileLegCoupling&&t>LATE_YOUNG.enter&&t<LATE_YOUNG.exit;
  if(legFix)juvenileSkin??=installJuvenileLegCoupling(young);
  juvenileSkin?.apply(legFix,perform?.juvenileShoulder?juvenileShoulderSetback(t):0);
  fry?.apply(t,!!perform?.catchA?.enabled);
 }
 function poseHeart(t:number,observed?:T.Vector3){
  if(adultEntrance&&perform?.heart&&isEyeline(t)){
   const base=adultEntrance.sample(t);
   const focus={head:adult.head.getWorldPosition(V()),target:observed??young.head.getWorldPosition(V()),
     heading:base.heading,scale:adult.root.scale.y};
   gazePose=followJuvenile(t,base.pose,focus);
   try{adultEntrance.apply(t);}finally{gazePose=undefined;}
   softenGularTurn(adult);
  }
 }
 // The director drives a common source clock; the explorer can pose any
 // one rig without writing (or clearing the effects of) its neighbours.
 const rigById={willow:first,bridge:fourth,hook:fifth,adult,juvenile:young};
 const poseRig={willow:poseWillow,bridge:poseBridge,hook:poseHook,
  adult:(t:number,target?:T.Vector3)=>{poseAdult(t);poseHeart(t,target);},juvenile:poseYoung};
 function pose(t:number){
  poseWillow(t);poseBridge(t);poseHook(t);poseAdult(t);poseYoung(t);poseHeart(t);
 }
 return {sites,rigById,poseRig,pose,contact,fry,bridgeCue:cue,physicalTime:(t:number)=>acting?WING_CUE+closeBridgePhysics(BASE_WING_CUE+t-WING_CUE):t};
}
