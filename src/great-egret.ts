/** Independent Great Egret. Coordinates below are drawing stations, not centimetres.
 *   fore direction = +Z, up = +Y, toe pads at y = 0. No photographs are loaded.
 *   The shoulder -> skull is a continuation of the same elliptical skin as the tail.
 */
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {C,V,section,random,surface} from './loft';

const {PI,sin,cos,exp,pow,min,max,abs,sqrt}=Math;
const {smoothstep:fade,lerp,clamp}=T.MathUtils;
const TAU=2*PI;
const point=(z:number,h:number,x=0)=>V(x,616-h,454-z);
const shaft=new T.SphereGeometry(1,32,24);
const metal=(color:number,roughness=.76)=>new T.MeshStandardMaterial({color,roughness});
const pale=C(0xf6f4ed),shade=C(0xc4cad2);
const scale=.00855;
type Obj=T.Object3D;
type G=T.BufferGeometry;
type Mat=T.Material;
function mesh(root:Obj,name:string,g:G,m:Mat){
 const o=new T.Mesh(g,m);o.name=name;o.castShadow=o.receiveShadow=true;root.add(o);return o;
}
function lump(root:Obj,name:string,p:T.Vector3,r:T.Vector3,m:Mat) {
 const o=mesh(root,name,shaft,m);o.position.copy(p);o.scale.copy(r);return o;
}
function batch(root:Obj,name:string,set:G[],m:Mat){
 if(set.length===0)return;
 const combined=mergeGeometries(set);
 mesh(root,name,combined,m);for(const item of set)item.dispose();
}

// dorsal profile, ventral profile, independent lateral radius
const trunk=[
 [542.6,454.7,542.3,455,.36],[543.5,452,537.8,452.2,9.6],
 [541.5,441.5,524.2,442,16.3],[537,425,501.5,426.8,22.5],
 [526,401,473,411,27.7],[513.4,380.5,452,399.8,32.4],
 [498,357,432.5,388,36.7],[479.2,334.4,415.2,375.2,39.3],
 [456,313.3,401,360.4,38.6],[435.6,295.3,394.2,347,34.8],
 [419.8,279.8,391.5,331.8,30.1],[407.3,273,387.9,319,24.6],
 [397.6,268.4,380.5,306.2,19.8],[391.6,261.8,372,289.2,15.9],
];
const high=[
 [385.1,250.7,365.5,270.2,13.5],[379.7,234.9,359.2,250,12.4],
 [374.1,213.2,354.4,227,11.5],[371.9,191,351.6,201.4,10.8],
 [371.3,172.8,351.1,177,10.3],[372.7,157.1,352.8,156.7,9.8],
 [374.2,142.7,356.2,140.3,9.3],[374.4,130.9,357.6,129.2,8.8],
 [373,119.5,356.5,119.8,8.65],[370.5,106.2,353.0,109.6,9.2],
 [366.2,94.3,348.6,103.2,10.1],
];
// The throat turns under the head before the bill begins. Eyes and gape are
// attached to these last stations rather than an independent head sphere.
const skull=[
 [360.9,84.2,343.2,99.9,11],[354.7,76.9,337.1,98,11.9],
 [347.7,72.3,331.5,96.8,12.7],[341.9,70.4,326.7,96.2,12.8],
 [336.1,70,322.1,96,12.2],[330.0,70.7,317.8,95.3,11.4],
 [323.2,73,313.7,94.9,10.1],[317.3,76,310.5,94,8.35],
 [312.8,79.6,306.4,92.6,6.4],[307.6,83.7,303,91.5,4.15],
 [303.6,87,301.5,90,2],[301.2,89.2,301.1,89.4,.12]
];

type Rail=number[];
type Pose={rails:Rail[]; dx:number; dy:number};
const stretch=():Pose=>({rails:[...trunk,...high,...skull],dx:0,dy:0});

