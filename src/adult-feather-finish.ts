import * as T from 'three';
import {adultWingFinish} from './adult-feathers';
import {random} from './loft';

type Zone='body'|'wing'|'base';
type Paint={albedo:T.DataTexture,normal:T.DataTexture,flow:T.DataTexture,surface:T.DataTexture};
const {abs,exp,cos,sin,PI,round,min,max,sqrt}=Math;
const {smoothstep:fade,lerp}=T.MathUtils;
const byte=(n:number)=>max(0,min(255,round(n)));
const fields=new WeakMap<T.DataTexture,Paint>();
const texture=(data:Uint8Array,w:number,h:number,rgb=false,loop=false)=>{
 const t=new T.DataTexture(data,w,h);
 if(rgb)t.colorSpace=T.SRGBColorSpace;
 if(loop)t.wrapT=T.RepeatWrapping;
 t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
 t.anisotropy=8;t.needsUpdate=true;return t;
};

// The body chart goes from tail to forehead; v=0/1 meets under the breast.
// Draw irregular bundles, not independently lit hair or another outline.
// Preserve v wrap by copying crossing strokes to both chart ends.
function downTracts(w:number,h:number){
 const r=random(789253),c=document.createElement('canvas');c.width=w;c.height=h;
 const ctx=c.getContext('2d',{willReadFrequently:true})!;
 ctx.fillStyle='rgb(128 128 128)';ctx.fillRect(0,0,w,h);ctx.lineCap='round';
 const stroke=(shade:number,a:number,px:number)=>{
  ctx.globalAlpha=a;ctx.lineWidth=px;ctx.strokeStyle='rgb('+shade+','+shade+','+shade+')';ctx.stroke();
 };
 // Two scales: occlusion at overlapping tips, then small soft clumps.
 for(const fine of [false,true]){
  const count=fine?19000:3450;
  for(let i=0;i<count;i++){
   const x=(.02+.994*r())*w,y=r()*h,a=y*2*PI/h;
   const back=fade(-cos(a),.22,.67),head=fade(x/w,.59,.82);
   const long=(1-.46*head)*(1+.40*back*(1-head));
   const l=(fine?17+49*r():62+72*r())*long,s=(fine?1.7+3*r():7+12*r())*long;
   const curve=(r()-.5)*s+.02*l*sin(a);
   const sweep=-sin(a)*(.30+.33*head+.16*sin(x/w*PI*3))+(r()-.5)*.25;
   const ink=r(),level=.56+.44*r();
   const n=fine?3:11;
   // Store each stroke before drawing a seam copy so it has identical jitter.
   const lines=Array.from({length:n},(_,j)=>{
    const p=(j+.4*r())/n*2-1;
    return {p,x0:r()*.31,x1:.97-.29*p*p+.12*r(),shade:r()<.48?15:247,
     a:(fine?.12+.37*r():.09+.23*r())*level,b:(r()-.5)*s*.28,width:.66+r()*1.35};
   });
   const ext=s*2+abs(l*sweep)+abs(curve);
   for(const offset of [0,...(y<ext?[h]:y+ext>h?[-h]:[])]){
    ctx.save();ctx.translate(x,y+offset);ctx.transform(-1,sweep,0,1,0,0);
    if(!fine){
     ctx.beginPath();ctx.moveTo(.32*l,.48*s);
     ctx.quadraticCurveTo(.86*l,curve+.95*s,l*1.009,.19*s);
     stroke(12,.30*level,s*.46);
     ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(.55*l,curve,.94*l,0);
     stroke(94+ink*89,.54*level,s*1.21);
    }
    for(const t of lines){
     ctx.beginPath();ctx.moveTo(l*t.x0,t.p*.20*s);
     ctx.quadraticCurveTo(.64*l,curve+t.p*s+t.b,l*t.x1,t.p*s*.56+t.b);
     stroke(t.shade,t.a,t.width);
    }
    ctx.restore();
   }
  }
 }
 return ctx.getImageData(0,0,w,h).data;
}

