import * as T from 'three';
import {random} from './loft';

const {PI,abs,sin,cos,exp,sqrt}=Math;
const {lerp,smoothstep:fade,clamp}=T.MathUtils;
const grey=(value:number,alpha:number)=>`rgba(${value},${value},${value},${alpha})`;
function texture(bytes:Uint8Array,w:number,h:number,color=false,wrap=false){
 const tex=new T.DataTexture(bytes,w,h);
 if(color)tex.colorSpace=T.SRGBColorSpace;
 if(wrap)tex.wrapT=T.RepeatWrapping;
 tex.generateMipmaps=true;
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
 tex.anisotropy=4;tex.needsUpdate=true;
 return tex;
}
function field(w:number,h:number){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const cx=c.getContext('2d',{willReadFrequently:true})!;
 cx.fillStyle='#808080';cx.fillRect(0,0,w,h);
 return cx;
}
type Stamp={x:number;y:number;dx:number;dy:number;width:number;curve:number;strength:number;seed:number};
// Both fields depict the same feather tract. pigment controls only a small
// colour difference, height gives the very shallow overlap under moving light.
function feather(ctx:CanvasRenderingContext2D,s:Stamp,relief:boolean,offset=0){
 const run=Math.hypot(s.dx,s.dy),r=s.width,bend=s.curve,w=s.strength,phase=s.seed;
 const axis=(t:number)=>bend*4*t*(1-t);
 ctx.save();ctx.translate(s.x,s.y+offset);ctx.rotate(Math.atan2(s.dy,s.dx));
 const ramp=ctx.createLinearGradient(0,0,run,0);
 ramp.addColorStop(0,grey(125,0));
 ramp.addColorStop(.40,grey(relief?154:179,.52*w));
 ramp.addColorStop(.83,grey(relief?178:172,.68*w));
 ramp.addColorStop(.97,grey(relief?176:151,.63*w));
 ramp.addColorStop(1,grey(relief?160:144,.32*w));
 const shape=(scale:number)=>{
  ctx.beginPath();ctx.moveTo(0,0);
  ctx.bezierCurveTo(run*.34,axis(.33)-r*scale*.92,run*.72,axis(.72)-r*scale,run*.97,-r*scale*.18);
  ctx.quadraticCurveTo(run*1.06,r*scale*.11,run*.986,r*scale*.33);
  ctx.bezierCurveTo(run*.74,axis(.73)+r*scale*.93,run*.32,axis(.32)+r*scale*.56,0,0);ctx.closePath();
 };
 if(relief){
  // Little steps under the next feather, never a geometry displacement.
  ctx.fillStyle=grey(77,.31*w);ctx.translate(run*.048,r*.145);shape(1.06);ctx.fill();
  ctx.translate(-run*.048,-r*.145);
 }else{
  ctx.fillStyle=grey(77,.26*w);ctx.translate(run*.061,r*.185);shape(1.08);ctx.fill();
  ctx.translate(-run*.061,-r*.185);
 }
 ctx.fillStyle=ramp;shape(1);ctx.fill();
 const count=Math.ceil(run*.26);
 for(let i=0;i<count;i++){
  const side=i%2?1:-1,t=.22+.775*(i+.5)/count;
  const cut=sin(phase+i*2.272),tip=t+.023*cut,start=t-.15-.058*cut;
  ctx.strokeStyle=grey((i%5<2?70:219),w*(relief?.28:.37)*(.53+.47*abs(cut)));
  ctx.lineWidth=.47+abs(cut)*.72;
  ctx.beginPath();ctx.moveTo(run*start,axis(start)+side*r*.077);
  ctx.quadraticCurveTo(run*(start*.41+tip*.59),axis((start+tip)*.5)+side*r*.51,
   run*tip,axis(tip)+side*r*(.60+.28*cut)*sqrt(Math.max(0,sin(PI*t))));ctx.stroke();
 }
 // The quill tapers and disappears in soft head/neck tracts.
 ctx.strokeStyle=grey(relief?215:199,w*(relief?.31:.26));ctx.lineWidth=Math.max(.65,.085*r);
 ctx.beginPath();ctx.moveTo(run*.20,axis(.20));ctx.quadraticCurveTo(run*.62,1.73*bend,run*.91,axis(.91));ctx.stroke();
 ctx.restore();
}

