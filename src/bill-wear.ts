import {grainBill} from './adult-cuticle';
import * as T from 'three';
import {random} from './loft';

const {smoothstep:fade,lerp,clamp}=T.MathUtils;
const cache=new Map<number,T.MeshStandardMaterial>();
const finish=[.48,.36,.42,.53,.44,.46];

// Pigment stays on the original loft. Bake one small, linear, mipmapped mask
// per jaw: R = exposed keratin, G = roughness, B = dried river sediment.
// Coordinates follow the horn, not the camera or the animation clock.
function marks(id:number,upper:boolean){
 const width=256,height=128,bytes=new Uint8Array(width*height*4);
 const rng=random(217+5021*id+(upper?0:761));
 const grain=Float32Array.from({length:4096},()=>rng()-.5);
 const sample=(x:number,y:number)=>grain[(x&63)+64*(y&63)];
 function noise(x:number,y:number){
  const i=Math.floor(x),j=Math.floor(y),a=fade(x-i,0,1),b=fade(y-j,0,1);
  return lerp(lerp(sample(i,j),sample(i+1,j),a),lerp(sample(i,j+1),sample(i+1,j+1),a),b);
 }
 // h rises away from the cutting edge on both jaws. x distinguishes
 // left from right, with no seam where the sides meet on the ridge.
 for(let j=0;j<height;j++){
  const angle=(upper?-1:1)*Math.PI*2*(j+.5)/height;
  const h=Math.sin(angle),x=Math.cos(angle);
  for(let i=0;i<width;i++){
   const u=(i+.5)/width,k=4*(j*width+i);
   const flake=noise(54*u+5*x,8*h),fibres=noise(24*u,26*h+4*x),dust=rng()-.5;
   const s=u+.022*flake+.011*dust, r=h+.17*flake+.08*fibres;
   const patch=(center:number,radius:number)=>1-fade(Math.abs(s-center)/radius,.35,1);
   const edge=(at:number,spread:number)=>1-fade(Math.abs(r-at)/spread,.15,1);
   let wear=0,silt=0;
   switch(id){
    case 0: // A long, broken run of rubbed cutting edge, still black at the point.
     wear=patch(.625+.035*x,.163)*edge(.24+.28*(s-.56),.235)*(upper?.34:.14);
     wear+=patch(.78-.018*x,.035)*edge(.28,.16)*.24;
     break;
    case 1: // A glossy spear with two offset, nicked planes on the upper jaw.
     wear=upper?.52*patch(.753+.026*x,.046)*edge(.61+.86*(s-.75),.32)
                 +.32*patch(.653-.014*x,.022)*edge(.31,.23)
               :.16*patch(.793,.056)*edge(.32,.22);
     break;
    case 2: // Almost pristine; a faint pale score just below the nostril.
     wear=patch(.464-.017*x,.113)*edge(.38-.61*(s-.45),.107)*(upper?.17:.04);
     break;
    case 3: // Ochre tide mark, deeper on the lower jaw; a narrow dried run above.
     silt=patch(.549+.047*x+.048*r,.152)*edge(.49,upper?.41:.61)*(upper?.38:.66);
     silt+=patch(.676-.046*r,.034)*edge(.67,.41)*.37;
     wear=patch(.557+.022*x,.087)*edge(.66,.114)*.13;
     break;
    case 5: // A young horn: a pale notch and fine scoring above the yellow gape.
     wear=upper?.32*patch(.689-.024*x,.038)*edge(.47+.93*(s-.69),.18)
          +.13*patch(.542+.03*x,.024)*edge(.59,.16):.08*patch(.749,.051)*edge(.44,.19);
     silt=upper?.12*patch(.447-.014*x,.021)*edge(.38,.15):.23*patch(.554+.062*x,.052)*edge(.61,.22);
     break;
    case 4: // The tip is burnished unevenly, with one flank worn farther back.
     wear=fade(s+.044*r+.028*x+.05*flake,upper?.783:.842,.965)*(.24+.18*r);
     silt=patch(.72+.035*x,.056)*edge(.42,.36)*(upper?.17:.33);
     break;
   }
   const breakup=fade(h,.015,.21)*(.84+.58*fibres+.39*dust+.48*flake);
   wear=clamp(wear*breakup,0,1);silt=clamp(silt*breakup,0,1);
   const rough=finish[id]+.065*fibres+.038*dust+.28*wear+.34*silt;
   bytes[k]=Math.round(255*wear);bytes[k+1]=Math.round(255*clamp(rough,0,1));
   bytes[k+2]=Math.round(255*silt);bytes[k+3]=255;
  }
 }
 const map=new T.DataTexture(bytes,width,height);
 map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
 map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
 map.needsUpdate=true;
 return map;
}

export function billMaterial(id:number,upper:boolean,detailed=false){
 const index=Number.isInteger(id)&&id>=0&&id<finish.length?id:0;
 const key=4*index+2*Number(upper)+Number(detailed),known=cache.get(key);
 if(known)return known;
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:1,
   roughnessMap:marks(index,upper),side:T.DoubleSide,bumpMap:detailed?grainBill(index,upper):null,bumpScale:.008});
 // Reuse the standard roughness sample, so the three channels stay registered
 // even when the bill recedes to a few pixels. Non-emissive in every light.
 material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.44,.449,.403),texelRoughness.r);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.245,.163,.084),texelRoughness.b);
   ${detailed?`
    float horn=texture2D(bumpMap,vBumpMapUv).r-.515;
    roughnessFactor=clamp(roughnessFactor+.36*horn,.21,.96);
    diffuseColor.rgb*=1.+.52*horn;
   `:''}
  `);
 };
 cache.set(key,material);return material;
}