function ring(s:Rail,a:number,lift=0){
 const [bz,bh,fz,fh,w]=s;
 const c=cos(a),sine=sin(a),r=.5*Math.hypot(bz-fz,bh-fh)||.001;
 const k=.5*(1+c*(1+lift/r));
 return point(lerp(fz,bz,k),lerp(fh,bh,k),(w+lift)*sine);
}
function skin(root:Obj,pose:Pose,m:Mat){
 const n=pose.rails.length-1;
 const geo=surface(n*8,136,(u,v)=>{
  const k=u*n,a=TAU*(v-.5),s=section(pose.rails,u);
  const crown=cos(a),wing=fade(k,1,4)*(1-fade(k,9,13));
  // Quiet support beneath the free edges; follows the shoulder into the back.
  const support=fade(k,.4,6.5)*(1-fade(k,8.45,11.7))*(1-fade(abs(a),1.26,2.52));
  const p=ring(s,a,1.28*support);
  const c=shade.clone().lerp(pale,.46+.43*crown+.10*fade(k,18,26));
  const throat=(1-fade(crown,-.85,-.10))*fade(k,22.5,25)*(1-fade(k,29,32));
  c.multiplyScalar(.99-.058*wing-.108*throat+.009*sin(23*a+k*1.6)+.005*cos(k*8+48*a));
  return [p,c];
 },true);
 mesh(root,'White mantle · tail to crown',geo,m);
}

// Draw soft vane fibres in UV space. Linear data drive slopes/roughness,
// while colour and sheen remain tied to the surface and its material.
function plumage(wing=false){
 const w=wing?512:2688,h=wing?256:864;
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d',{willReadFrequently:true})!;
 ctx.fillStyle='#808080';ctx.fillRect(0,0,w,h);ctx.lineCap='round';
 const rnd=random(wing?113:857);
 function stroke(x:number,y:number,length:number,angle:number,bow:number,wide:number,alpha:number,light:boolean){
  ctx.strokeStyle=light?'#f9f9f9':'#111111';ctx.lineWidth=wide;ctx.globalAlpha=alpha;
  ctx.beginPath();ctx.moveTo(x,y);
  ctx.quadraticCurveTo(x+.57*length,y+angle*.43+bow,x+length,y+angle);ctx.stroke();
 }
 if(!wing){
  for(const big of [true,false]){
   for(let i=0;i<(big?2900:22000);i++){
    const x=w*rnd(),y=rnd()*h,a=TAU*(y/h-.5),l=(big?72:27)*(1-.48*fade(x/w,.59,.86))*(.66+rnd());
    const b=(big?7:1.3)*(.65+.75*rnd()),d=(sin(a)*.24+.15*(rnd()-.5))*l;
    const bow=b*(rnd()-.5)*1.23;
    if(big)stroke(x,y,-l,d,bow,b*1.26,.10,false);
    for(let j=0;j<(big?11:3);j++) {
     const f=.67+.36*rnd(),v=b*(rnd()-.5);
     stroke(x,y+v,-l*f,d*f+1.23*v,bow+v*.12,.56+rnd()*1.08,.13+.35*rnd(),rnd()>.5);
    }
   }
  }
 }else{
  for(let i=0;i<12500;i++){
   const x=(rnd()*1.29-.25)*w,sign=rnd()>.5?1:-1;
   const l=(.14+rnd()*.19)*w,d=sign*h*(.45+.11*rnd());
   stroke(x,.5*h+2*sin(x/w*6),l,d,(-.12+.12*rnd())*d,.42+.9*rnd(),.13+.31*rnd(),rnd()>.5);
  }
 }
 const mask=ctx.getImageData(0,0,w,h).data;
 const rgb=new Uint8Array(w*h*4),bump=new Uint8Array(w*h*4);
 const byte=(x:number)=>clamp(Math.round(x),0,255);
 const at=(x:number,y:number)=>mask[((x+w)%w+((y+h)%h)*w)*4];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(x+w*y)*4,level=(mask[i]-128)/128;
  const strength=wing?.30:.35;
  rgb[i]=rgb[i+1]=rgb[i+2]=byte(234+(wing?48:65)*level);rgb[i+3]=255;
  bump[i]=byte(128+strength*(at(x-1,y)-at(x+1,y)));
  bump[i+1]=byte(128+strength*(at(x,y-1)-at(x,y+1)));bump[i+2]=251;bump[i+3]=255;
 }
 const texture=(d:Uint8Array)=>{
  const t=new T.DataTexture(d,w,h);t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;
  t.anisotropy=8;t.wrapT=T.RepeatWrapping;t.needsUpdate=true;return t;
 };
 return new T.MeshPhysicalMaterial({vertexColors:true,map:texture(rgb),normalMap:texture(bump),
    normalScale:new T.Vector2(.82,.82),roughness:wing?.78:.86,specularIntensity:.16,side:T.DoubleSide});
}