type Coat={albedo:T.DataTexture;structure:T.DataTexture};
let coatMemo:Coat|undefined;
export function adultMantleFinish(source:T.DataTexture){
 if(coatMemo)return coatMemo;
 const {width:w,height:h,data}=source.image,old=data as Uint8Array;
 const pigment=field(w,h),lift=field(w,h),rng=random(61877),stamps:Stamp[]=[];
 const dia=(x:number)=>2*PI*x/h;
 for(let j=0;j<34;j++){
  const y=(j+.11+.34*rng())*h/34;
  const a=dia(y),saddle=fade(-cos(a),.13,.67);
  for(let x=160+68*rng();x<w*.995;){
   const k=26*x/w,head=fade(k,16,20),trunk=fade(k,4,9)*(1-fade(k,15,18));
   const brow=.56+.44*fade(abs(-cos(a)-.20),.07,.34);
   const scale=1+.88*saddle*trunk-.45*head;
   const length=(35+43*rng())*scale,halfwidth=(4.4+5.3*rng())*scale;
   const drift=sin(a)*(-.35-.09*trunk+.21*head)*length;
   const freq=.57+.41*rng();
   stamps.push({x:x+16*(rng()-.5),y:y+(rng()-.5)*h*.016,dx:-length,
    dy:drift+13*(rng()-.5),width:halfwidth,curve:(rng()-.5)*halfwidth*.68,
    strength:(.43+.48*saddle)*freq*(.62+.38*brow),seed:rng()*26});
   x+=length*(.47+.26*rng());
  }
 }
 // A handful of longer, softly swept coverts behind the skull. The leading
 // brim of the crown and white face use the small feathers above, not these.
 for(let j=0;j<17;j++){
  const v=.295+.41*(j+.15*rng())/16,a=v*2*PI;
  for(let i=0;i<5;i++){
   const x=w*(.29+i*.061+.016*(rng()-.5)),d=78+87*rng()+22*i/5;
   stamps.push({x,y:h*v+(rng()-.5)*28,dx:-d,dy:-d*.32*sin(a)+12*(rng()-.5),
    width:11+12*rng(),curve:14*(rng()-.5),strength:.62+.37*rng(),seed:rng()*19});
  }
 }
 stamps.sort((a,b)=>a.x-b.x);
 for(const s of stamps){
  const extent=abs(s.dy)+s.width*2+abs(s.curve);
  for(const [ctx,relief] of [[pigment,false],[lift,true]] as const){
   feather(ctx,s,relief);
   if(s.y<extent)feather(ctx,s,relief,h);
   if(s.y+extent>h)feather(ctx,s,relief,-h);
  }
 }
 const p=pigment.getImageData(0,0,w,h).data,height=lift.getImageData(0,0,w,h).data;
 const chroma=new Uint8Array(old.length),structure=new Uint8Array(old.length);
 for(let j=0;j<h;j++){
  const a=dia(j),cir=-cos(a);
  for(let x=0;x<w;x++){
   const z=4*(j*w+x),dark=1-fade(old[z+1],63,149);
   const fine=sin(2.18*j+.23*x*sin(a)+.28*sin(x*.053+19*a));
   const down=(rng()-.5)*.020+.018*fine;
   const pigment=(p[z]-128)/(dark>.5?156:227);
   const warmth=.029*exp(-((x/w-.68)**2)/.013)*(1-fade(cir,-.58,.3));
   const tint=1+pigment+down;
   chroma[z]=clamp(old[z]*tint*(1+.021*dark+warmth),0,255);
   chroma[z+1]=clamp(old[z+1]*tint,0,255);
   chroma[z+2]=clamp(old[z+2]*tint*(1-.044*dark-.48*warmth),0,255);
   chroma[z+3]=255;
   const fiber=1.95*fine+1.4*cos(3.14*j+.42*x*sin(a)+.67*cos(x*.10+p[z]*.15));
   structure[z]=clamp(125+(height[z]-127)*1.055+fiber,16,246);
   structure[z+1]=clamp(224-27*dark-.66*(height[z]-128)+3*down,145,243);
   structure[z+3]=255;
  }
 }
 return coatMemo={albedo:texture(chroma,w,h,true,true),structure:texture(structure,w,h,false,true)};
}

