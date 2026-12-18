import * as T from 'three';
import {makeHeron} from './bird';
import type {HeronLook,Part} from './heron-look';
import {juvenileCoat,juvenileWing} from './young-coat';
import {C} from './loft';

const {PI,sin,cos,abs,exp}=Math,{smoothstep:fade}=T.MathUtils;
const cache=new WeakMap<T.BufferGeometry,T.BufferGeometry>();

function face(part:Part,u:number,a:number){
 if(part==='iris'){
  return C(0x793c16).lerp(C(0xd28a33),fade(u,.33,.62)).lerp(C(0xa45b1e),fade(u,.69,.92))
   .lerp(C(0x201718),fade(u,.79,.895)).multiplyScalar(1-.18*sin(a)+.095*cos(63*a+2*u)+.051*cos(14*a-4*u));
 }
 if(part==='socket'){
  return C(0x38261b).lerp(C(0xb18b4a),fade(u,.09,.51))
   .lerp(C(0x62442c),fade(u,.38,.84)).multiplyScalar(.92+.091*sin(a)+.035*sin(17*a));
 }
 const upper=part==='upper',h=sin(upper?-a:a);
 const groove=upper?exp(-((h-.58)**2)/.013)*fade(u,.15,.31)*(1-fade(u,.61,.903)):0;
 const horn=C(0x4a483d).lerp(C(0x333437),fade(u,.48,.83)).lerp(C(0x63605b),fade(h,.79,1)*.72);
 const olive=C(0xd6b659).lerp(C(0xeac962),fade(u,.31,.61)).lerp(C(0xafa253),1-fade(u,.17,.34));
 // The dark distal quarter is shared by both mandibles. The yellow lower
 // edge climbs into the gape and lores; it is not an all-yellow horn.
 const yellow=upper?1-fade(h,.13+.42*(1-fade(u,.23,.50)),.37+.53*(1-fade(u,.24,.43))):1;
 const edge=1-fade(u+.042*h+.009*sin(8*h+12*u),upper?.50:.61,upper?.70:.79);
 return horn.lerp(olive,yellow*edge).lerp(C(0x2b2420),1-fade(h,-.04,.13))
  .multiplyScalar(1-.62*groove+.029*cos(102*h+7*u)+.015*cos(108*u+4*a));
}

function paint(source:T.BufferGeometry,part:Part,hinge?:T.Vector3){
 const hit=cache.get(source);if(hit)return hit;
 // Bind-pose positions, skinning and morphs remain the original immutable
 // arrays. Allocate just the local pigment and, on folded wings, chart UVs.
 const g=new T.BufferGeometry();g.setIndex(source.index);
 for(const [key,attr] of Object.entries(source.attributes))g.setAttribute(key,attr);
 g.morphAttributes=source.morphAttributes;g.morphTargetsRelative=source.morphTargetsRelative;
 const pos=source.getAttribute('position'),uv=source.getAttribute('uv'),n=pos.count;
 const colors=new T.BufferAttribute(new Float32Array(3*n),3);
 const chart=hinge?new T.BufferAttribute(new Float32Array(2*n),2):null;
 for(let i=0;i<n;i++){
  const u=uv.getX(i),v=uv.getY(i),a=2*PI*v,q=sin(PI*(v-.5));
  let c:T.Color;
  if(hinge&&chart){
   const z=pos.getZ(i)+hinge.z,y=pos.getY(i)+hinge.y;
   chart.setXY(i,(.40-z)/1.52,1.25-y);
   // Top faces retain the actual vane-edge relief and central quill.
   const base=.90+.14*fade(y,.27,1.05);
   const light=part==='vane'?1-.26*fade(abs(q),.56,1)-.16*fade(u,.9,1)+.094*exp(-q*q/.017):.91;
   c=C(0xffffff).multiplyScalar(base*light);
  }else if(part==='fan'){
   const pale=fade(u,.864+.092*abs(q),.996);
   c=C(0x68534b).lerp(C(0x443a3c),fade(u,.19,.8))
    .lerp(C(0xd6b88e),pale).multiplyScalar(.96+.18*exp(-q*q/.017)-.26*fade(abs(q),.73,1));
  }else if(part==='tibia'||part==='shin'||part==='toe'){
   c=C(0x8d8247).lerp(C(0xbdbb76),.55+.28*(part==='toe'?sin(a):sin(a+.2))+.038*cos(94*u))
    .multiplyScalar(.97+.053*cos(70*u+.43*cos(a)));
   if(part==='tibia')c.lerp(C(0xc4ae91),fade(u,0,.39)).lerp(C(0x796353),.47*fade(u,.26,.5)*(.5+.5*cos(a*13+5*u)));
  }else c=face(part,u,a);
  colors.setXYZ(i,c.r,c.g,c.b);
 }
 g.setAttribute('color',colors);if(chart)g.setAttribute('uv',chart);
 cache.set(source,g);return g;
}

let look:HeronLook|undefined;
/** Bird 06. The original five birds never import this module or build its maps. */
export function makeYoungHeron(scene:T.Scene,anchor:T.Vector3,heading:number,size=1){
 look??={coat:juvenileCoat(),coverts:juvenileWing(),longCrests:false,paint,
    ankle:new T.MeshStandardMaterial({color:0xa79e53,roughness:.76})};
 return makeHeron(scene,anchor,heading,size,5,look);
}