// Conformal feather shells share the same dorsal parameter as the mantle.
// At the base they are submerged: pointed roots must never float over the scapula.
function foldedWings(root:Obj,m:Mat){
 const rnd=random(883),parts:G[]=[];
 function vane(side:number,k0:number,k1:number,a0:number,a1:number,span:number,lift:number,brightness:number){
  const twitch=rnd()*.16-.08,bend=rnd()*.06+.05;
  const geom=surface(24,16,(u,v)=>{
   const p=v*2-1;
   const progress=u*(1-(.082+.028*lift)*p*p);
   const k=lerp(k0,k1,progress),s=section(trunk,k/(trunk.length-1));
   const breadth=span*(.49+.51*fade(u,0,.38))*(1-.065*u*u);
   const angle=lerp(a0,a1,progress)+bend*sin(PI*u)+p*breadth*(1+.048*p)+twitch*u;
   const support=fade(k,.4,6.5)*(1-fade(k,8.45,11.7))*(1-fade(abs(angle),1.26,2.52));
   const back=1-fade(abs(angle),0,.70);
   const nearChest=fade(abs(angle),1.61,2.37);
   const depth=fade(k,.7,5.7)*(1-fade(k,9.3,11.72))*(1-.43*nearChest);
   const cap=fade(u,0,.38)*(.30+.22*u+.16*lift+.74*u*u-.54*p*p+.27*sin(PI*u));
   const height=1.28*support+fade(k,.5,3.7)*(1-.85*back)*(depth*1.04+cap)*(.84+.08*lift)
      -.98*(1-fade(u,.0,.34));
   const ridge=exp(-p*p*1040)*fade(u,0,.3)*(1-fade(u,.74,.94));
   const tip=fade(u,.80,.99);
   const pos=ring(s,side*angle,height+.14*ridge);
   const c=C(0xd9e0e6).lerp(C(0xfbf9f2),.54+.4*cos(angle));
   c.multiplyScalar(brightness*(.655+.266*u+.096*tip+.055*ridge-.080*pow(abs(p),5)+.003*sin(47*u+7*abs(p))));
   return [pos,c];
  });
  parts.push(geom);
 }
 for(const side of [-1,1]){
  // Folded remiges, then tertials, two staggered covert tiers and a soft shoulder.
  const row=(n:number,root:number,tip:number,start:number,end:number,spread:number,height:number,shade:number,sweep:number)=>{
   for(let j=0;j<n;j++){
    const f=(j+.45)/n,a=lerp(start,end,f),q=sin(f*PI);
    vane(side,root-.63*f+.23*(rnd()-.5),tip+sweep*f-.55*q+.4*(rnd()-.5),
     a*.82,a,spread*(.84+.32*rnd()),height+.15*q,shade*(.97+.049*rnd()));
   }
  };
  row(7,7.1,1.33,.39,2.21,.218,1.05,.93,1.8);
  row(8,8.5,2.6,.32,2.26,.25,1.79,.99,1.75);
  row(11,9.6,4.61,.33,2.23,.21,2.73,.99,1.75);
  row(12,10.3,6.39,.18,2.18,.198,3.51,1,1.17);
  row(13,10.91,7.67,.18,2.07,.18,4.02,1.01,1.25);
  row(11,11.56,8.52,.26,1.88,.184,4.06,1.025,.97);
  // A few long, quiet mantle plumes, not the conspicuous breeding train.
  row(6,11.9,5.32,0,.83,.17,4.02,1.04,1.03);
 }
 batch(root,'Folded wings · scapulars / coverts / primaries',parts,m);
}

