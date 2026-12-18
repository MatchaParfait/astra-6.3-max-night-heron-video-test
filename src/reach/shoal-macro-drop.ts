import * as T from 'three';
import {RIVER_KEY} from './route';
import type {CatchCue} from './shoal-catch-a';

type Rig=Pick<ReturnType<CatchCue['mount']>,'impacts'|'drops'>;
const up=new T.Vector3(0,1,0);
const gravity=20.5;
const {exp,cos,sin,sqrt}=Math;

/** The drop is sampled from the *existing* bill tip event, not a duplicate
 * keyed to the camera. Inactive samples still provide a safe aim point. */
export function makeMacroDrop(rig:Rig){
 const e=rig.impacts[5],old=rig.drops[5];
 if(!e||!old||Math.abs(e.at-52.355)>.00001)throw Error('Expected the first lower-bill water bead');
 function sample(t:number){
  const age=t-e.at,d=T.MathUtils.clamp(age,0,e.life);
  const center=e.p.clone().addScaledVector(e.v,d).addScaledVector(up,-.5*gravity*d*d);
  // A released vertical ligament recoils through a slightly oblate state.
  // Cross-section compensates for elongation, keeping the same volume.
  const stretch=1+.204*exp(-d/.038)*cos(d*123-.19)+.023*exp(-d/.018)*sin(d*213);
  return {center,radius:e.r/sqrt(stretch),axialRadius:e.r*stretch,visible:age>=0&&age<e.life};
 }
 const uniforms={
   shape:{value:new T.Vector4()},axis:{value:new T.Vector3()},
   sun:{value:new T.Vector3(...RIVER_KEY).normalize()},
   resolution:{value:new T.Vector2(1,1)},optics:{value:0},
   sceneRGB:{value:null as T.Texture|null},softRGB:{value:null as T.Texture|null},
 };
 const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader});
 const mesh=new T.Mesh(new T.SphereGeometry(1,160,112),material);
 mesh.visible=false;
 mesh.name='Shallows · one released bead';
 function apply(t:number,enabled:boolean,optics=1){
  const state=sample(t);
  mesh.visible=enabled&&state.visible&&optics>0;
  old.visible=state.visible&&!mesh.visible;
  if(!mesh.visible)return;
  const d=t-e.at;
  mesh.position.copy(state.center);
  mesh.scale.set(state.radius,state.axialRadius,state.radius);
  uniforms.axis.value.copy(mesh.scale);
  uniforms.shape.value.set(.222*exp(-d/.014)+.046*exp(-d/.053)*sin(181*d),
    .048*exp(-d/.036)*cos(217*d),-.078*exp(-d/.028),-.058*exp(-d/.028));
  uniforms.optics.value=T.MathUtils.clamp(optics,0,1);
 }
 function setReference(sceneRGB:T.Texture,width:number,height:number,softRGB?:T.Texture){
  uniforms.sceneRGB.value=sceneRGB;uniforms.softRGB.value=softRGB??sceneRGB;
  uniforms.resolution.value.set(width,height);
 }
 return {mesh,sample,apply,setReference};
}

// Object-space pear profile shared by entry shading, exit-surface ray hits
// and actual geometry. The sheared tip follows the retreating lower jaw.
const form=`
 uniform vec4 shape;
 uniform vec3 axis;
 float widthAt(float y){return 1.-shape.x*y+shape.y*(y*y-.2);}
 vec3 gradient(vec3 p,out float f){
   float h=widthAt(p.y);
   vec2 x=(p.xz-shape.zw*p.y)/h;
   f=dot(x,x)+p.y*p.y-1.;
   float j=dot(x,shape.zw+x*(2.*shape.y*p.y-shape.x))/h;
   return vec3(x.x/h,p.y-j,x.y/h);
 }
`;
const vertexShader=form+`
 varying vec3 here,viewRay;
 varying vec2 focal;
 void main(){
   here=position;
   here.xz=position.xz*widthAt(position.y)+shape.zw*position.y;
   vec4 p=modelViewMatrix*vec4(here,1.);
   viewRay=p.xyz;
   focal=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
   gl_Position=projectionMatrix*p;
 }`;
