import * as T from 'three';
import type {makeMacroDrop} from './shoal-macro-drop';

// A single point of view. The fish, backlit banks and reflected sky are
// captured without the bead, and stay animated throughout the refocus.
// The droplet material can sample both the sharp and the defocused image.
type Layer=ReturnType<typeof makeMacroDrop>;
const vertexShader=`
varying vec2 coord;
void main() {
  coord=uv;
  gl_Position=vec4(position.xy,0.,1.);
}`;
// Keep non-finite single-pixel returns out of the mip chain. Defocus
// otherwise spreads one bad sample along a complete iris-sized patch.
// Protect the low-precision fallback and preserve the original alpha mask.
const guardFragment=`
uniform sampler2D rawScene;
varying vec2 coord;
bool valid(vec4 a){return all(lessThanEqual(abs(a),vec4(65504.)));}
void main(){
  ivec2 pos=ivec2(gl_FragCoord.xy);
  vec4 col=texelFetch(rawScene,pos,0);
  if(!valid(col)){
    vec4 sum=vec4(0.);float weight=0.;
    for(int dx=-1;dx<=1;dx++)for(int dy=-1;dy<=1;dy++){
      vec4 v=texelFetch(rawScene,clamp(pos+ivec2(dx,dy),ivec2(0),textureSize(rawScene,0)-1),0);
      if(valid(v)){sum+=v;weight+=1.;}
    }
    col=weight>0.?sum/weight:vec4(.10,.11,.12,0.);
  }
  gl_FragColor=clamp(col,vec4(0.),vec4(8.,8.,8.,1.));
}`;
const diskFragment=`
uniform sampler2D sharp;
uniform vec2 resolution;
uniform float iris;
varying vec2 coord;
void main() {
  // Circular aperture with a mild cat's eye near the field stops. A mip
  // resolves the gaps between sample points. The kernel rotates smoothly
  // across the field, never per-frame: stills and reverse seeks agree.
  vec2 edge=(coord-.5)*vec2(1.38,.9);
  float radius=mix(.006,.083,iris);
  vec2 span=radius*vec2(resolution.y/resolution.x,1.);
  float lod=max(.0,log2(max(1.,radius*resolution.y*.31)));
  vec4 sum=vec4(0.);
  vec2 axis=normalize(vec2(1.,.1)+.35*edge);
  for(int i=0;i<32;i++){
    float u=(float(i)+.5)/32.;
    vec2 p=axis*sqrt(u);
    p-=.38*dot(p,edge)*edge;
    sum+=textureLod(sharp,coord+span*p,lod);
    axis=mat2(-.737368879,.675490294,-.675490294,-.737368879)*axis;
  }
  gl_FragColor=sum/32.;
}`;
const filmFragment=`
uniform sampler2D sharp,soft;
uniform float iris;
varying vec2 coord;
void main(){
  vec4 clearWorld=texture2D(sharp,coord);
  vec4 plate=texture2D(soft,coord);
  vec4 raw=mix(clearWorld,plate,smoothstep(0.,.52,iris));
  gl_FragColor=vec4(raw.rgb,1.);
  #include <tonemapping_fragment>
  // Only PBR materials in the regular scene use ACES. Preserve the
  // original water/sky radiance rather than applying ACES a second time.
  gl_FragColor.rgb=mix(raw.rgb,gl_FragColor.rgb,clamp(raw.a,0.,1.));
  #include <colorspace_fragment>
}`;