function wisps(root:Obj,pose:Pose){
 const rnd=random(494),parts:G[]=[],n=pose.rails.length-1;
 for(let i=0;i<2450;i++){
  const k0=lerp(10.2,27.69,rnd()),a=TAU*rnd(),head=fade(k0,22,27),belly=1-fade(cos(a),-.76,.01);
  const length=(.16+.49*rnd())*(1+.42*belly)*(1-.23*head),dir=(sin(a)*.10+(rnd()-.5)*.075);
  const width=(.002+.019*rnd())*(1+.15*belly),height=(.023+.129*rnd())*(1+.32*belly);
  const light=.975+.035*rnd();
  parts.push(surface(5,3,(u,v)=>{
   const p=2*v-1,k=(k0-length*u)/n,arc=width*sqrt(max(.0001,sin(PI*(.15+.849*u))));
   const pos=ring(section(pose.rails,k),a+dir*u+p*arc,
     height*(.96-.62*p*p)*u-.14*(1-fade(u,0,.4)));
   const c=shade.clone().lerp(pale,.47+.4*cos(a)+.12*head);
   return [pos,c.multiplyScalar(light*(.94+.09*u-.035*p*p))];
  }));
 }
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide,
  transparent:true,opacity:.22,depthWrite:false});
 const name='Throat, nape & breast · silk tips';
 batch(root,name,parts,m);
 const obj=root.getObjectByName(name)!;obj.castShadow=false;obj.receiveShadow=false;
}

// Section from gape to tip: z, seam height, half-width, upper rise, lower depth.
const culmen=[
 [336,86.9,7.4,.18,.16],[327,86.6,10.8,.6,.5],[320.3,86.9,10.46,2.15,1.5],
 [313.5,87.7,9.75,5.65,3.72],[307.4,88.3,8.82,6.1,5.4],[301.7,89.3,7.27,5.7,5.24],
 [293,90.5,5.61,5.21,4.4],[281,92.4,4.42,4.41,3.9],[268.6,95,3.05,3.04,2.85],
 [258.3,97.3,1.61,1.78,1.49],[252.7,98.7,.70,.82,.57],[250.2,99.47,.07,.06,.06]
];

