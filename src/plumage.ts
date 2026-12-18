import {adultVanes,finishVane,type VaneSample} from './adult-feathers';
import {tint,type HeronLook} from './heron-look';
import {addCrests} from './crests-final';
import {foldableWing,openMorph} from './flight';
import * as T from 'three';
import {V,C,surface,section,random} from './loft';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const {PI,sin,cos,pow,abs}=Math;
const {lerp,smoothstep:fade}=T.MathUtils;
const fold=[
 // z, humeral edge, flank edge, medial contact, lateral reach
 [.378,.877,.877,.219,.224],[.366,.967,.745,.224,.316],
 [.309,1.061,.615,.222,.399],[.201,1.144,.517,.241,.457],
 [.067,1.190,.450,.238,.484],[-.087,1.182,.417,.218,.487],
 [-.242,1.117,.395,.196,.468],[-.399,1.024,.386,.191,.438],
 [-.535,.925,.390,.178,.394],[-.669,.823,.390,.157,.345],
 [-.791,.704,.359,.144,.302],[-.893,.585,.321,.118,.257],
 [-.984,.490,.306,.098,.226],[-1.045,.404,.313,.092,.186],
 [-1.064,.347,.347,.104,.108]
];
const hinge=V(.270,.961,.193);
function wingPoint(u:number,v:number,h=0){
 const [z,hi,lo,x,r]=section(fold,u),a=.5*PI*v;
 const height=h*(1-.75*fade(abs(v),.74,.96))*(1-.78*fade(u,.82,.97));
 return V(x+(r-x+height)*cos(a),lerp(lo,hi,.5*(1+sin(a)))+height*sin(a),z).sub(hinge);
}
// The black mantle in jp1 runs obliquely down the back. A high rounded
// shoulder is a group of little coverts, not the end of a single dark panel.
const boundary=(u:number)=>.47-.35*fade(u,.08,.698)+.296*fade(u,.72,.98)
 +.114*(1-fade(u,.054,.18))+.013*cos(23*u);