function chart(map:T.DataTexture,structure:T.DataTexture,body:boolean):Paint{
 const prior=fields.get(map);if(prior)return prior;
 const {width:w,height:h}=map.image;
 const rgb=map.image.data as Uint8Array,src=structure.image.data as Uint8Array;
 const buffer=()=>new Uint8Array(4*w*h);
 const albedo=buffer(),flow=buffer(),surface=buffer(),normal=buffer();
 const height=new Float32Array(w*h),down=body?downTracts(w,h):null;
 // Aperiodic 1-D value noise along a vane. Adjacent barbs form small groups.
 const rnd=random(65944),perms=Float32Array.from({length:4096},()=>2*rnd()-1);
 const noise=(x:number)=>{
  const j=Math.floor(x),s=x-j;
  return lerp(perms[j&4095],perms[(j+1)&4095],s*s*(3-2*s));
 };
 const cloud=(x:number,y:number)=>{
  const j=Math.floor(y),p=y-j;
  return lerp(noise(x+j*131),noise(x+(j+1)*131),p*p*(3-2*p));
 };
 for(let y=0;y<h;y++){
  const a=2*PI*y/h,sv=sin(a);
  for(let x=0;x<w;x++){
   const k=y*w+x,i=k*4;
   let grain:number,gloss:number,bend:number,shine:number,rough:number,dark:number,tone:number;
   if(down){
    const u=x/w,head=fade(u,.55,.82);
    dark=(1-fade(rgb[i+1],63,151))*(1-fade(u,.86,.985));
    // Split pigment from relief. A light tip need not be a shiny tip.
    const tuft=(down[i]-128)/70,old=(src[i]-125)/45;
    const fiber=.82*tuft+.22*old;
    grain=fiber*(.145+.139*dark);
    const neck=fade(u,.36,.60)*(1-fade(u,.72,.89));
    tone=.998+.163*dark-.012*neck*(1-dark);
    height[k]=.52*tuft+.19*old;
    bend=sv*(.30+.33*head+.16*sin(u*PI*3))+.14*tuft;
    gloss=.096+dark*(.29+.115*tuft+.075*old);
    shine=.12+.59*dark;
    rough=.973-.215*dark-.039*old-.048*tuft;
   }else{
    // Mirrors adultVanes' 4 × 3 layout: covert, secondary, scapular, primary.
    const ix=x%352,iy=y%192,id=Math.floor(x/352)+4*Math.floor(y/192);
    const u=max(0,min(1,(ix-3)/345)),v=max(0,min(1,(iy-3)/185));
    const q=sin(PI*(v-.5)),r=abs(q),short=id<3,outer=id>=9;
    const side=q>0?1:-1,key=id*277+side*53;
    const shaft=q+.049*sin(u*PI)*sin(id*7.2+u*2.3);
    const ridge=exp(-(shaft*shaft)/((.048-.031*u)**2));
    const arch=(.18+.038*sin(9.72*id)+.02*side)*r+.115*r*r;
    const warp=.012*sin(15*u+q*1.4+id)+.01*noise(u*11+q*.87+key);
    const axis=(u-arch+warp)*(short?196:244)+key;
    // Irregular short barb fans fall away before reaching the rachis.
    // A full-length pair would read as repeated parquet chevrons.
    const wisps=cloud(u*8.5+key,r*22+u*.9+.55*sin(u*7+key));
    const groups=cloud(axis*.28,r*11.5+key);
    const barbs=cloud(axis+.78*wisps+.4*groups,q*4+key);
    const fine=cloud(axis*1.6+.8*groups,q*9+id);
    const edge=fade(r,.69,.99),tip=fade(u,.81,.998);
    const lip=exp(-((r-(.91+.031*wisps))**2)/.0025);
    const split=fade(-barbs,.62,.98)*fade(r,.31,.84)*(.28+.72*fade(groups,-.58,.69));
    const band=(.74*barbs+.16*groups+.61*fine)*fade(abs(shaft),.036,.29)+.40*wisps;
    const vane=(.60+.40*fade(u,.06,.32))*(1-.38*edge);
    dark=id>=6&&id<9?1:outer?.33:0;
    grain=(.071*band+.044*(.5-u)+.041*lip-.076*split)*vane-.051*edge
        +.019*ridge-.024*tip+.010*cloud(q*9+id*5,u*4);
    // Replace the regular, closely spaced bands of the old albedo map.
    tone=.835+.04*dark+.028*cos(6.8*u+id+q*1.35);
    height[k]=.43*band+.12*ridge+.25*lip-.44*split+.10*(1-r*r);
    bend=side*fade(r,0,.2)*(.51+.27*r+.10*groups);
    gloss=.19+.12*dark+.055*barbs+.037*ridge-.04*edge;
    shine=.38+.29*dark;rough=.906-.108*dark-.036*groups-.046*ridge+.025*edge;
   }
   for(let channel=0;channel<3;channel++){
    const base=body?rgb[i+channel]:255;
    const tint=body?(channel===0?1-.019*dark:channel===2?1+.012*dark:1):
           (channel===0?.976:channel===1?.995:1.016);
    albedo[i+channel]=byte(base*tint*(tone+grain));
   }
   albedo[i+3]=255;
   // G=roughness; A=relative specular intensity. Never used as opacity.
   surface[i+1]=byte(255*min(.998,max(.66,rough)));
   surface[i+3]=byte(255*min(.59,max(.045,gloss)));
   const axis=127/sqrt(1+bend*bend);
   flow[i]=byte(128+axis);flow[i+1]=byte(128+axis*bend);
   flow[i+2]=byte(255*shine);flow[i+3]=255;
  }
 }
 // Taper the height derivative at cell borders, wrap the throat seam and
 // prefilter signed normal vectors in UV space. No screen/time noise.
 for(let y=0;y<h;y++){
  const up=(body?(y+h-1)%h:max(0,y-1))*w,down=(body?(y+1)%h:min(h-1,y+1))*w;
  for(let x=0;x<w;x++){
   const k=y*w+x,i=k*4;
   const taper=body?1:fade(min(x%352,351-x%352,y%192,191-y%192),0,4);
   const s=taper*(body?.37:.28);
   const nx=s*(height[k-Number(x>0)]-height[k+Number(x<w-1)]),ny=s*(height[up+x]-height[down+x]);
   const scale=127/sqrt(1+nx*nx+ny*ny);
   normal[i]=byte(128+scale*nx);normal[i+1]=byte(128+scale*ny);
   normal[i+2]=byte(128+scale);normal[i+3]=255;
  }
 }
 const result={albedo:texture(albedo,w,h,true,body),normal:texture(normal,w,h,false,body),
  flow:texture(flow,w,h,false,body),surface:texture(surface,w,h,false,body)};
 fields.set(map,result);return result;
}

