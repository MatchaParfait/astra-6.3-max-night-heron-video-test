import {adultVanes,type VaneSample} from './adult-feathers';
import {tint,type HeronLook} from './heron-look';
import * as T from 'three';
import {V,C,surface} from './loft';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const {PI,sin,cos,sqrt,hypot}=Math;
const {lerp,smoothstep:fade}=T.MathUtils;
// Folded axes are mapped into a slightly cupped, upswept wing plane.
// Radial coordinate d runs from the humerus to the distal primaries.
const angle=.612;
const spreadQ=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(
 V(sin(angle),-cos(angle),0),V(0,0,1),V(-cos(angle),-sin(angle),0)));
const camber=(d:number)=>.128*sin(2.9*d)-.087*fade(d,1.1,2.18);
export function openMorph(geometry:T.BufferGeometry,hinge:T.Vector3){
 const attr=geometry.getAttribute('position'),point=V(0,0,0),alternate=geometry.clone();
 const alt=alternate.getAttribute('position');
 for(let i=0;i<attr.count;i++){
  point.fromBufferAttribute(attr,i).add(hinge);
  const u=T.MathUtils.clamp((.352-point.z)/1.399,0,1);
  const d=-.083+1.573*u;
  const h=(point.y-(.826-.423*u*u))*(.882+.42*u);
  const depth=(point.x-(.235-.106*u))*.556*(1-.86*fade(d,1.19,1.43));
  alt.setXYZ(i,depth-camber(d),h-.157+.226*u,-d);
 }
 alternate.computeVertexNormals();
 geometry.morphAttributes.position=[alt];geometry.morphAttributes.normal=[alternate.getAttribute('normal')];
 geometry.computeBoundingSphere();
}
const fanCenter=V(-.085,-.104,-.80);
function remex(x0:number,y0:number,x1:number,y1:number,w:number,k:number,primary:boolean){
 const l=hypot(x1-x0,y1-y0),nx=(y0-y1)/l,ny=(x1-x0)/l;
 return surface(31,16,(u,v)=>{
  const q=sin((v-.5)*PI),tp=sin(PI*u);
  const w0=w*(.82+.18*tp)*sqrt(Math.max(.0001,1-u**7))*(1-(primary?.27:.10)*u*u);
  const sweep=q*w0+tp*(primary?.034:.011);
  const d=lerp(x0,x1,u)+sweep*nx,y=lerp(y0,y1,u)+sweep*ny;
  const curl=.006*(1-q*q)+.008*tp+.047*fade(u,.70,1)*(primary?.6+.49*sin(k):.44);
  const z=camber(d)-.047-.0033*k+curl;
  const tone=C(primary?0x435973:0x697a8c).lerp(C(primary?0x25384a:0x425164),fade(u,.37,1));
  tone.multiplyScalar(1+.077*cos(4.3*k)+.094*(1-q*q)-.207*fade(Math.abs(q),.72,1)+.147*Math.exp(-q*q/.016));
  return [V(-z,y,-d).sub(fanCenter),tone];
 });
}
const wings:T.BufferGeometry[]=[];
for(let i=0;i<12;i++){
 const f=i/11;wings.push(remex(.054+.9*f,-.085+.152*f,.107+1.191*f,-.935-.095*sin(PI*f)+.021*cos(11*f),.092,i,false));
}
const ends=[[1.445,-.904],[1.603,-.871],[1.775,-.809],[1.936,-.697],[2.087,-.566],[2.194,-.383],[2.285,-.203],[2.332,.005],[2.286,.203],[2.116,.376]];
ends.forEach(([x,y],i)=>wings.push(remex(.802+.042*i,-.163+.034*i,x,y,.139-(i>5?.009:0),i,true)));
// A second, shorter tier crosses the elbow and overlaps the flight-feather
// roots. Along the leading edge its start lies beneath the rolled wing.
function scapular(i:number,outer:boolean){
 const f=outer?i/6:i/11;
 const x0=outer?1.008+.269*f:.035+.92*f;
 const x1=outer?1.208+.511*f:.127+1.058*f;
 const y0=outer?.069+.018*f:.023+.051*sin(PI*f);
 const y1=outer?-.622+.727*f:-.591-.077*sin(PI*f);
 const w=outer?.103:.096;
 return surface(34,16,(u,v)=>{
  const q=sin(PI*(v-.5)),r=w*q*(1-.14*u)*sqrt(Math.max(.0001,1-u**7));
  const d=lerp(x0,x1,u)+r*(outer?cos(f*1.38):1)+.028*sin(PI*u);
  const y=lerp(y0,y1,u)+r*(outer?sin(f*1.38):.154);
  const height=.11+.031*sin(d*2.65)-.082*fade(d,.82,1.65);
  const lift=height*fade(u,0,.25)*(1-fade(u,.44,.96))-.011*fade(u,.55,1);
  const h=camber(d)+lift+.016*(1-q*q)+.018*sin(PI*u)+.0025*cos(i*3.11)+.024*fade(d,1.08,1.37)*sin(PI*u);
  const c=C(outer?0x62758a:0x8997a6).lerp(C(outer?0x425467:0x657688),fade(u,.23,.95));
  c.multiplyScalar(1+.035*cos(i*2.14)+.073*(1-q*q)-.13*fade(Math.abs(q),.78,1)+.071*Math.exp(-q*q/.021));
  return [V(-h,y,-d).sub(fanCenter),c];
 });
}
for(let i=0;i<12;i++)wings.push(scapular(i,false));
for(let i=0;i<7;i++)wings.push(scapular(i,true));

const remiges=mergeGeometries(wings);
const flightSamples:VaneSample[]=wings.map((mesh,i)=>({vertices:mesh.getAttribute('position').count,id:i,
 tier:i<12?'secondary':i<22?'primary':'covert'}));
export function foldableWing(parent:T.Group,hinge:T.Vector3,side:number,base:T.BufferGeometry,vanes:T.BufferGeometry,cloth:T.Material,distal:T.Material,fanCloth:T.Material=distal,look?:HeronLook,detailed=false){
 const mirror=new T.Group();mirror.scale.x=side;parent.add(mirror);
 const pivot=new T.Group();pivot.position.copy(hinge);mirror.add(pivot);
 const cover=new T.Mesh(base,cloth),feathers=new T.Mesh(vanes,distal);
 const fan=new T.Mesh(detailed?adultVanes(remiges,flightSamples):tint(remiges,'fan',look),fanCloth);
 fan.position.copy(fanCenter);pivot.add(cover,feathers,fan);
 return (amount:number)=>{
  const openness=fade(amount,.02,.98);
  pivot.quaternion.identity().slerp(spreadQ,openness);
  cover.morphTargetInfluences![0]=feathers.morphTargetInfluences![0]=openness;
  const deploy=fade(amount,.21,.91);
  fan.visible=deploy>.015;fan.scale.setScalar(deploy);
 };
}