function pigment(u:number,v:number){
 const grey=C(0xadb1b5).lerp(C(0x838895),fade(u,.24,.61)).lerp(C(0x424c5c),fade(u,.62,.951));
 const blue=C(0x202f3f).lerp(C(0x1c2634),fade(u,.33,.69));
 const boundaryDistance=v-boundary(u);
 const shade=1-.25*Math.exp(-((boundaryDistance+.045)**2)/.015);
 return grey.lerp(blue,fade(boundaryDistance,-.011,.019)).multiplyScalar(shade*(.90+.14*sin(.5*PI*v)));
}
const wingGeometry=surface(102,70,(u,t)=>{
 const v=(t-.25)*4,ang=Math.asin(sin(.5*PI*v))/(.5*PI);
 return [wingPoint(u,v),pigment(u,ang)];
},true);
const layers:T.BufferGeometry[]=[],samples:VaneSample[]=[];
type Vane=[number,number,number,number,number,number,number];
// u/v roots and tips were placed against the folded reference. Primaries
// converge at the wedge; secondaries curve into the belly instead of falling
// in horizontal scales. All layers are true relief beneath the scanner light.
function plume([r,s,e,f,w,bend,depth]:Vane,index:number,ink=false,short=false){
 const shade=.96+(ink?.087:.049)*cos(index*4.13);
 const gradient=ink?C(0x263644):C(0x8b8f99);
 const g=surface(short?26:38,20,(t,b)=>{
  const q=sin(PI*(b-.5)),arch=sin(PI*t),tip=fade(t,.78,1),lift=fade(t,0,.33);
  const span=(.42+.50*Math.sqrt(arch)+.064*t)*(1-.12*t);
  const edge=q*w*span,point=1-Math.sqrt(Math.max(.00001,1-q*q));
  const x=lerp(r,e,t)+edge*(.13+.09*arch)+bend*.028*arch-point*tip*(.033+.013*sin(4.2*index));
  const y=lerp(s,f,t)+edge+bend*arch+.047*tip*point;
  const ridge=1-q*q,darkEdge=fade(abs(q),.73,1);
  const h=depth*(.68+.32*ridge)*lift-.0035*(1-lift)-.0028*darkEdge-.0022*tip;
  const p=wingPoint(x,y,h);
  const col=ink?gradient.clone().lerp(C(0x19283a),fade(x,.1,.83)*.65):pigment(x,y);
  const shadow=1-.121*darkEdge-.124*tip+.12*ridge+.076*Math.exp(-q*q*128);
  if(!ink)col.lerp(gradient,fade(-y,-.23,.2)*lift*(short?.11:.054));
  col.multiplyScalar(shade*lerp(1,shadow,lift)*(1+.051*arch));
  return [p,col];
 });
 layers.push(g);
 samples.push({vertices:g.getAttribute('position').count,id:index,tier:ink?'scapular':short?'covert':index<4?'primary':'secondary'});
}
const secondaries:Vane[]=[
 [.356,.311,.957,-.482,.295,-.073,.009],
 [.378,.341,.917,-.185,.269,-.114,.011],
 [.378,.426,.873,.067,.227,-.126,.013],
 [.382,.493,.821,.216,.218,-.113,.015],
 [.281,.155,.813,-.552,.230,-.247,.017],
 [.252,.144,.712,-.623,.234,-.267,.019],
 [.226,.208,.629,-.684,.225,-.263,.021],
 [.192,.210,.571,-.667,.211,-.238,.022],
 [.135,.241,.491,-.611,.213,-.192,.023]
];
secondaries.forEach((a,i)=>plume(a,i));
const coverts:Vane[]=[
 [.301,.469,.721,-.071,.202,-.114,.021],
 [.274,.388,.621,-.265,.231,-.192,.024],
 [.208,.337,.541,-.424,.210,-.149,.026],
 [.155,.345,.455,-.510,.211,-.118,.027],
 [.101,.243,.378,-.591,.218,-.086,.027],
 [.073,.193,.302,-.628,.228,-.082,.026],
 [.048,.105,.221,-.630,.207,-.043,.024],
 [.023,.091,.150,-.538,.184,-.031,.019]
];
coverts.forEach((a,i)=>plume(a,i+9));
for(let i=0;i<9;i++){
 const k=i/8,r=.029+.221*k;
 const end=.123+.348*k+.021*cos(i*3.7);
 plume([r,.26+.29*k,end,-.390+.514*k+.041*sin(i*4.17),.171-.02*k,-.119,.029+.0037*k],i+17,false,true);
}
const mantle:Vane[]=[
 [.346,.837,.795,.165,.183,-.028,.020],
 [.302,.837,.703,.110,.202,-.021,.028],
 [.257,.873,.630,.154,.21,-.053,.031],
 [.189,.836,.533,.196,.226,-.012,.035],
 [.142,.811,.455,.241,.202,-.014,.036],
 [.120,.807,.434,.218,.165,-.049,.038],
 [.087,.736,.333,.258,.144,-.029,.039],
 [.065,.736,.258,.362,.158,-.009,.039],
 [.043,.645,.208,.341,.139,-.019,.040],
 [.038,.589,.129,.472,.142,-.025,.027]
];
mantle.forEach((a,i)=>plume(a,i+29,true));
// Short shoulder shields follow the sweep of the scapulars above.
for(let i=0;i<6;i++){
 const f=i/5;
 plume([.091+.222*f,.801,.203+.318*f,.531-.167*f+.036*cos(i*4.8),.133,-.076,.0405],i+44,true,true);
}
const feathering=mergeGeometries(layers);
openMorph(wingGeometry,hinge);openMorph(feathering,hinge);
// Stroke spacing follows the convex vane instead of a single world-space noise.
function strands(){
 const w=768,h=384,rng=random(118),canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d')!;
 ctx.fillStyle='#f4f4f4';ctx.fillRect(0,0,w,h);
 for(const side of [-1,1])for(let i=0;i<557;i++){
  const x0=i*1.68-164+rng()*2;
  const tip=x0+137+49*rng();
  ctx.strokeStyle=rng()<.63?'rgba(48,49,50,'+(.029+.086*rng())+')':'rgba(255,255,255,.53)';
  ctx.lineWidth=.55+.8*rng();ctx.beginPath();ctx.moveTo(x0,.5*h);
  ctx.bezierCurveTo(x0+40,h*(.5+.11*side),tip-47,h*(.5+.245*side),tip,h*(.5+(.35+.2*rng())*side));ctx.stroke();
 }
 ctx.strokeStyle='rgba(35,46,58,.081)';ctx.lineWidth=2.7;ctx.beginPath();ctx.moveTo(52,h*.505);ctx.lineTo(w*.94,h*.505);ctx.stroke();
 ctx.strokeStyle='rgba(255,255,255,.83)';ctx.lineWidth=1.7;ctx.beginPath();ctx.moveTo(32,h*.5);ctx.lineTo(w*.94,h*.5);ctx.stroke();
 const t=new T.CanvasTexture(canvas);t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
 return t;
}
const featherStrands=strands();
export function plumage(parent:T.Group,head:T.Group,id:number,textile:T.Texture,look?:HeronLook,detailed=false){
 const cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.86,bumpMap:textile,bumpScale:.006,side:T.DoubleSide});
 const vaneCloth=cloth.clone();vaneCloth.map=featherStrands;
 const arrangeCrests=look&&!look.longCrests?null:addCrests(head,id);
 const base=tint(wingGeometry,'wing',look,hinge);
 const vanes=detailed?adultVanes(feathering,samples):tint(feathering,'vane',look,hinge);
 const fanCloth=look?vaneCloth.clone():vaneCloth;
 if(look)cloth.map=vaneCloth.map=look.coverts;
 if(detailed)finishVane(vaneCloth);
 const wings=[-1,1].map(side=>foldableWing(parent,hinge,side,base,vanes,cloth,vaneCloth,fanCloth,look,detailed));
 return (amount:number,pitch:number,n:number,up:number)=>{
  arrangeCrests?.(pitch,n,up);
  for(const setWing of wings)setWing(amount);
 };
}
