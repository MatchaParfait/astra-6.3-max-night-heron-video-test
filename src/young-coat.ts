import * as T from 'three';
import {random} from './loft';

const {PI,sin,cos,abs,exp}=Math,{lerp,smoothstep:fade}=T.MathUtils;
const tau=2*PI;
type Brush=CanvasRenderingContext2D;

function paper(width:number,height:number){
 const c=document.createElement('canvas');c.width=width;c.height=height;
 return c.getContext('2d',{willReadFrequently:true})!;
}

// Layered, tapered brush. The pale tips in the references split into tufts;
// a corona of shorter barbs breaks the end and a single quill binds them.
function plume(ctx:Brush,rng:()=>number,x:number,y:number,dx:number,dy:number,
               width:number,bend:number,color:string,opacity:number,tip=false){
 const length=Math.hypot(dx,dy);
 ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(dy,dx));
 const axis=(t:number)=>bend*4*t*(1-t);
 ctx.fillStyle=ctx.strokeStyle=color;
 for(let j=0;j<3;j++){
  const r=width*[1.25,.96,.61][j];
  ctx.globalAlpha=opacity*[.29,.63,.61][j];
  ctx.beginPath();
  ctx.moveTo(0,0);
  ctx.bezierCurveTo(length*.32,axis(.32)-r*(tip?.17:.7),
   length*.72,axis(.72)-r*1.42,length,r*(tip?-.61:0));
  ctx.quadraticCurveTo(length*1.04,0,length,r*(tip?.55:0));
  ctx.bezierCurveTo(length*.66,axis(.66)+r*1.36,length*.22,axis(.22)+r*(tip?.14:.85),0,0);ctx.fill();
 }
 const count=Math.ceil(width*1.5);
 for(let i=0;i<count;i++){
  const dir=i%2?1:-1;
  const t=tip?.84+.19*rng():.31+.66*rng(),a=t*(.46+.32*rng());
  const spread=width*dir*(.39+.68*rng())*(tip?t:sin(PI*t));
  ctx.globalAlpha=opacity*(.28+.49*rng());ctx.lineWidth=.43+1.45*rng();
  ctx.beginPath();ctx.moveTo(length*a,axis(a)+.18*spread);
  ctx.quadraticCurveTo(length*(a+t)*.5,axis((a+t)*.5)+spread*.7,
    length*t,axis(t)+spread);ctx.stroke();
 }
 ctx.restore();
}

function finish(ctx:Brush,rng:()=>number,body:boolean){
 const {width:w,height:h}=ctx.canvas;
 const source=ctx.getImageData(0,0,w,h).data,out=ctx.createImageData(w,h);
 // Feather grain in bind-pose space only. Movement does not re-project spots.
 for(let y=0;y<h;y++){
  const Y=y*tau/h;
  const drift=body?sin(Y)*.36:.93;
  for(let x=0;x<w;x++){
   const j=4*(y*w+x),a=y+drift*x;
   const split=sin(a*1.31+.3*sin(.07*x))+.53*sin(a*.51)+.33*sin(a*2.1);
   const grain=(rng()-.5)*.073+split*.027+.022*cos(4.22*y+.36*x);
   const u=T.MathUtils.clamp(Math.round(x+split*1.28+1.3*cos(.19*y+.01*x)),0,w-1);
   const v=(h+Math.round(y+split*.58+1.05*sin(x*.11+Y*18)+1.12*cos(x*.029-Y*42)))%h;
   const s=4*(v*w+u);
   for(let k=0;k<3;k++)out.data[j+k]=source[s+k]*(1+grain);
   out.data[j+3]=255;
  }
 }
 ctx.putImageData(out,0,0);
 const tex=new T.CanvasTexture(ctx.canvas);tex.flipY=false;
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 if(body){tex.wrapT=T.RepeatWrapping;tex.offset.y=.5;}
 return tex;
}

/** Mantle chart: tail→bill in ribs, throat midline at a=0. Wrap on the
 * dorsal side, so no join can appear under the chin at full extension. */
