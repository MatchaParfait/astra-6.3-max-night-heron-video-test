import {tint,type HeronLook} from './heron-look';
import * as T from 'three';
import {billMaterial} from './bill-wear';
import {C,V,surface,section} from './loft';
const {PI,cos,sin,pow,abs}=Math;
const {lerp,smoothstep:fade}=T.MathUtils;
const ball=new T.SphereGeometry(1,36,22);
const dark=new T.MeshStandardMaterial({color:0x111a20,roughness:.42});
const lip=new T.MeshStandardMaterial({color:0x202119,roughness:.57});
const glint=new T.MeshBasicMaterial({color:0xfdf6ed});
function bead(parent:T.Object3D,c:T.Material,x:number,y:number,z:number,a:number,b:number,d:number){
 const part=new T.Mesh(ball,c);part.scale.set(a,b,d);part.position.set(x,y,z);parent.add(part);return part;
}
// Width, dorsal ridge, ventral ridge, line of occlusion.
const bill=[
 [.107,.188,.009,.008,-.035],[.142,.181,.030,.019,-.039],
 [.192,.147,.053,.028,-.042],[.242,.112,.070,.045,-.046],
 [.301,.085,.074,.053,-.048],[.407,.061,.064,.042,-.057],
 [.507,.041,.052,.029,-.080],[.598,.025,.036,.017,-.110],
 [.669,.012,.019,.007,-.134],[.706,.001,.001,.0003,-.149]
];
const pivot=V(0,-.035,.107);
function mandible(upper:boolean){
 return surface(92,64,(u,v)=>{
  const [z,w,hi,lo,y]=section(bill,u);
  const a=(upper?-1:1)*PI*2*v;
  const h=sin(a), x=cos(a), side=upper?1:-1;
  const arch=h>=0?pow(h,1.37)*(upper?hi:lo):.0018*h;
  const base=1-fade(u,.14,.445);
  const culmen=fade(h,.73,1);
  const tint=C(upper?0x202933:0x303234).lerp(C(upper?0x39403e:0x72694e),base*(.45+.55*(1-culmen)));
  tint.lerp(C(0x141618),1-fade(h,-.04,.14)).lerp(C(0x42546a),culmen*.59);
  tint.lerp(C(0x141921),fade(u,.81,.994));
  const groove=upper?Math.exp(-((h-.58)**2)/.013)*fade(u,.15,.31)*(1-fade(u,.61,.903)):0;
  const glint=upper?Math.exp(-((h-.70)**2)/.003)*fade(u,.25,.41):0;
  tint.multiplyScalar(1-.59*groove+.232*glint+.020*cos(111*h+6*u)+.012*cos(114*u+42*v));
  const p=V(x*w*(1-.047*groove),y+side*(arch+.0022*(1-fade(u,.69,.96))),z);
  return [upper?p:p.sub(pivot),tint];
 },true);
}
const maxilla=mandible(true),dentary=mandible(false);
const eyeSkin=new T.MeshStandardMaterial({vertexColors:true,roughness:.68,side:T.DoubleSide});
const irisMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.434,side:T.DoubleSide,emissive:0x3c0802,emissiveIntensity:.085});
const pupilMat=new T.MeshStandardMaterial({color:0x090c0f,roughness:.37});
const socket=surface(14,72,(u,v)=>{
 const a=PI*2*v,r=lerp(.034,.058,u);
 const p=V(r*cos(a)*(1.01+.095*u),r*sin(a)*(.998-.016*u),.002-.019*u*u+.0036*sin(PI*u));
 const c=C(0x151b1f).lerp(C(0x494640),fade(u,.14,.52)).lerp(C(0xa59774),fade(u,.51,.84));
 c.multiplyScalar(.87+.12*sin(a)+.027*sin(a*28));
 return [p,c];
},true);
const iris=surface(21,104,(u,v)=>{
 const a=PI*2*v,r=.044*u;
 const p=V(r*cos(a),r*sin(a),.004+.007*(1-u*u));
 const pigment=C(0x6e1614).lerp(C(0x9a2b22),fade(u,.39,.65)).lerp(C(0x771c1b),fade(u,.70,.95)).lerp(C(0x120f14),fade(u,.80,.89));
 pigment.multiplyScalar(1-.21*sin(a)+.091*cos(63*a+2*u)+.057*cos(14*a-4*u));
 return [p,pigment];
},true);
export function features(head:T.Group,id=0,look?:HeronLook,detailed=false){
 head.add(new T.Mesh(tint(maxilla,'upper',look),billMaterial(id,true,detailed)));
 const lower=new T.Group();lower.position.copy(pivot);lower.add(new T.Mesh(tint(dentary,'lower',look),billMaterial(id,false,detailed)));head.add(lower);
 const eyes=[-1,1].map(s=>{
  const nare=bead(head,dark,s*.0617,-.0023,.324,.0032,.0056,.027);nare.rotation.y=-s*.24;nare.rotation.x=.126;
  const eye=new T.Group();eye.position.set(s*.187,.039,.112);eye.rotation.order="YXZ";eye.rotation.y=s*1.218;eye.rotation.x=-.309;head.add(eye);
  eye.add(new T.Mesh(tint(socket,'socket',look),eyeSkin));
  const open=new T.Group();eye.add(open);
  open.add(new T.Mesh(tint(iris,'iris',look),irisMat));
  const pupil=bead(open,pupilMat,0,0,.0105,.0209,.021,.0038);
  const gleam=bead(open,glint,-.0085,.010,.014,.0045,.0034,.0013);
  const spark=bead(open,glint,.009,.005,.014,.0015,.0014,.00085);
  const closed=bead(eye,lip,0,0,.014,.044,.002,.0015);
  return {open,pupil,gleam,spark,closed};
 });
 return (gape:number,blink:number,look:number)=>{
  lower.rotation.x=.38*gape;
  for(const {open,pupil,gleam,spark,closed} of eyes){
   open.scale.y=Math.max(.001,1-blink);
   const x=look*.012;
   pupil.position.x=x;gleam.position.x=x-.0085;spark.position.x=x+.009;
   closed.visible=blink>.87;
  }
 };
}