// Calibrated against a1ef903. Albedo multiplier 3 × 85/255 = 1, and
// roughness (0.57 × 255/170) × 170/255 = 0.57 away from the small scuffs.
// Both maps contain linear data. No mesh, seam, socket or light is changed.
function wornHorn(top:boolean){
 const width=2048,height=512,paint=new Uint8Array(width*height*4);
 const rough=new Uint8Array(paint.length),rnd=random(top?17063:32017);
 // Shaft station, half-length, distance above/below the edge, curvature,
 // thickness, brightness. Deliberately break the abrasion into short islands.
 const marks=top?[
  [.469,.018,.24,.026,.029,.58],[.495,.008,.30,-.016,.019,.40],
  [.543,.027,.266,.021,.038,.70],[.579,.010,.235,-.004,.016,.51],
  [.609,.045,.247,-.044,.046,.83],[.621,.023,.355,.016,.016,.48],
  [.682,.018,.305,.039,.022,.45],[.733,.044,.30,-.038,.052,.74],
  [.814,.025,.361,.077,.079,.72],[.865,.036,.685,.063,.076,.59],
  [.874,.05,.407,-.036,.058,.65],[.942,.018,.326,.006,.057,.74]
 ]:[
  [.462,.015,.285,.022,.018,.53],[.497,.012,.25,-.047,.014,.55],
  [.559,.031,.263,.06,.032,.77],[.584,.018,.215,.003,.019,.65],
  [.633,.039,.238,-.027,.042,.95],[.687,.012,.368,.021,.023,.42],
  [.716,.021,.217,.012,.038,.76],[.771,.049,.299,-.045,.032,.77],
  [.808,.021,.474,.088,.058,.59],[.856,.045,.334,.041,.06,.81],
  [.909,.014,.665,.029,.069,.82]
 ];
 // A few fine cross-scratches; not dotted grime or a bleached beak base.
 for(let i=0;i<32;i++){
  const u=.48+.41*rnd();
  marks.push([u,.003+.011*rnd(),.26+.21*rnd(),(rnd()-.52)*.184,.008+.014*rnd(),.30+.49*rnd()]);
 }
 const byte=(v:number)=>clamp(Math.round(v),0,255);
 for(let x=0;x<width;x++){
  const u=(x+.5)/width,envelope=fade(u,.416,.488)*(1-fade(u,.946,.986));
  const candidates=envelope>0?marks.filter(([k,w])=>abs(u-k)<w*1.4):[];
  for(let y=0;y<height;y++){
   const index=(x+width*y)*4;
   paint[index]=paint[index+1]=paint[index+2]=85;paint[index+3]=255;
   rough[index+1]=170;rough[index+3]=255;
   if(!envelope)continue;
   const a=TAU*(y+.5)/height*(top?-1:1),r=sin(a),s=cos(a);
   if(r<.14)continue;
   const other=s<0;
   const grit=rnd(),grain=sin(317*u+16*r)+sin(1113*u-37*r)*.48;
   const ripple=.008*grain+.006*(grit-.5);
   let worn=0;
   for(const [k,w,d,slope,thickness,value] of candidates){
    const f=(u-k)/w+(other?.19*sin(39*k):0);
    const across=(r-d-slope*f-ripple-(other?.014:0))/thickness;
    const fall=1-fade(f*f+across*across,.05,1.23);
    worn=max(worn,value*fall);
   }
   // Tiny worn nicks retain an umber lip beside a straw-coloured centre.
   const lip=(k:number,m:number,d:number,t:number,lean:number)=>{
    const f=(u-k)/m,g=(r-d-f*lean+1.7*ripple)/t;
    return 1-fade(f*f+g*g,.11,1.23);
   };
   const nicks=top?lip(.539,.011,.381,.021,.063)+lip(.618,.035,.286,.016,-.023)+lip(.704,.015,.34,.043,.106)+lip(.817,.031,.66,.052,.13)+lip(.911,.034,.48,.098,.12)
                  :lip(.497,.011,.31,.024,-.099)+lip(.581,.017,.332,.027,.091)+lip(.657,.018,.251,.037,.075)+lip(.786,.013,.442,.036,.15)+lip(.854,.039,.504,.084,.090);
   const forwards=fade(u,.73,.92),keratin=.5+.5*sin(106*u+35*r+4*s+grain*.25);
   const rail=exp(-(((r-.239-ripple)/.050)**2));
   const edge=fade(r,.14,.202)*envelope;
   const fine=(.27+.62*grit+.11*grain);
   const light=edge*clamp(worn*(.68+.82*grit)+rail*.18*keratin+.24*forwards*keratin*fine,0,.94);
   const dark=edge*clamp((.20*rail+.17*forwards+.17*worn)*(1-keratin)*(.5+grit)+nicks*(.28+.23*grit),0,.53);
   paint[index]=byte(85*(1+.19*light-dark));paint[index+1]=byte(85*(1+.67*light-.95*dark));
   paint[index+2]=byte(85*(1+1.93*light-.76*dark));rough[index+1]=byte(170+70*light+52*dark);
  }
 }
 const tex=(bytes:Uint8Array)=>{
  const t=new T.DataTexture(bytes,width,height);t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;
  t.anisotropy=8;t.needsUpdate=true;return t;
 };
 return new T.MeshPhysicalMaterial({vertexColors:true,color:new T.Color().setScalar(3),
  map:tex(paint),roughness:.57*255/170,roughnessMap:tex(rough),specularIntensity:.41,side:T.DoubleSide});
}