export function makeMacroOptics(renderer:T.WebGLRenderer,scene:T.Scene,drop:Layer){
 const size=new T.Vector2();
 const plane=new T.PlaneGeometry(2,2),screen=new T.OrthographicCamera(-1,1,1,-1,0,2);
 const kind=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType;
 const raw=new T.WebGLRenderTarget(4,4,{type:kind});
 const sharp=new T.WebGLRenderTarget(4,4,{type:kind,depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
 const soft=new T.WebGLRenderTarget(4,4,{type:kind,depthBuffer:false});
 const uniforms={rawScene:{value:raw.texture},sharp:{value:sharp.texture},soft:{value:soft.texture},resolution:{value:size},iris:{value:0}};
 function quad(fragmentShader:string){
   const s=new T.Scene(),mesh=new T.Mesh(plane,new T.ShaderMaterial({
     vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false
   }));
   mesh.frustumCulled=false;
   s.add(mesh);
   return s;
 }
 const guard=quad(guardFragment),aperture=quad(diskFragment),film=quad(filmFragment),front=new T.Scene();
 front.add(drop.mesh);
 // Mark the two pre-graded opaque background shaders in a spare RT
 // channel. No edit to the original set, jaw, light or reflector layer.
 for(const o of scene.children){
   if(!(o instanceof T.Mesh))continue;
   if(!('isReflector' in o)&&!(o.geometry instanceof T.SphereGeometry&&o.material.side===T.BackSide))continue;
   const mat=o.material;
   if(!(mat instanceof T.ShaderMaterial)||mat.transparent)continue;
   mat.fragmentShader=mat.fragmentShader.replace('#include <colorspace_fragment>',
     '#include <colorspace_fragment>\n#ifndef TONE_MAPPING\n gl_FragColor.a=0.;\n#endif\n');
 }
 function draw(camera:T.PerspectiveCamera,iris:number){
   if(!drop.mesh.visible&&iris<.0001){
     renderer.render(scene,camera);
     return;
   }
   renderer.getDrawingBufferSize(size);
   raw.setSize(size.x,size.y);
   sharp.setSize(size.x,size.y);
   soft.setSize(Math.ceil(size.x/3),Math.ceil(size.y/3));
   uniforms.iris.value=iris;
   drop.setReference(sharp.texture,size.x,size.y,soft.texture);
   const target=renderer.getRenderTarget(),clear=renderer.autoClear;
   try {
     renderer.setRenderTarget(raw);
     renderer.render(scene,camera);
     renderer.setRenderTarget(sharp);
     renderer.render(guard,screen);
     renderer.setRenderTarget(soft);
     renderer.render(aperture,screen);
     renderer.setRenderTarget(target);
     renderer.render(film,screen);
     renderer.autoClear=false;
     if(drop.mesh.visible)renderer.render(front,camera);
   } finally {
     renderer.autoClear=clear;
     renderer.setRenderTarget(target);
   }
 }
 return {draw};
}

// The other two droplets cross close to the lens on the way back. Use
// the source rig's own geometry, transforms and landings, with smoother
// contours, a translucent core and a small sun return instead of white
// opaque pearls. The untouched A camera retains its original materials.
export function supportDrops(drops:T.Mesh[],sun:T.Vector3){
 const originals=drops.map(obj=>({mat:obj.material,geo:obj.geometry}));
 const round=new T.SphereGeometry(1,56,40);
 const water=new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   uniforms:{sun:{value:sun.clone().normalize()}},
   vertexShader:`
     varying vec3 n,v;
     void main(){
       n=normalMatrix*normal;
       vec4 p=modelViewMatrix*vec4(position,1.);
       v=-p.xyz;
       gl_Position=projectionMatrix*p;
     }`,
   fragmentShader:`
     varying vec3 n,v;
     uniform vec3 sun;
     void main(){
       vec3 N=normalize(n),V=normalize(v);
       vec3 R=reflect(-V,N)*mat3(viewMatrix);
       float f=pow(1.-clamp(dot(N,V),0.,1.),3.);
       float a=clamp(dot(R,sun),0.,1.);
       float hot=pow(a,145.)+.23*pow(a,45.);
       float gold=pow(max(0.,dot(vec3(.1,-.81,.578),N)),29.);
       vec3 color=mix(vec3(.072,.132,.16),vec3(.38,.506,.63),smoothstep(-.3,.32,R.y));
       color=mix(color,vec3(.065,.085,.086),exp(-180.*R.y*R.y));
       color+=vec3(1.,.686,.36)*(hot*4.+gold*1.4);
       gl_FragColor=vec4(color,clamp(.21+.76*f+hot+.48*gold,0.,1.));
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
 });
 return (enhance:boolean)=>{
   drops.forEach((obj,i)=>{
     obj.geometry=enhance?round:originals[i].geo;
     obj.material=enhance?water:originals[i].mat;
   });
 };
}
