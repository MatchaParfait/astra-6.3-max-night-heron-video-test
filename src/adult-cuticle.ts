import * as T from 'three';
import {random} from './loft';
const {PI,exp,sin,cos,abs}=Math;
const {smoothstep:fade}=T.MathUtils;
const cache=new Map<number,T.Texture>();
function build(w:number,h:number,raster:(u:number,v:number)=>number){
 const bytes=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=4*(y*w+x),g=Math.round(T.MathUtils.clamp(raster((x+.5)/w,(y+.5)/h),0,255));
  bytes[i]=bytes[i+1]=bytes[i+2]=g;bytes[i+3]=255;
 }
 const t=new T.DataTexture(bytes,w,h);
 t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
 t.anisotropy=2;t.needsUpdate=true;return t;
}
/** Fine horn score and pitting layered below the existing individual wear mask. */
export function grainBill(id:number,upper:boolean){
 const key=2*id+Number(upper);
 const known=cache.get(key);if(known)return known;
 const rng=random(6917+key*293);
 const broken=Array.from({length:24},()=>[.08+.86*rng(),rng()*2*PI,.018+.086*rng(),.008+.034*rng(),2+15*rng()]);
 const bump=build(512,192,(u,v)=>{
  const a=2*PI*v,h=sin((upper?-1:1)*a),amp=fade(h,-.04,.27)*(1-.74*fade(u,.86,.999));
  const crown=6*sin(118*a+3.1*sin(6.3*u+13*a))+5*cos(209*a+1.7*sin(34*u+6*a));
  let score=0;
  for(const [x,y,w,d,s] of broken){
   const across=sin((a-y-.081*(u-x))*0.5);
   if(abs(across)>d*1.9||abs(u-x)>w*2.22)continue;
   score+=s*exp(-((u-x)**2)/(w*w)-(across*across)/(d*d));
  }
  return 132+(crown-score+(rng()-.5)*9+2.7*sin(u*167+a*31))*amp;
 });
 cache.set(key,bump);return bump;
}
let scales:T.Texture|undefined;
export function shinGrain(){
 if(scales)return scales;
 return scales=build(320,160,(u,v)=>{
  const a=2*PI*v, front=.44+.56*fade(sin(a),-.27,.69);
  const run=PI*2*u*11+.42*cos(a)+.26*sin(PI*u*18)+.33*cos(a*2.0+u*12);
  const shield=fade(cos(run),.74,.973)*front;
  const small=fade(cos(a*8.0+PI*.47*cos(run/2)+.58*u),.75,.95);
  return 154-39*shield-19*small*(1-front*.48)+8*cos(run+.4)*front+2*sin(a*23+92*u);
 });
}