function bill(root:Obj){
 const seam=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.57,specularIntensity:.41,side:T.DoubleSide});
 for(const top of [true,false]){
  const mandible=wornHorn(top);
  mesh(root,top?'Golden maxilla · tomial groove':'Mandible · darker lower edge',surface(160,96,(u,v)=>{
   const [z,h,w,hi,lo]=section(culmen,u),a=TAU*v*(top?-1:1),r=sin(a),s=cos(a);
   const arch=r<0?.06*r:pow(r,top?1.68:1.16)*(top?hi:lo);
   const tip=fade(u,.771,.99),near=1-fade(u,.16,.46);
   const nostril=top?exp(-(((z-302.3)/4.4)**2)-(((r-.65)/.069)**2)):0;
   const trench=top?exp(-(((r-.54)/.115)**2))*fade(u,.25,.4)*(1-fade(u,.65,.89)):0;
   const p=point(z,h-(top?1:-1)*(arch+.082*(1-tip)),w*s*(1-.077*trench-.135*nostril));
   const c=C(top?0xe99e2f:0xe8ae53).lerp(C(0xe4c76d),near);
   c.lerp(C(top?0xffdb72:0xf7cb77),fade(r,.68,.97)*.72);
   c.lerp(C(0x855d35),trench*.77).lerp(C(0x423720),fade(nostril,.05,.86));
   c.lerp(C(0x53473a),tip*tip*.95);
   c.lerp(C(0x423a2d),1-fade(r,.028,.21+near*.22));
   c.multiplyScalar(1+.014*sin(a*59+u*7)+.018*cos(a*45+u*18)+.018*sin(322*u+a*12));
   return [p,c];
  },true),mandible);
 }
 // Inter-mandibular membrane: no sliver of background between the two shells.
 mesh(root,'Closed bill · commissure',surface(92,12,(u,v)=>{
  const [z,h,w]=section(culmen,u);
  return [point(z,h-.144*sin(TAU*v)*(1-fade(u,.8,1)),w*.997*cos(TAU*v)),C(0x3c3224)];
 },true),seam);
}

