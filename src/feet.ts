import {shinGrain} from './adult-cuticle';
import {tint,type HeronLook} from './heron-look';
import * as T from 'three';
import {C,V,surface} from './loft';
const {PI,cos,sin}=Math;
const {lerp,smoothstep:fade}=T.MathUtils;
const cuticle=new T.MeshStandardMaterial({vertexColors:true,roughness:.76,side:T.DoubleSide});
const nail=new T.MeshStandardMaterial({color:0x59513d,roughness:.53,side:T.DoubleSide});
const joint=new T.MeshStandardMaterial({color:0xb68945,roughness:.78});
const jointG=new T.SphereGeometry(1,20,14);
const up=V(0,1,0);
function link(upper:boolean){
 return surface(48,16,(u,v)=>{
  const a=2*PI*v,x=cos(a),z=sin(a);
  const fold=cos(2*PI*u*13)*(upper?.0015:.010);
  const r=(upper?.024+.061*fade(u,.04,.77):.017+.012*(1-fade(u,0,.18))+.008*fade(u,.74,1)+.002*Math.abs(x))*(1+fold);
  const c=C(0xa56c35).lerp(C(0xc8a459),.48+.30*z+.07*fold*25);
  const plate=cos(2*PI*u*11+.72*x+.28*sin(2*PI*u*9));
  if(!upper)c.multiplyScalar(1-.092*fade(plate,.40,.96)*fade(z,-.28,.88)+.038*cos(9*a+12*u));
  if(upper)c.lerp(C(0xded7bd),fade(u,0,.43));
  return [V(x*r,u,z*r*(upper?1.2:.95)),c];
 },true);
}
const tibia=link(true),tarsus=link(false);
function toe(i:number){
 const rear=i===2,x=rear?.043:i*.143,z=rear?-.159:.247-.05*Math.abs(i);
 const bone=surface(39,10,(u,v)=>{
  const a=2*PI*v, scallop=cos(2*PI*u*3.4),scale=cos(2*PI*u*18);
  const r=(.0179-.0074*u+.0021*scallop)*(1+.032*scale);
  return [V(u*x+r*cos(a),-.004+.012*(1-fade(u,.02,.36))+.002*cos(PI*u*4)+r*sin(a)*.8,u*z+.010*sin(u*PI)),C(0xba8c49).lerp(C(0xd7b460),.42+.32*sin(a)+.08*scale)];
 },true);
 const claw=surface(14,8,(u,v)=>{
  const a=2*PI*v,r=.011*(1-u*.98);
  return [V(x*(.975+.17*u)+cos(a)*r,-.002+.0035*sin(PI*u)-.016*u*u+sin(a)*r,z*(.975+.229*u)),C(0xffffff)];
 },true);
 return [bone,claw];
}
const digits=[-1,0,1,2].map(toe);
export function feet(parent:T.Group,look?:HeronLook,detailed=false){
 const scutes=detailed?cuticle.clone():cuticle;
 if(detailed){scutes.bumpMap=shinGrain();scutes.bumpScale=.0042;}
 const legs=[-1,1].map(side=>{
  const upper=new T.Mesh(tint(tibia,'tibia',look),cuticle),shin=new T.Mesh(tint(tarsus,'shin',look),scutes);
  const ankle=new T.Mesh(jointG,look?.ankle??joint);ankle.scale.set(.029,.032,.030);
  const foot=new T.Group();foot.scale.x=side;foot.rotation.y=side*.105;
  for(const [bone,claw] of digits)foot.add(new T.Mesh(tint(bone,'toe',look),scutes),new T.Mesh(claw,nail));
  parent.add(upper,shin,ankle,foot);return {upper,shin,ankle,foot,side};
 });
 const fit=(o:T.Mesh,a:T.Vector3,b:T.Vector3)=>{
  const axis=b.clone().sub(a);
  o.position.copy(a);o.scale.y=axis.length();o.quaternion.setFromUnitVectors(up,axis.normalize());
 };
 return (step:number|undefined,bodyY:number,upright:number)=>{
  for(const leg of legs){
   const s=leg.side;
   const phase=(step??0)*2*PI+(s===1?PI:0);
   const move=step===undefined?0:sin(phase),lift=step===undefined?0:Math.max(0,cos(phase)-.25)*.118;
   const ankle=V(s*.131,.244+bodyY*.37+lift*.66,-.031+move*.034+s*.083);
   const foot=V(s*.135,.021+lift,.018+move*.108+s*.092);
   const hip=V(s*.134,.527+bodyY,.076+s*.085);
   ankle.y+=.156*upright;ankle.z-=.088*upright;
   hip.y+=.233*upright;hip.z-=.14*upright;
   fit(leg.upper,ankle,hip);fit(leg.shin,foot,ankle);
   leg.ankle.position.copy(ankle);leg.foot.position.copy(foot);
  }
 };
}
