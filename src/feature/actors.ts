import * as T from 'three';
import {makeHeron,makeDetailedHeron} from '../bird';
import {makeYoungHeron} from '../young-heron';
import {act2} from '../acts/dart';
import {wingPose,applyWingShake} from './wing-shake';
import {act5,applyAct5} from '../acts/thief';
import {CREST_GROUP} from '../crests-final';
import {beat,clamp,ease,type Pose} from '../pose';
import {splash} from '../river';
import {FISH_WALK,FORK_DRIFT,YOUNG_PATH,YOUNG_FACING,type Waypoint} from './actor-paths';
import {STAGE,WING_CUE,pierPhysical,track,type Triplet} from './route';

type Bird=ReturnType<typeof makeHeron>;
type Ground=(x:number,z:number)=>number;
const briefBlink=(t:number,at:number)=>beat(t,at,at+.045,at+.082,at+.145);
const offbeats=[
 [21.8,31.21,77.34,117.55,146.80,186.27,220.88],
 [29.24,55.06,104.54,148.84,179.22,208.83],
 [64.03,93.97,108.48,124.94,154.33,181.79],
 [101.67,108.17,128.49,141.24,150.11,185.36,219.09],
 [102.68,130.34,137.42,147.63,163.82,188.04,218.32],
 [20.84,26.31,39.23,54.32,74.74,96.28,136.11,157.24,197.15,215.14],
];
function quiet(i:number,t:number,p:Pose,range=1):Pose{
 const s=Math.sin(t*(1.46+.075*i)+i*1.74),breath=Math.sin(t*(1.11+.053*i)+i*1.23);
 const blink=offbeats[i].reduce((n,at)=>Math.max(n,briefBlink(t,at)),0);
 return {...p,body:(p.body??0)+.007*breath*range,puff:(p.puff??0)+.018*s*range,
  blink:Math.max(p.blink??0,.92*blink*range)};
}
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const up=V(0,1,0);
const mix=T.MathUtils.lerp;
const lengthXZ=(a:T.Vector3,b:T.Vector3)=>Math.hypot(b.x-a.x,b.z-a.z);
const arc=(f:number,h:number)=>4*f*(1-f)*h;
function yawOf(p:T.Vector3,q:T.Vector3){return Math.atan2(q.x-p.x,q.z-p.z);}
function blendYaw(a:number,b:number,x:number){return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*x;}
const v=(p:Triplet)=>V(...p);
function bindShadow(rig:Bird){
 rig.root.traverse(o=>{if(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial){o.castShadow=true;o.receiveShadow=true;}});
}

type Leg={upper:T.Mesh,shin:T.Mesh,ankle:T.Mesh,foot:T.Group};
function footRig(rig:Bird){
 const parts=rig.head.parent!.children;
 const legs:Leg[]=parts.flatMap((o,i)=>{
  if(!(o instanceof T.Group)||o.children.length!==8||Math.abs(o.scale.x)!==1)return [];
  const [upper,shin,ankle]=parts.slice(i-3,i);
  return upper instanceof T.Mesh&&shin instanceof T.Mesh&&ankle instanceof T.Mesh?[{upper,shin,ankle,foot:o}]:[];
 }).sort((a,b)=>a.foot.scale.x-b.foot.scale.x);
 if(legs.length!==2)throw new Error('Foot IK needs a compatible night-heron rig');
 return legs;
}
function fit(o:T.Mesh,a:T.Vector3,b:T.Vector3){
 const e=b.clone().sub(a);o.position.copy(a);o.scale.y=e.length();o.quaternion.setFromUnitVectors(up,e.normalize());
}
function moveFoot(leg:Leg,to:T.Vector3,roll=0){
 const hip=up.clone().multiplyScalar(leg.upper.scale.y).applyQuaternion(leg.upper.quaternion).add(leg.upper.position);
 const delta=to.clone().sub(leg.foot.position);
 const joint=leg.ankle.position.clone().add(V(.49*delta.x,.59*delta.y,.55*delta.z));
 fit(leg.upper,joint,hip);fit(leg.shin,to,joint);leg.ankle.position.copy(joint);leg.foot.position.copy(to);
 leg.foot.rotation.x=roll;
}
function reachWing(rig:Bird,force:number){
 // The far wing stays collected while the visible wing carries the lean.
 // Called after rig.pose, which restores the original pivot on every seek.
 if(force<=0)return;
 rig.root.traverse(o=>{
  if(!(o instanceof T.Group)||o.children.length!==3||!(o.children[0] instanceof T.Mesh)||
    o.children[0].morphTargetInfluences?.length!==1||!(o.children[1] instanceof T.Mesh)||
    o.children[1].morphTargetInfluences?.length!==1||!(o.children[2] instanceof T.Mesh))return;
  const far=(o.parent?.scale.x??1)>0;
  o.rotateZ(far?-.12*force:.28*force);
  if(far){
   o.children[0].morphTargetInfluences[0]*=1-.56*force;
   o.children[1].morphTargetInfluences[0]*=1-.56*force;
   o.children[2].scale.multiplyScalar(1-.48*force);
  }
 });
}
function dampCrest(bird:Bird,phase:number,intensity:number){
 bird.head.getObjectByName(CREST_GROUP)?.children.forEach((o,i)=>{
  const d=phase-.04*i;
  o.rotation.z=d<0?0:intensity*Math.sin(d*22)*Math.exp(-6.5*d);
 });
}