const columns=4,rows=3,slotX=352,slotY=192,border=3;
export type Tier='covert'|'secondary'|'scapular'|'primary';
export type VaneSample={vertices:number;id:number;tier:Tier};
const slots:Record<Tier,readonly [number,number,number]>={covert:[0,1,2],secondary:[3,4,5],scapular:[6,7,8],primary:[9,10,11]};
let wingMemo:Coat|undefined;
export function adultWingFinish(){
 if(wingMemo)return wingMemo;
 const w=columns*slotX,h=rows*slotY,albedo=new Uint8Array(w*h*4),structure=new Uint8Array(albedo.length);
 for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
  const id=row*columns+col,randomness=random(1899+id*412);
  const tuft=Array.from({length:13},()=>randomness());
  const prim=id>=9,mantle=id>=6&&!prim,short=id<3;
  for(let y=0;y<slotY;y++){
   const v=clamp((y-border)/(slotY-2*border-1),0,1),q=sin(PI*(v-.5)),rq=abs(q);
   const skew=.131+.054*tuft[0]+.04*(q>0?.64:1.44);
   const rachis=Math.sign(q)*(rq*rq)*.13;
   for(let x=0;x<slotX;x++){
    const u=clamp((x-border)/(slotX-2*border-1),0,1);
    const z=4*((row*slotY+y)*w+col*slotX+x);
    const shaftWidth=lerp(prim?.036:.061,.010,u),central=exp(-((q+.024*sin(PI*u))**2)/(shaftWidth**2));
    const splits=sin((81+26*tuft[1])*u+2.47*q+tuft[2]*4)*sin(8.19*u-3.07*q+.51*id);
    const shift=skew*rq+rachis+.0037*sin(26*u+4*q);
    const vanePhase=(u-shift)*(short?53:71)+.37*sin(19*u-3.1*q+id)+.21*sin(43*u+7*q+id*.37);
    const band=.60*sin(2*PI*vanePhase)+.19*sin(4*PI*vanePhase-1.3)+.17*splits;
    const softSplit=(.5+.5*sin(82*u+14*q+1.4*sin(33*u+5*q)+id))**6
      * (.4+.6*fade(splits,-.23,.58))*fade(rq,.30,.78)*fade(u,.16,.81);
    const lip=exp(-((rq-(.94+.025*splits))**2)/.00113)*fade(u,.28,.70);
    const edge=fade(rq,.73,.99),tip=fade(u,.865,.987);
    const slightNick=splits*tip*edge;
    const tassel=(1-fade(u,.24,.42))*(1-fade(rq,.5,.91))*.4+.6;
    const sheen=sin(u*6.1+q*1.8)*.045+sin(8.9*u+q*5.1+id)*.035;
    const curve=.14*(1-q*q)+.03*q-.09*edge;
    const nearTip=(u<.965?1:1-.64*fade(u,.965,1))*(.5+.5*(1-fade(rq,.59,1)));
    const base=.838+sheen*(mantle?.57:.68)+.022*tassel*band+.049*nearTip*central
     +(prim?.037:.047)*tip-(mantle?.047:.065)*edge+.012*slightNick+.029*lip-.062*softSplit;
    albedo[z]=clamp(255*(base+.016*tip),0,255);
    albedo[z+1]=clamp(255*(base+.005*tip),0,255);
    albedo[z+2]=clamp(255*(base-.014*tip),0,255);
    albedo[z+3]=255;
    structure[z]=clamp(124+173*curve+7.4*band+25*central*nearTip-19*edge-10*tip+7*slightNick+7*lip-6*softSplit,0,255);
    structure[z+1]=clamp((mantle?202:219)+14*edge+9*tip-22*nearTip*central+5*splits,0,255);
    structure[z+3]=255;
   }
  }
 }
 return wingMemo={albedo:texture(albedo,w,h,true),structure:texture(structure,w,h)};
}


const adultGeo=new WeakMap<T.BufferGeometry,T.BufferGeometry>();
/** Attach a different patch of the vane atlas to each existing feather. The
 * arrays used by articulation/raycasting are shared and remain read-only. */
export function adultVanes(source:T.BufferGeometry,samples:readonly VaneSample[]){
 const known=adultGeo.get(source);
 if(known)return known;
 const g=new T.BufferGeometry();
 g.setIndex(source.index);
 for(const [key,attr] of Object.entries(source.attributes))g.setAttribute(key,attr);
 g.morphAttributes=source.morphAttributes;g.morphTargetsRelative=source.morphTargetsRelative;
 const uv0=source.getAttribute('uv'),c0=source.getAttribute('color'),n=uv0.count;
 const uv=new T.BufferAttribute(new Float32Array(2*n),2),c=new T.BufferAttribute(new Float32Array(3*n),3);
 let i=0;
 for(const {vertices,id,tier} of samples){
  const slot=slots[tier][id%3],cx=(slot%columns)*slotX,cy=Math.floor(slot/columns)*slotY;
  const rand=random(517+id*243),value=.968+.147*rand(),warm=.037*(rand()-.4);
  for(let k=0;k<vertices;k++,i++){
   const u=uv0.getX(i),v=uv0.getY(i),edge=abs(sin(PI*(v-.5)));
   uv.setXY(i,(cx+border+.5+u*(slotX-2*border-1))/(columns*slotX),
    (cy+border+.5+v*(slotY-2*border-1))/(rows*slotY));
   const multiplier=value*(1.30+.058*sin(PI*u)-.083*fade(edge,.52,1))*(1+.055*fade(u,.69,.96));
   c.setXYZ(i,multiplier*c0.getX(i)*(1.05+warm),multiplier*c0.getY(i)*(1.015+warm*.4),
    multiplier*c0.getZ(i)*(.992-.43*warm));
  }
 }
 if(i!==n)throw new Error('Wing patches must account for every feather vertex.');
 g.setAttribute('color',c);g.setAttribute('uv',uv);adultGeo.set(source,g);
 return g;
}

export function finishVane(cloth:T.MeshStandardMaterial){
 const wing=adultWingFinish();cloth.map=wing.albedo;cloth.bumpMap=wing.structure;
 cloth.bumpScale=.0104;cloth.roughness=1;cloth.roughnessMap=wing.structure;
}