// The underlying wing roll is visible alongside the mantle, particularly
// from behind. Cover it too: otherwise the old smooth indigo strip remains
// between two feathered surfaces. Its U axis runs opposite to the body.
let wingRoll:T.DataTexture|undefined;
function rollAlbedo(){
 if(wingRoll)return wingRoll;
 const w=1116,h=726,tufts=downTracts(w,h),a=new Uint8Array(w*h*4);
 for(let i=0;i<a.length;i+=4){
  a[i]=a[i+1]=a[i+2]=byte(207+(tufts[i]-128)*1.05);a[i+3]=255;
 }
 const tex=texture(a,w,h,true,true);
 tex.offset.x=1;tex.repeat.x=-1;
 return wingRoll=tex;
}

const materialCache=new WeakMap<T.MeshStandardMaterial,T.MeshPhysicalMaterial>();
function adultMaterial(source:T.MeshStandardMaterial,zone:Zone){
 const prior=materialCache.get(source);if(prior)return prior;
 const layer=zone==='base'?null:chart(source.map as T.DataTexture,source.bumpMap as T.DataTexture,zone==='body');
 const m=new T.MeshPhysicalMaterial({side:source.side,vertexColors:source.vertexColors,
  roughness:.99,metalness:0,clearcoat:0,specularIntensity:1});
 if(layer){
  m.map=layer.albedo;m.roughnessMap=layer.surface;m.specularIntensityMap=layer.surface;
  m.normalMap=layer.normal;m.normalScale.setScalar(.85);
  m.anisotropy=.86;m.anisotropyMap=layer.flow;
  // Anisotropic GGX assumes two orthonormal tangents. On the folded
  // mantle and wingtip UVs, derivative-based TBN may be highly skewed;
  // using those axes as-is produces isolated hot pixels even at high
  // roughness. Project onto the perturbed surface, then orthonormalize.
  m.onBeforeCompile=shader=>{
   const mark='#include <lights_physical_fragment>';
   if(!shader.fragmentShader.includes(mark))throw Error('Expected r180 physical material chunk.');
   shader.fragmentShader=shader.fragmentShader.replace(mark,mark+`
    #ifdef USE_ANISOTROPY
     vec3 tractAxis=material.anisotropyT-normal*dot(material.anisotropyT,normal);
     float axisLength2=dot(tractAxis,tractAxis);
     vec3 pole=abs(normal.z)<0.92?vec3(0.,0.,1.):vec3(0.,1.,0.);
     vec3 axis=normalize(axisLength2>1e-6?tractAxis:cross(pole,normal));
     material.anisotropyT=axis;
     material.anisotropyB=cross(normal,axis);
     material.alphaT=mix(pow2(material.roughness),material.alphaT,smoothstep(.0001,.012,axisLength2));
    #endif
   `);
  };
 }else{
  m.map=rollAlbedo();m.color.setScalar(1.59);
  m.bumpMap=source.bumpMap;m.bumpScale=source.bumpScale;m.specularIntensity=.185;
 }
 materialCache.set(source,m);return m;
}