// Integrate route length only once. Each stance target is then cached as an
// actual world point. Scrubbing never accumulates IK state.
function walk(rig:Bird,way:readonly Waypoint[],ground:Ground,initialYaw:number,spacing=.29,entry?:T.Vector3[]){
 const legs=footRig(rig),samples:{t:number,s:number,p:T.Vector3}[]=[];
 let dist=0;
 const initial=way[0][0],final=way[way.length-1][0];
 for(let i=0;i<=Math.round((final-initial)*6);i++){
  const t=initial+i/6;
  const [x,backup,z]=track(way,t);
  const p=V(x,Math.max(0,ground(x,z)??backup),z);
  if(i>0)dist+=lengthXZ(samples[i-1].p,p);
  samples.push({t,s:dist,p});
 }
 function atDistance(s:number){
  const d=clamp(s,0,dist);
  let a=0,b=samples.length-1;
  while(b-a>1){const m=(a+b)>>1;if(samples[m].s<d)a=m;else b=m;}
  const left=samples[a],right=samples[b],w=right.s-left.s;
  return left.p.clone().lerp(right.p,w>1e-7?(d-left.s)/w:0);
 }
 function heading(s:number){return yawOf(atDistance(s-.12),atDistance(s+.12));}
 const footCache=new Map<string,{point:T.Vector3,yaw:number}>();
 function mark(i:number,k:number){
  const key=i+':'+k,old=footCache.get(key);if(old)return old;
  if(k===0&&entry)return {point:entry[i].clone(),yaw:initialYaw+(i===0?-.105:.105)};
  const d=(k*2+i)*spacing,point=atDistance(d);
  const angle=d<.10?initialYaw:heading(d);
  const sign=i===0?-1:1;
  point.x+=Math.cos(angle)*sign*.135*rig.root.scale.y;
  point.z-=Math.sin(angle)*sign*.135*rig.root.scale.y;
  point.y=ground(point.x,point.z)+.021*rig.root.scale.y;
  const output={point,yaw:angle+sign*.105};
  footCache.set(key,output);return output;
 }
 function sample(t:number){
  const idx=clamp((t-initial)*6,0,samples.length-1);
  const a=Math.floor(idx),b=Math.min(a+1,samples.length-1),f=idx-a;
  const s=mix(samples[a].s,samples[b].s,f);
  const p=samples[a].p.clone().lerp(samples[b].p,f);
  return {p,s,heading:s<.10?initialYaw:heading(s)};
 }
 function draw(t:number,pose:Pose,lookYaw?:number){
  const q=sample(t),near=t<initial+2?ease(t,initial,initial+2):1;
  const defaultTurn=blendYaw(initialYaw,q.heading,near);
  const drift=lengthXZ(sample(t-.16).p,sample(t+.16).p);
  const active=ease(drift,.005,.037);
  rig.anchor.copy(q.p);rig.root.rotation.y=lookYaw??defaultTurn;
  // A small alternating pelvis transfer lives above planted, world-fixed toes.
  const sway=.032*Math.sin(Math.PI*q.s/spacing)*active;
  rig.anchor.x+=Math.cos(rig.root.rotation.y)*sway;
  rig.anchor.z-=Math.sin(rig.root.rotation.y)*sway;
  rig.pose({...pose,body:(pose.body??0)-.011*Math.abs(sway/.032),
   tilt:(pose.tilt??0)+.033*sway/.032},t);rig.root.updateMatrixWorld(true);
  for(let i=0;i<2;i++){
   const stride=(q.s/spacing+1-i)/2,k=Math.floor(stride),phase=stride-k;
   const f=ease(phase,.52,1),a=mark(i,k),b=mark(i,k+1);
   const p=a.point.clone().lerp(b.point,f).add(V(0,arc(f,.10)*active,0));
   if(f>0&&f<1)p.y=Math.max(p.y,ground(p.x,p.z)+.021*rig.root.scale.y);
   const leg=legs[i],local=rig.root.worldToLocal(p);
   if(pose.hop)local.y+=pose.hop*.15;
   moveFoot(leg,local,.22*arc(f,1)*active);
   leg.foot.rotation.y=blendYaw(a.yaw,b.yaw,f)-rig.root.rotation.y;
  }
  return q;
 }
 return {draw,sample};
}

