import * as T from 'three';
import {RIVER_KEY} from './route';

// The field is anchored to the same *direction* as the sky and water, never
// to the shadow light's moving position. All distances are frame heights.
const sun=new T.Vector3(...RIVER_KEY).normalize();
const {smoothstep}=T.MathUtils;
export function sunCue(camera:T.PerspectiveCamera,t:number) {
 const p=sun.clone().transformDirection(camera.matrixWorldInverse);
 if(p.z>=-1e-6)return {x:0,y:0,gap:Infinity,gain:0};
 p.applyMatrix4(camera.projectionMatrix);
 const gap=.5*Math.hypot(Math.max(0,Math.abs(p.x)-1)*camera.aspect,Math.max(0,Math.abs(p.y)-1));
 // Stage the entrance after the last feathers settle at 258.24, not over
 // the dance. The sun turns away before the next steps start at 261.10.
 const cue=smoothstep(t,258.27,259.14)*(1-smoothstep(t,259.36,260.97));
 return {x:p.x,y:p.y,gap,gain:cue*(1-smoothstep(gap,.169,.221))};
}

// Draw exactly once, after the main shot (never into Reflector). This is
// an artistic display-referred screen blend on the existing sRGB canvas:
// dst' = dst + veil * (1 - dst). White cannot clip, no second OETF/ACES.
// No captured screen, depth readback, external textures, or prior frames.
export function makeSolarVeil() {
 const screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const u={light:{value:new T.Vector2()},aspect:{value:16/9},strength:{value:0}};
 const mat=new T.ShaderMaterial({
  uniforms:u,toneMapped:false,depthTest:false,depthWrite:false,transparent:true,
  blending:T.CustomBlending,blendEquation:T.AddEquation,
  blendSrc:T.OneMinusDstColorFactor,blendDst:T.OneFactor,
  blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
  vertexShader:`varying vec2 ndc;
  void main(){ndc=position.xy;gl_Position=vec4(ndc,0.,1.);}`,
  fragmentShader:`varying vec2 ndc;
  uniform vec2 light;
  uniform float aspect,strength;
  void main(){
    vec2 d=.5*(ndc-light)*vec2(aspect,1.);
    float r2=dot(d,d);
    // A small warm shoulder and a broad, much weaker scatter lobe.
    // The source is outside the gate: no sun stamp or secondary ghosts.
    vec3 edge=vec3(.342,.232,.127)*exp2(-23.0*r2);
    vec3 spill=vec3(.067,.042,.023)*exp2(-9.6*r2);
    gl_FragColor=vec4((edge+spill)*strength,1.);
  }`
 });
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),mat);
 mesh.frustumCulled=false;screen.add(mesh);
 return {
  draw(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera,t:number) {
   if(renderer.getRenderTarget()!==null||t<=258.27||t>=260.97)return;
   const cue=sunCue(camera,t);
   if(cue.gain<=0)return;
   u.light.value.set(cue.x,cue.y);u.aspect.value=camera.aspect;u.strength.value=cue.gain;
   const clear=renderer.autoClear;
   renderer.autoClear=false;
   try{renderer.render(screen,ortho);}finally{renderer.autoClear=clear;}
  },
  dispose(){mesh.geometry.dispose();mat.dispose();}
 };
}