export function juvenileCoat(){
 const w=2048,h=1536,X=w/26,Y=h/tau,ctx=paper(w,h),rng=random(48321);
 const paint=ctx.createImageData(w,h);
 const bell=(x:number,r:number)=>exp(-(x*x)/(r*r));
 for(let y=0;y<h;y++){
  const a=(y+.5-h/2)/Y,f=-cos(a);
  for(let x=0;x<w;x++){
   const i=4*(y*w+x),k=(x+.5)/X;
   const taper=fade(k,8.7,13.5),head=fade(k,15,19);
   const cheek=bell(k-19,3.7)*bell(f+.22,.42);
   const chin=fade(k,15,18)*(1-fade(f,-.7,-.14));
   const belly=(1-fade(k,7.4,11.6))*(1-fade(f,-.47,.34));
   const saddle=fade(f,-.70+.26*head,.52+.11*taper);
   const crown=fade(f,.16+.24*bell(k-21,.88),.55+.08*bell(k-21,1.2))*head;
   const deep=1-fade(k,3.7,6.4);
   const lore=fade(k,20.87,21.91)*(1-fade(k,24.3,25.4))*(1-fade(abs(f-.08+.061*(k-21)),.10,.27));
   const grain=1+.036*cos(a*27+sin(k*1.36))+.022*cos(a*53+sin(k*1.83)+k*.81);
   const tone=lerp((.965+.035*taper)*(1-.22*crown),.61,deep);
   const base=lerp(208+28*belly+18*chin,102-.9*head,saddle)+19*cheek;
   const warmth=(1-.62*belly)*(1-.61*chin);
   paint.data[i]=lerp(base*tone*grain,178,lore);
   paint.data[i+1]=lerp((base-21*warmth)*tone*grain,151,lore);
   paint.data[i+2]=lerp((base-38*warmth+7*saddle)*tone*grain,80,lore);
   paint.data[i+3]=255;
  }
 }
 ctx.putImageData(paint,0,0);
 function brush(k:number,a:number,end:number,b:number,width:number,bow:number,color:string,strength:number,tip=false){
  plume(ctx,rng,k*X,h/2+a*Y,(end-k)*X,(b-a)*Y,width,bow,color,strength,tip);
 }
 // Streaks are interrupted across successive feather tracts. Their routes
 // splay away from the chin; finer, paler lines take over on the nape.
 for(let i=-12;i<=12;i++){
  const lane=(i+.25+.53*(rng()-.5))*.15;
  const shift=(k:number)=>lane*(1+.097*fade(k,10,17))+.043*sin(.85*k+3.1*i);
  let k=8.5+3.15*rng();
  while(k<17.4){
   const end=Math.min(18.6,k+1.42+1.64*rng());
   const a=shift(k),b=shift(end)+.044*(rng()-.5);
   const strength=(.48+.31*rng())*fade(k,10.1,13.1)*(1-.56*fade(abs(a),.77,1.69));
   const width=(13+10*rng())*(1-.36*fade(k,13.2,17.5));
   const bend=(rng()-.5)*14;
   brush(end,b+.047,k,a+.049,width*1.36,bend,'#f3e5ca',strength*.83);
   brush(end,b,k,a,width,bend,rng()>.55?'#5b4033':'#715440',strength,true);
   brush(end,b,k+.44,a+.005,width*.38,bend*.6,'#382e2b',strength*.37);
   k=end+.57-.51*rng();
  }
 }
 // Finer overlapping breast barbs soften the interrupted larger blades.
 for(let j=0;j<920;j++){
  const k=10.2+8.6*rng(),a=3.15*(rng()-.5);
  const pale=rng()>.43;
  brush(k,a,k-.31-1.42*rng(),a-.028*a+.048*(rng()-.5),.9+3.8*rng(),rng()*6-3,
    pale?'#f3e7d3':'#734f3b',(.21+.32*rng())*fade(k,10,12.5),false);
 }
 // Fine pale shafts in the brown crown and shoulder.
 for(let j=0;j<680;j++){
  const sign=rng()>.5?1:-1,k=7+18.5*rng();
  const a=sign*(1.62+1.53*rng());
  const q=.35+1.93*rng(),w=1.2+4.4*rng()+(1-fade(k,13,18))*4;
  const pale=rng()>.37;
  brush(k,a,k-q,a+sign*(.09*rng()-.053),w,8*rng()-4,pale?'#ebc996':'#322625',
    (.23+.52*rng())*(k<14?.69:1),k<14);
 }
 // The eye is centred near rib 21, f=.18. Curved cheek and eyebrow
 // bands frame it without a white adult blaze or a separate hard cap.
 for(const s of [-1,1]){
  const arc=(a:number)=>s*Math.acos(-a);
  brush(22.6,arc(.07),16.4,arc(.33),26,19*s,'#41302a',.96);
  brush(22.9,arc(.3),17.6,arc(.50),17,-33*s,'#e9d1a8',.98);
  brush(21.7,arc(-.16),16.1,arc(.14),22,-8*s,'#eddbb4',.99);
  brush(21.8,arc(-.27),15.8,arc(-.09),13,12*s,'#614736',.94);
  brush(22.7,arc(-.53),17.3,arc(-.31),10,4*s,'#66463a',.78);
  for(let j=0;j<145;j++){
   const k=16+rng()*7.75,a=arc(-.66+1.19*rng());
   const shaft=k>20.9&&abs(cos(a)+.13)<.29;
   if(shaft)continue;
   const length=.51+1.67*rng();
   brush(k,a,k-length,a+s*(.028*length+.069*rng()),1.6+4*rng(),rng()*6-3,
     rng()<.54?'#5c4031':'#ebd7b2',.39+.58*rng());
  }
 }
 return finish(ctx,rng,true);
}