const strikeClock=[
 [0,3.10],[27,3.32],[34,3.64],[39,4.04],[41.29,4.28],[41.79,4.435],
 [42,4.610],[42.145,4.673],[42.48,4.965],[43.20,5.18],[45.8,5.48],[49.05,5.91],[54,6.26],
] as const;
const fifthClock=[
 [0,11.0],[141,11.12],[145,11.16],[145.65,11.16],[148.0,11.60],[151.25,12.01],
 [152,12.08],[154.14,12.26],[154.65,12.33],[157.4,12.56],[159.9,12.87],[164,13.23],[171.85,13.58],
] as const;
// Invert the approved loft's bill-tip position; don't move water or props
// to hide an unreachable pose. These are the same analytic controls as bird.ts.
function reachProbe(root:T.Vector3,size:number,target:T.Vector3,base:Pose){
 const wantY=(target.y-root.y)/size,wantZ=lengthXZ(root,target)/size;
 const upright=base.upright??.20,body=base.body??0;
 let best={pitch:base.pitch??.26,n:base.neck??.18,loss:Number.MAX_VALUE};
 for(let i=0;i<=160;i++){
  const pitch=.18+(1.39-.18)*i/160,angle=pitch-.097*upright;
  const z0=.537-.361*upright-.149*Math.sin(angle)+.706*Math.cos(angle);
  const n=clamp((wantZ-z0)/.796);
  const y=1.146+body+.413*n-pitch*(.13+1.09*n)+.451*upright-.149*Math.cos(angle)-.706*Math.sin(angle);
  const z=z0+.796*n,loss=(wantY-y)**2+(wantZ-z)**2;
  if(loss<best.loss)best={pitch,n,loss};
 }
 return {pose:{...base,neck:best.n,pitch:best.pitch,yaw:0,tilt:0} satisfies Pose,direction:yawOf(root,target)};
}

function forkModel(scene:T.Scene,isY:boolean){
 const twig=new T.Group(),skin=new T.MeshStandardMaterial({color:isY?0x94714e:0x807360,roughness:.76});
 const rod=(a:T.Vector3,b:T.Vector3,fat:number,tip:number)=>{
  const u=b.clone().sub(a),m=new T.Mesh(new T.CylinderGeometry(tip,fat,u.length(),7),skin);
  m.position.copy(a).addScaledVector(u,.5);m.quaternion.setFromUnitVectors(up,u.normalize());
  m.castShadow=true;twig.add(m);
 };
 rod(V(-.177,-.003,.026),V(.075,.008,0),isY?.013:.017,.012);
 rod(V(.063,.008,0),V(.253,.011,-.082),.011,.004);
 if(isY)rod(V(.061,.008,0),V(.239,.015,.096),.009,.0035);
 twig.name=isY?'Y shaped twig':'Unforked stick';
 scene.add(twig);return twig;
}