function cheek(z:number,h:number){
 // Recover lateral depth from the very same contours used for the white skin.
 let low=0,high=1;
 for(let j=0;j<15;j++){
  const k=.5*(low+high),[bz,bh,fz,fh]=section(skull,k);
  if(lerp(bz,fz,clamp((h-bh)/(fh-bh),0,1))>z)low=k;else high=k;
 }
 const [,bh,,fh,w]=section(skull,.5*(low+high));
 const t=clamp((h-bh)/(fh-bh),0,1);
 return w*2*sqrt(t*(1-t));
}
function bareParts(root:Obj){
 const membrane=new T.MeshStandardMaterial({vertexColors:true,roughness:.81,side:T.DoubleSide});
 const eyeMaterial=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.36,specularIntensity:.51,side:T.DoubleSide});
 const glint=new T.MeshBasicMaterial({color:0xfffbe7});
 const eye=328.2,hub=81.84;
 const socket=[
  [338.1,86.63,86.78],[334.1,84.39,87.9],[331.8,80.21,88.31],
  [329.9,78.49,88.5],[326.1,77.58,88.93],[322.8,77.3,89.55],
  [318.6,77.37,90.9],[315.7,78.3,92.38],[311.5,80.96,93.83],[307.4,84.12,92.18]
 ];
 for(const s of [-1,1]){
  const at=(z:number,h:number,lift:number)=>point(z,h,s*(cheek(z,h)+lift));
  mesh(root,'Bare lores · eye to maxilla',surface(106,54,(u,v)=>{
   const [z,top,bottom]=section(socket,u),h=lerp(top,bottom,v)+.08*sin(u*109);
   const margin=fade(min(v,1-v),0,.21),line=exp(-(((h-(86.64+.004*(z-333)**2))/.81)**2));
   const dot=exp(-(((z-328)/6.21)**2)-(((h-82.1)/6.38)**2));
   const c=C(0xb7c789).lerp(C(0xdbc052),fade(u,.49,.89)*.89).lerp(C(0x858351),.43*dot);
   c.lerp(C(0x4f4c32),.63*fade(v,.58,.90));
   c.lerp(C(0x36362e),.92*line).lerp(C(0xe4e3da),.25*(1-margin));
   c.multiplyScalar(1+.059*sin(211*u+sin(64*v)*2)+.053*cos(247*v+111*u)+.032*sin(371*u-110*v));
   return [at(z,h,.066+.065*margin),c];
  }),membrane);
  mesh(root,'Extended line behind iris',surface(48,10,(u,v)=>{
   const z=337.5-u*24.7,h=86.97-.37*sin(u*PI)+.7*u*u+(v-.5)*1.07*sin(PI*u);
   return [at(z,h,.18),C(0x413831)];
  }),membrane);
  mesh(root,'Orbital rim · upper eyelid',surface(22,96,(u,v)=>{
   const a=TAU*v,r=lerp(2.50,3.86-.29*sin(a),u);
   const z=eye+r*cos(a)*(1+.19*u),h=hub-r*sin(a);
   const c=C(0x252623).lerp(C(0x8a8052),fade(u,.1,.39)).lerp(C(0xc5c788),fade(u,.38,.86));
   c.multiplyScalar(.93+.07*sin(a)+.08*cos(79*a+.9*u));
   return [at(z,h,.095+.29*sin(PI*u)+.31*(1-u)),c];
  },true),membrane);
  const anchor=cheek(eye,hub);
  const glassPoint=(dz:number,dh:number,dx:number)=>point(eye+dz,hub+dh,s*(anchor+.14*dz+.095*dh+dx));
  mesh(root,'Eye · gold radial iris and cornea',surface(40,112,(u,v)=>{
   const angle=TAU*v,r=.001+2.91*u;
   const c=C(0xe1b339).lerp(C(0xffdc60),fade(u,.48,.86));
   c.multiplyScalar(.93+.09*sin(87*angle+u*.7)+.056*cos(44*angle+u)+.051*sin(angle));
   c.lerp(C(0x232621),fade(u,.79,.96)).lerp(C(0x101619),1-fade(u,.434,.49));
   return [glassPoint(r*cos(angle),-r*sin(angle),.16+1.23*sqrt(max(.0,1-.94*u*u))),c];
  },true),eyeMaterial);
  lump(root,'Corneal catchlight',glassPoint(-.77,-.71,1.36),V(.136,.33,.34),glint);
 }
}