const fragmentShader=form+`
 varying vec3 here,viewRay;
 varying vec2 focal;
 uniform sampler2D sceneRGB,softRGB;
 uniform vec2 resolution;
 uniform vec3 sun;
 uniform float optics;

 // A short, light-facing caustic. The separation comes from the angular
 // deviation of the three water bands (one internal return); a small
 // broadening keeps it legible as the surface rolls past the sun.
 vec3 caustic(vec3 i,vec3 n,float facing){
   vec3 l=sun-i*dot(i,sun);
   float gain=length(l);
   float side=dot(n,l/max(gain,.0001));
   float arc=smoothstep(.59,.96,-side)*smoothstep(.12,.61,gain);
   vec3 eta=vec3(1.330,1.334,1.341);
   vec3 inc=acos(sqrt((eta*eta-1.)/3.));
   vec3 dev=2.*inc-4.*asin(sin(inc)/eta);
   vec3 gap=dev-dev.y;
   float focus=facing-.349+.068*(1.+side)+.30*shape.x*n.y+.023*dot(sun,i);
   float pixel=max(.011,.33*fwidth(facing));
   vec3 z=(focus+2.08*gap)/pixel;
   vec3 bands=exp(-.5*z*z);
   // A concentrated ray on one side of the arc follows the key as the
   // camera orbits. Width can never collapse below one display pixel.
   float across=dot(n,cross(i,sun))/max(.0001,gain)+.208;
   vec2 q=vec2(across/max(.022,fwidth(across)),(focus-.047)/max(.029,fwidth(facing)));
   float peak=dot(q,q);
   vec3 glint=vec3(1.,.92,.75)*(3.9*exp(-.74*peak)+.54*exp(-.068*peak));
   return arc*(vec3(1.12,.90,.78)*bands+vec3(.38,.215,.093)*exp(-91.*focus*focus)+glint);
 }
 vec3 otherSide(vec3 p,vec3 direction,out vec3 outward){
   // Aim through the ellipsoid, then solve its actual pinching surface.
   vec3 v=normalize(direction/axis);
   vec3 q=p-v*(2.*dot(p,v));
   float e;
   for(int j=0;j<3;j++){
     vec3 g=gradient(q,e);
     q-=v*(.5*e/max(.17,dot(g,v)));
   }
   outward=normalize(gradient(q,e)/axis);
   return q;
 }
 float F(float a){
   return .02037+.97963*pow(1.-clamp(a,0.,1.),5.);
 }
 float powerOfSun(vec3 ray){
   vec3 d=ray-sun;
   float r=dot(d,d);
   return 258.*exp(-r*1030.)+18.*exp(-r*173.)+1.8*exp(-r*28.);
 }
 // Offscreen directions must not stretch a clamped screen edge. Extend
 // the local river plane into the same sunset, hills and reed silhouette.
 vec3 riverAir(vec3 r){
    float sky=clamp(r.y,0.,1.);
    float amber=exp(-1.25*length(r-sun));
    vec3 horizon=mix(vec3(.839,.713,.677),vec3(1.,.755,.47),amber);
    vec3 air=mix(horizon,vec3(.43,.533,.625),smoothstep(.01,.43,sky));
    air=mix(air,vec3(.19,.28,.406),smoothstep(.35,.85,sky));
    float bearing=dot(r.xz,vec2(.724,.689));
    float ridges=.098+.024*sin(bearing*18.)+.012*cos(bearing*39.)+.006*sin(bearing*97.);
    float crowns=.055+.021*sin(bearing*28.+1.2)+.010*sin(bearing*70.)+.004*cos(bearing*117.);
    vec3 valley=mix(vec3(.058,.09,.125),vec3(.22,.171,.185),smoothstep(.026,.11,sky));
    air=mix(valley,pow(air,vec3(2.2)),smoothstep(ridges-.008,ridges+.012,sky));
    air=mix(vec3(.026,.039,.032),air,smoothstep(crowns-.016,crowns+.020,sky));
    float waves=.012*sin(r.y*104.+bearing*18.)+.007*cos(bearing*57.+7.*r.y);
    vec3 water=mix(vec3(.053,.094,.11),vec3(.21,.304,.355),
        .37+.4*smoothstep(-.80,0.,r.y)+waves*5.);
    water=mix(water,vec3(.57,.437,.33),exp(-12.*abs(r.y+waves+.096)));
    return mix(water,air,smoothstep(-.015,.014,r.y));
 }
 vec3 through(vec3 ray,vec3 exitPos){
   // Use the outgoing ray on a short focal field for the actual scene.
   // Border fade is angular; scene texels stay attached to the river.
   vec3 viewPoint=viewRay+mat3(viewMatrix)*((exitPos-here)*axis+ray*(axis.x*17.8));
   vec2 uv=.5+1.18*focal*viewPoint.xy/max(.001,-viewPoint.z);
   float edge=max(abs(uv.x-.5),abs(uv.y-.5));
   float blend=(1.-smoothstep(.29,.5,edge))*smoothstep(.0,.03,-viewPoint.z);
   uv=clamp(uv,.002,.998);
   float footprint=length(fwidth(uv)*resolution);
   // Retain the real motion and bright flank, not the aliased V of the
   // far-away tail. The reference is prefiltered before optical inversion.
   float lod=max(0.,log2(max(1.,resolution.y*.015)));
   vec3 body=textureLod(sceneRGB,uv,lod).rgb;
   vec3 scene=mix(body,texture2D(softRGB,uv).rgb,
                  .69+.28*smoothstep(1.7,7.,footprint));
   return mix(riverAir(ray),scene,blend);
 }
 float path(vec3 i,vec3 n,float ior,vec3 band){
   vec3 a=refract(i,n,1./ior);
   vec3 back;
   vec3 p=otherSide(here,a,back);
   vec3 b=refract(a,-back,ior);
   float t=dot(b,b); // 0 when the first exit is totally reflected
   vec3 internal=reflect(a,back),returnN;
   vec3 p2=otherSide(p,internal,returnN);
   vec3 escaped=refract(internal,-returnN,ior);
   float bounce=mix(1.,F(dot(b,back)),t);
   vec3 amber=vec3(1.,.815,.586);
   vec3 transmitted=through(b,p)+amber*powerOfSun(b);
   vec3 secondary=riverAir(escaped)+amber*powerOfSun(escaped);
   float depth=length((p-here)*axis)/axis.x;
   vec3 attenuate=exp(-depth*vec3(.037,.009,.008));
   return dot(band,attenuate*((1.-bounce)*transmitted+bounce*secondary));
 }
 void main(){
   float error;
   vec3 n=normalize(gradient(here,error)/axis);
   vec3 i=normalize(viewRay*mat3(viewMatrix));
   vec3 outside=reflect(i,n);
   vec3 highlight=riverAir(outside)+vec3(1.,.84,.64)*powerOfSun(outside);
   // Projected entrance pupil within the thick close-focus lens. Keep the
   // reflected solar point and the outside of the water on the real ray.
   vec3 pupil=normalize(vec3(viewRay.xy*.31,viewRay.z)*mat3(viewMatrix));
   vec3 inside=vec3(path(pupil,n,1.330,vec3(1,0,0)),
                    path(pupil,n,1.334,vec3(0,1,0)),
                    path(pupil,n,1.341,vec3(0,0,1)));
   float facing=clamp(dot(-i,n),0.,1.);
   // Desaturate the deep-blue overhead sky toward a silver water return.
   float lumi=dot(inside,vec3(.268,.614,.118));
   inside=mix(inside,vec3(lumi),.165)*vec3(1.14,1.07,1.01);
   float glancing=dot(outside,sun);
   float cap=pow(max(0.,glancing),7.);
   vec3 gold=vec3(1.,.76,.47);
   vec3 mirrorSun=normalize(vec3(sun.x+.067,-sun.y,sun.z+.091));
   float echo=max(0.,dot(outside,mirrorSun));
   float spark=pow(echo,213.)+.10*pow(echo,15.);
   inside+=vec3(.006,.007,.008)+.109*gold*cap+.128*gold*spark;
   // A bounded, grazing return from sunlit shallow water, under the
   // primary glint. This uses a world-space reflected direction.
   float line=dot(outside,normalize(vec3(sun.x,.04,sun.z)));
   float phase=dot(outside.xz,vec2(.67,.72));
   float h=outside.y-.048+.018*sin(phase*6.)+.009*cos(phase*11.+shape.x*6.);
   float light=exp(-54.*abs(h))*smoothstep(.60,1.,line)*(.64+.28*sin(8.*phase+shape.x*4.));
   float shade=exp(-5.2*abs(h-.14))*smoothstep(-.65,.93,line);
   inside*=1.-.47*shade;
   inside+=gold*light*.50;
   // Sharpen water's dark reflection beside the translucent edge.
   float band=exp(-90.*pow(abs(facing-.21),2.));
   inside*=1.-.43*band;
   vec3 col=mix(inside,highlight,F(facing))+caustic(i,n,facing);
   // At ordinary scale let the unwarped river show through the centre.
   // The sky and river shaders are already graded (the lens tracks this
   // in alpha). Never tone-map their straight-through component twice.
   vec4 plate=texture2D(sceneRGB,gl_FragCoord.xy/resolution);
   float cover=.20+.55*pow(1.-facing,1.85);
   vec3 small=.75*plate.rgb+.25*riverAir(outside)+.008*gold*powerOfSun(outside);
   gl_FragColor=vec4(mix(mix(plate.rgb,small,cover),max(col,vec3(.0)),optics),1.);
   #include <tonemapping_fragment>
   gl_FragColor.rgb=mix(gl_FragColor.rgb,plate.rgb,(1.-optics)*(1.-cover)*(1.-plate.a));
   #include <colorspace_fragment>
 }`;