function sprungReed(scene:T.Scene,ground:Ground){
 const root=V(4.58,Math.max(.005,ground(4.58,2.51)),2.51);
 const rest=V(4.49,root.y+.278,2.428);
 const [fx,fy,fz]=track(FORK_DRIFT,WING_CUE);
 const restrained=V(fx,fy+.012,fz);
 const palette=new T.MeshStandardMaterial({color:0x817944,roughness:.76});
 const stump=new T.Mesh(new T.CylinderGeometry(.058,.072,.25,9),new T.MeshStandardMaterial({color:0x5e4c3b,roughness:.83}));
 stump.position.set(4.48,root.y+.133,2.415);stump.rotation.z=-.05;stump.castShadow=true;stump.receiveShadow=true;scene.add(stump);
 const pieces=Array.from({length:6},(_,i)=>{
  const r=.011-.0013*i,n=new T.Mesh(new T.CylinderGeometry(Math.max(.002,r-.0015),r,1,6),palette);
  n.castShadow=true;scene.add(n);return n;
 });
 function draw(t:number){
  const p=pierPhysical(t);
  const flex=p<0?ease(p,-1.05,-.03):(Math.exp(-10*p)*Math.cos(39*p));
  // The constrained tip and the floating twig coincide at the cue; the
  // first rebound carries the same stem back to the nearby worn stub.
  const tip=rest.clone().lerp(restrained,flex);
  if(p<-.05||p>.34)tip.x+=.009*Math.sin(t*1.59)*Math.min(1,Math.abs(p)*1.48);
  function point(x:number){
   return root.clone().lerp(tip,x).add(V(.028*Math.sin(Math.PI*x),.141*Math.sin(Math.PI*x),.065*Math.sin(Math.PI*x)));
  }
  for(let i=0;i<pieces.length;i++){
   const a=point(i/pieces.length),b=point((i+1)/pieces.length),e=b.clone().sub(a),mesh=pieces[i];
   mesh.position.copy(a).lerp(b,.5);mesh.quaternion.setFromUnitVectors(up,e.normalize());mesh.scale.y=a.distanceTo(b)+.006;
  }
 }
 return draw;
}