function legs(root:Obj,plume:Mat){
 const parts:G[]=[],claws:G[]=[],vertices=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,side:T.DoubleSide});
 const dark=metal(0x373a38,.81);
 for(const side of [-1,1]){
  const close=side<0,x=side*19,z=close?472:429;
  const hip=point(close?445:435,344,side*11),heel=point(close?482:442,481,side*21),ankle=point(z,610,x);
  const up=V(0,1,0);
  const a=heel.clone().sub(hip),b=ankle.clone().sub(heel);
  // The feathered trouser grades into a narrow bare tibia, not a separate thigh bead.
  mesh(root,'Feathered tibia',surface(42,32,(u,v)=>{
   const t=.544*u,angle=v*TAU,s=sin(angle),c=cos(angle),r=lerp(10.55,2.54,fade(u,.29,1.086))*(1+.017*sin(5*angle));
   const pos=hip.clone().addScaledVector(a,t+.0085*sin(3*angle)*u*u).add(V(r*c,0,r*s*1.11));
   return [pos,shade.clone().lerp(pale,.19+.27*u+.14*s).multiplyScalar(.42+.58*u).lerp(C(0x49494a),fade(u,.729,1))];
  },true),plume);
  for(const upper of [true,false]){
   const delta=upper?a:b,axis=delta.clone().normalize(),f=V(1,0,0).cross(axis).normalize(),l=axis.clone().cross(f);
   const start=upper?hip:heel;
   parts.push(surface(174,32,(u,v)=>{
    const t=upper?.39+.61*u:u,angle=TAU*v;
    const joint=upper?fade(u,.84,.99):1-fade(u,.0,.13);
    const groove=.5+.5*cos(TAU*(u*(upper?20.9:34.2)+.087*cos(2*angle)+.047*sin(u*51)));
    const plates=pow(groove,6)*fade(-cos(angle),-.55,.38);
    const r=(upper?3.07+.45*(1-u):2.67+.85*fade(u,.68,.98))+.111*cos(angle*5)+joint*1.41-.146*plates;
    const pos=start.clone().addScaledVector(delta,t).addScaledVector(f,r*cos(angle)).addScaledVector(l,r*.904*sin(angle));
    const c=C(0x303336).lerp(C(0x60605b),.24+.19*cos(angle*3+.15)+.1*sin(angle+.79));
    c.multiplyScalar(1-.39*plates+.08*cos(angle*9+24*u)+.117*cos(11*angle+103*u));
    return [pos,c];
   },true));
  }
  lump(root,'Hock',heel,V(4.09,5.93,4.74),dark);
  lump(root,'Toe base',ankle,V(5.58,4.72,6.27),dark);
  const axis=close?-.089:.096;
  const digits=[[-.72,41],[-.01,54],[.76,43],[2.95,29]];
  for(const [index,[angle,length]] of digits.entries()){
   const theta=axis+side*angle;
   const dir=V(sin(theta),0,cos(theta)),sideway=V(cos(theta),0,-sin(theta));
   const toe=(t:number)=>ankle.clone().addScaledVector(dir,t*length).addScaledVector(sideway,1.46*sin(t*PI))
     .addScaledVector(up,-3.5*fade(t,.0,.48)+.38*cos(t*TAU*2.91));
   const folds=[2.45,3.24,4.04,2.1][index];
   parts.push(surface(96,20,(u,v)=>{
    const a=TAU*v,wrinkle=.5+.5*cos(TAU*folds*u),groove=pow(.5+.5*cos(19*TAU*u+.41*cos(a*2)),5);
    const r=2.45-.965*u+.47*wrinkle-.098*groove;
    const p=toe(u).addScaledVector(sideway,r*cos(a)).addScaledVector(up,r*.87*sin(a));
    p.y=max(.02,p.y);
    const c=C(0x49483f).lerp(C(0x282b2d),.46+.43*sin(a));
    c.multiplyScalar(1-.28*groove+.11*wrinkle);
    return [p,c];
   },true));
   claws.push(surface(18,16,(u,v)=>{
    const a=TAU*v,r=1.63*(1-.995*pow(u,1.3));
    const p=toe(1).addScaledVector(dir,6.87*u).addScaledVector(sideway,r*cos(a)).addScaledVector(up,
      r*sin(a)+.62*sin(PI*u)-2.72*u*u);
    p.y=max(.015,p.y);
    return [p,C(0x2d2b28).lerp(C(0xa9a492),.63*u)];
   },true));
  }
 }
 batch(root,'Tarsus and four articulated toes on each foot',parts,vertices);
 batch(root,'Eight curved claw tips',claws,new T.MeshStandardMaterial({vertexColors:true,roughness:.47,side:T.DoubleSide}));
}

export function makeGreatEgret(){
 const root=new T.Group();root.name='大白鹭 · Ardea alba';root.scale.setScalar(scale);
 const bodyMaterial=plumage(),wingMaterial=plumage(true),pose=stretch();
 skin(root,pose,bodyMaterial);foldedWings(root,wingMaterial);wisps(root,pose);
 legs(root,bodyMaterial);
 const head=new T.Group();head.name='Closed bill · non-breeding plumage';root.add(head);
 head.position.copy(point(pose.dx,pose.dy)).sub(point(0,0));
 bill(head);bareParts(head);
 const station=(i:number)=>point(i,83).multiplyScalar(scale);
 return {root,face:station(308),eye:station(328),shoulder:point(459,359).multiplyScalar(scale),
  toes:point(454,552).multiplyScalar(scale)};
}