type Part=T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
const prepared=new WeakSet<T.Object3D>();
function eligible(o:T.Object3D|undefined):o is Part{
 return o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial;
}

/** The approved dry-feather finish (study B). Opt in only for a detailed
 * adult in the receiving cut; compatibility calls on juvenile and legacy
 * rigs are no-ops. No geometry, motion, lighting or sound is touched. */
export function applyAdultFeatherFinish(root:T.Object3D):number{
 if(prepared.has(root))return 7;
 const mantle=root.getObjectByName('Continuous folded throat, crown, back & wedge');
 if(!eligible(mantle)||!mantle.material.roughnessMap||
    mantle.material.bumpMap!==mantle.material.roughnessMap)return 0;
 const atlas=adultWingFinish().albedo,parts=new Map<Part,Zone>([[mantle,'body']]);
 root.traverse(o=>{
  if(!eligible(o)||o.material.map!==atlas)return;
  parts.set(o,'wing');
  if(o.parent?.children[1]!==o)return;
  const cover=o.parent.children[0];
  if(!eligible(cover)||!cover.morphTargetInfluences?.length)throw Error('Missing folded wing.');
  parts.set(cover,'base');
 });
 if(parts.size!==7)throw Error('Expected the approved detailed adult rig.');
 // Prepare before any mutation. The optics are material-local; call before
 // setting renderer-specific clipping/custom reflection on a particular actor.
 const colors=[...parts].map(([part,zone])=>[part,adultMaterial(part.material,zone)] as const);
 for(const [part,material] of colors)part.material=material;
 prepared.add(root);return parts.size;
}