// Chart units are millimetres in the unposed folded wing, projected once
// from its actual relief. The visible side runs from (22,373) to (1464,903).
export function juvenileWing(){
 const ctx=paper(1520,1000),rng=random(1987);
 const shade=ctx.createLinearGradient(0,0,510,1000);
 shade.addColorStop(0,'#8c6b50');shade.addColorStop(.46,'#624b3d');
 shade.addColorStop(.7,'#554746');shade.addColorStop(1,'#453f41');
 ctx.fillStyle=shade;ctx.fillRect(0,0,1520,1000);
 const tip=(x:number,y:number,dx:number,dy:number,r:number,opacity:number,color:string)=>{
  const bend=(rng()-.5)*r*.51;
  plume(ctx,rng,x,y,dx,dy,r*1.18,bend,'#322b29',.34,true);
  plume(ctx,rng,x-3,y-6,dx,dy,r,bend,color,opacity,true);
  plume(ctx,rng,x-dx*.39,y-dy*.39,dx*1.25,dy*1.25,r*.12,bend*.62,'#f1d8b8',opacity*.83);
 };
 // The unspotted remiges occupy most of the lower and rear wing.
 for(let i=0;i<13;i++){
  const t=i/12,x=87+t*458,y=337-114*t;
  const dx=520+t*427,dy=520+91*t;
  plume(ctx,rng,x,y,dx,dy,43,71,'#382e32',.82,true);
  plume(ctx,rng,x,y,dx,dy,29,62,'#5e5050',.68,true);
  plume(ctx,rng,x,y,dx,dy,3,59,'#b1987e',.41);
 }
 tip(1290,770,99,103,28,.90,'#d9be9c');
 tip(1358,859,47,49,32,.91,'#ecdbbd');
 // Pale terminals of the greater coverts draw a shallow broken arc.
 for(let i=12;i>=0;i--){
  const t=i/12,x=200+956*t+14*rng(),y=648+308*t-420*t**4+20*rng();
  const dx=26+42*t,dy=62-19*t,length=3.8+.84*rng();
  plume(ctx,rng,x-dx*length,y-dy*length,dx*length,dy*length,55,21,'#50403c',.99,true);
  tip(x-dx,y-dy,dx,dy,24+10*rng(),.94,'#ecd9ba');
 }
 // Staggered long, buff, split drops near the shoulder; shorter near the
 // leading edge. Avoid white polka dots and any marks on the wing underside.
 for(let row=0;row<3;row++){
  const count=[14,14,12][row];
  for(let i=count-1;i>=0;i--){
   const t=i/(count-1),p=rng();
   const x=76+row*3+(906-119*row)*t+26*p+(row%2)*28;
   const y=488-112*row+(423-29*row)*t-301*t**3+32*(rng()-.5);
   const dx=6+56*t+10*rng(),dy=(96+40*rng()-32*t)*(1-.15*row);
   const r=(20+10*p)*(1-.135*row);
   plume(ctx,rng,x-dx*1.9,y-dy*1.81,dx*2,dy*1.88,r*1.86,6,'#584235',.94,true);
   tip(x-dx,y-dy,dx,dy,r,.99-.19*row,row===0?'#e1c29c':'#d4ab80');
  }
 }
 for(let i=0;i<10;i++){
  const t=i/9,x=218+887*t,y=203+395*t*t+29*rng();
  const dx=94+67*rng()+94*t,dy=96+62*t;
  plume(ctx,rng,x-dx*2,y-dy*2,dx*2,dy*2,45,-13,'#553f33',.92,true);
  tip(x-dx,y-dy,dx,dy,13+13*rng(),.8,t>.71?'#e7cca5':'#d7ac83');
 }
 return finish(ctx,rng,false);
}