export function makeFeatureActors(scene:T.Scene,ground:Ground,detail=true){
 const adult=detail?makeDetailedHeron:makeHeron;
 const first=adult(scene,v(STAGE.lookout),-.81,1.04,0);
 const second=adult(scene,v(STAGE.strike),.92,1.01,1);
 const third=adult(scene,v(STAGE.peeker),Math.PI/2,.98,2);
 const fourth=adult(scene,v(STAGE.wing),.39,1.00,3);
 const fifth=adult(scene,v(STAGE.fish),-Math.PI/2,.96,4);
 const young=makeYoungHeron(scene,V(-7.40,.20,2.22),1.14,.935);
 const cast=[first,second,third,fourth,fifth,young];
 cast.forEach(bindShadow);
 const peeker=footRig(third);
 applyAct5(fifth,13.58,172);fifth.root.updateMatrixWorld(true);
 const fifthFeet=footRig(fifth).map(l=>l.foot);
 const entry=fifthFeet.map(foot=>foot.getWorldPosition(V()));
 const balance=walk(fifth,FISH_WALK,ground,-Math.PI/2,.32,entry);
 const youngster=walk(young,YOUNG_PATH,ground,1.14,.27);

 // Protect actual geometry: no fixed estimate in the event origin.
 second.pose(act2(4.610),42);
 second.anchor.y-=second.billWorld().y;second.pose(act2(4.610),42);
 const strike=second.billWorld();
 const strikeFx=splash(scene,42,strike.clone().setY(.001),547,.92);
 const wake=splash(scene,20.10,V(-6.56,.001,3.23),274,.20);
 const secondRipple=splash(scene,146.30,V(4.26,.001,-2.73),591,.20);
 const fork=forkModel(scene,true),straight=forkModel(scene,false),reed=sprungReed(scene,ground);
 const drops=Array.from({length:5},(_,i)=>{
  const m=new T.Mesh(new T.SphereGeometry(.015+i*.0015,10,7),new T.MeshStandardMaterial({
   color:0xc0d4da,metalness:.32,roughness:.19,emissive:0x3d585e,emissiveIntensity:.16
  }));scene.add(m);return m;
 });

 function secondPose(t:number){
  const p=act2(track(strikeClock,t)[0]);
  p.gape=(p.gape??0)+.13*beat(t,43.4,43.57,43.76,44.02)+.15*beat(t,46.05,46.17,46.26,46.40);
  const still=1-beat(t,40.95,41.75,42.05,42.78);
  p.yaw=(p.yaw??0)+.22*beat(t,85.6,87.6,89.3,92.75)+.24*beat(t,118.1,118.59,120.7,124.80);
  p.neck=(p.neck??0)+.048*beat(t,117.4,118.0,121.3,125.0);
  p.pitch=(p.pitch??0)+.20*beat(t,159.14,161.36,162.9,166.1);
  second.pose(quiet(1,t,p,still),t);
 }
 const frozenFork=(t:number)=>{
  const clock=pierPhysical(t);
  const forced=t>WING_CUE&&t<120?WING_CUE+3.40*clamp(clock/1.08):t;
  const [x,y,z]=track(FORK_DRIFT,forced);
  const nudge=beat(t,20.12,20.54,21.02,22.41);
  return V(x+.074*nudge,y+.012,z+.088*nudge);
 };
 const grip2=()=>second.head.localToWorld(V(0,-.136,.676));
 const gripYoung=()=>young.head.localToWorld(V(0,-.149,.706));
 secondPose(49.05);
 const straightDrop=grip2();
 const straightWake=splash(scene,49.67,straightDrop.clone().add(V(.254,0,.20)).setY(.002),173,.127);
 const fifthGrip=fifth.head.children.find(o=>o instanceof T.Group&&o.children.length===5);
 function drawYoung(t:number){
  const low=beat(t,55.3,58.1,70.3,75.9),clock=pierPhysical(t);
  const impulse=beat(t,69.8,70.04,70.10,70.26);
  const probe=beat(t,173.8,176.08,179.5,183.9);
  const intro=beat(t,18.72,19.92,20.27,21.93);
  const pier=beat(t,114.10,116.14,116.84,117.64);
  const taking=beat(t,150.05,152.42,152.98,155.57);
  const go=youngster.sample(t),stride=youngster.sample(t+.18).s-youngster.sample(t-.18).s;
  let direction=track(YOUNG_FACING,t)[0];
  const reaches=intro+pier+taking;
  let p:Pose={neck:.07+.45*low+.16*probe,
   upright:.46-.36*low-.17*probe,pitch:.14+.26*low+.36*probe,
   body:-.059*low+.021*Math.sin(go.s*18.2)*ease(stride,.015,.07),
   puff:.015*Math.sin(t*1.9),hop:.073*impulse,
   wings:.14*impulse+.19*probe,blink:.92*beat(t,88.9,88.97,89.02,89.14),
   pupil:.52*taking-.59*beat(t,85.5,86.1,88.3,91)+.55*pier};
  if(reaches>0){
   const w=clamp(reaches),target=frozenFork(t);
   const tug=clock<0?0:.067*beat(clock,0,.092,.137,.296);
   target.y+=tug;
   const base:Pose={...p,upright:mix(p.upright??.46,.21,w),body:mix(p.body??0,-.054,w)};
   const reach=reachProbe(go.p,young.root.scale.y,target,base);
   direction=blendYaw(direction,reach.direction,w);
   p={...base,neck:mix(p.neck??0,reach.pose.neck??0,w),
      pitch:mix(p.pitch??0,reach.pose.pitch??0,w),
      tilt:mix(p.tilt??0,0,w),yaw:mix(p.yaw??0,0,w)};
  }
  youngster.draw(t,quiet(5,t,p,.75*(1-clamp(reaches))),direction);
  return direction;
 }
 const release=164.22,releaseYaw=drawYoung(release),releaseFrom=gripYoung();
 const releaseTo=releaseFrom.clone().add(V(.13*Math.sin(releaseYaw),0,.13*Math.cos(releaseYaw)));
 const releaseOK=ground(releaseTo.x,releaseTo.z)<.012;
 releaseTo.y=ground(releaseTo.x,releaseTo.z)+.023;
 const releaseWake=releaseOK?splash(scene,release+.56,releaseTo.clone().setY(.002),629,.095):()=>{};
 // Calibrate the few small wading ripples to actual visible toe placement,
 // not to a repeated water animation or the nominal center of the actor.
 const youngFeet=footRig(young).map(l=>l.foot);
 const wading:((t:number)=>void)[]=[];
 for(const [start,end] of [[59.75,62.59],[80.36,81.17],[104.9,107.22],[129.8,131.08],[143.45,145.01]]){
  let seen:undefined|{p:T.Vector3,t:number,lift:number};
  for(let t=start;t<=end;t+=.104){
   drawYoung(t);young.root.updateMatrixWorld(true);
   for(const foot of youngFeet){
    const p=foot.getWorldPosition(V());
    const h=ground(p.x,p.z);
    if(h>.022||p.y>.061)continue;
    if(!seen||p.y<seen.lift)seen={p,t,lift:p.y};
   }
  }
  if(seen)wading.push(splash(scene,seen.t,seen.p.clone().setY(.001),Math.round(start*12.1),.10));
 }

 function pose(t:number){
  const p1=ease(t,17,20);
  first.pose(quiet(0,t,{neck:.012+.095*p1,upright:.965-.38*p1,pitch:.132+.116*p1,body:-.035,
   pupil:-.12+.73*beat(t,16.60,17.20,18.24,19.02)+.45*beat(t,210,210.58,213.25,218.2),
   blink:.80*beat(t,12.2,12.34,12.45,12.62),puff:.055},.66),t);
  secondPose(t);
  const a=t-82,lower=ease(a,1.46,2.58),foot=ease(a,2.21,2.87),shift=ease(a,2.58,3.28),lean=ease(a,2.78,3.72);
  const catchEye=beat(a,4.74,5.02,5.065,5.32),recover=ease(a,5.06,5.28),settle=ease(a,5.13,5.54);
  const avoid=beat(a,5.25,5.63,11.2,16.8),peek=beat(a,6.90,7.12,7.89,8.36);
  const noticeNoise=beat(t,116.73,117.09,119.71,121.5);
  const preen=beat(t,156.44,160.74,202.67,212.34);
  third.pose(quiet(2,t,{travel:.12*shift,neck:.06+(.14*lower+.52*lean)*(1-recover)+.072*peek+.055*noticeNoise,
   upright:.58-.48*lower+.82*settle,pitch:.15+(.23*lower+.13*lean)*(1-recover)-.26*catchEye-.08*recover+.31*preen,
   yaw:-.09-.21*lean*(1-recover)+.54*catchEye-.83*avoid+.48*peek+.18*noticeNoise+.33*preen,
   pupil:.53*beat(a,.63,1.19,4.82,5.05)+.79*beat(a,4.69,4.90,5.27,5.6)-.72*avoid+.77*peek+.58*noticeNoise,
   body:-.044*lower-.048*lean+.09*settle-.066*preen,
   blink:.99*beat(a,5.61,5.66,5.69,5.77),puff:.061*settle},.88),t);
  peeker.forEach((leg,i)=>{
   moveFoot(leg,leg.foot.position.clone().add(V(0,i===0?arc(foot,.11):0,(i===0?.285*foot:0)-.12*shift)));
  });
  dampCrest(third,a-5.20,.20);

  const clock=pierPhysical(t);
  const flight=wingPose(clock);
  fourth.pose(quiet(3,t,{...flight,
   pupil:(flight.pupil??0)+.29*beat(t,146.1,146.6,147.2,148.5),
  },clock>=0&&clock<2?0:1),t);
  applyWingShake(fourth,clock);
  if(t<=172){
   fifth.anchor.copy(v(STAGE.fish));fifth.root.rotation.y=-Math.PI/2;
   // The dedicated walking solver writes foot Euler angles, unlike the
   // station pose. Reset them when seeking back from the walk into the cove.
   for(const foot of fifthFeet)foot.rotation.set(0,foot.scale.x*.105,0);
   const sheltered=1-ease(t,138.5,144.5);
   applyAct5(fifth,track(fifthClock,t)[0],t,(_i,p)=>quiet(4,t,{...p,
    upright:(p.upright??0)+.18*sheltered,
    pitch:(p.pitch??0)+.31*sheltered,
    yaw:(p.yaw??0)-.96*sheltered,
    pupil:(p.pupil??0)+.52*beat(t,146.34,146.69,147.11,147.67),
    neck:(p.neck??0)-.07*beat(t,151.95,152.76,154.58,155.95)-.072*sheltered,
   },.82));
  }else{
   const survey=beat(t,177,178.45,180.48,182.55);
   const transfer=beat(t,187.39,188.82,190.12,191.57);
   const reach=survey+.87*transfer,a=ease(t,172,176),base=act5(13.58);
   balance.draw(t,{...base,travel:0,neck:mix(base.neck??0,.08+.14*reach,a),
    upright:mix(base.upright??0,.14+.23*reach,a),pitch:mix(base.pitch??0,.12+.25*reach,a),
    yaw:mix(base.yaw??0,0,a),fish:1,gape:.17,body:-.065*transfer,tilt:.093*transfer,
    wings:.21*survey+.51*transfer,pupil:.44*reach},-Math.PI/2+.12*ease(t,207,211));
   reachWing(fifth,transfer);
   if(fifthGrip){
    fifthGrip.rotation.set(.09,3.84,-.54+.06*Math.sin(t*4.9));
    const grip=V(.025,-.034,0).applyEuler(fifthGrip.rotation);
    fifthGrip.position.set(0,-.122,.578).sub(grip);
   }
  }

  const youthYaw=drawYoung(t);
  fork.position.copy(frozenFork(t));
  fork.rotation.set(.025*Math.sin(t*2.5),-.42-.61*ease(t,43,45)+.96*ease(t,116.60,120),.044*Math.sin(t*1.7));
  if(t>=152.55&&t<release){
   // Pick up when the inverse-tip contact is already at the floating branch.
   const grip=ease(t,152.55,152.67);
   fork.position.lerp(gripYoung(),grip);
   fork.rotation.y=mix(fork.rotation.y,youthYaw-.21,grip);
   fork.rotation.x=mix(fork.rotation.x,.71,grip);
  }else if(t>=release){
   const f=clamp((t-release)/.56);
   fork.position.copy(releaseFrom).lerp(releaseTo,.85*f+.15*ease(f,.26,1));
   fork.position.y=mix(releaseFrom.y,releaseTo.y,f*f);
   fork.rotation.set(.71-.64*f,releaseYaw-.21+.22*f,.12*Math.sin(f*Math.PI));
  }

  const catchAt=42.0,dropAt=49.05;
  if(t<catchAt){
   straight.position.copy(strike).add(V(.006,.010,-.006));
   straight.rotation.set(0,.78,.014*Math.sin(t*1.7));
  }else if(t<=dropAt){
   straight.position.copy(strike).add(V(.006,.010,-.006)).lerp(grip2(),ease(t,catchAt,catchAt+.074));
   const tilt=beat(t,42.43,42.79,48.40,49.05);
   straight.rotation.set(.047+.27*tilt,mix(.78,1.37,ease(t,42,42.25))+.48*tilt,
    .52*tilt+.10*beat(t,43.2,43.44,43.7,44.01));
  }else{
   const f=ease(t,dropAt,dropAt+.62);
   straight.position.copy(straightDrop).add(V(.25*f+(t-dropAt)*.007,0,.20*f));
   straight.position.y=mix(straightDrop.y,.017,f);
   straight.rotation.set(.047+.023*f,1.37+.89*f,.38*f);
  }
  for(let i=0;i<drops.length;i++){
   const p=clock-(.035+.029*i),linger=.34+.025*i;
   const o=drops[i];o.visible=p>0&&p<linger;
   if(o.visible)o.position.set(4.62+(.40+.095*i)*p,.31+1.9*p-6.9*p*p,2.46-(1.82-.15*i)*p);
  }
  reed(t);strikeFx(t);straightWake(t);releaseWake(t);secondRipple(t);wake(t);wading.forEach(f=>f(t));
 }
 return {pose,cast,strike,fork,straight,footRig,gripYoung,grip2};
}
