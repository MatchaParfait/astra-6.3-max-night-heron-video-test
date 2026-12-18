import * as T from 'three';
import {RIVER_KEY} from './route';
import type {CatchCue} from './shoal-catch-a';

type Rig=ReturnType<CatchCue['mount']>;
type Vec=T.Vector3;
type Three=readonly [number,number,number];
type Drift={
 id:string; start:number; at:number; radius:number; wet:'bill'|'wash'|readonly [number,number];
 trail:Three; recoil:Three; carry:number; seed:number; tubing?:boolean;
};
type Drop={
 spec:Drift; mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>;
 origin:Vec; speed:Vec; prior:Vec; anchor:(t:number)=>Vec; hit:number; loom:T.Mesh<T.BufferGeometry,T.ShaderMaterial>|null;
};
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const up=V(0,1,0),G=20.5,dispersion=V(...RIVER_KEY).normalize();
const {lerp,smoothstep:soften}=T.MathUtils;
const startAt=46.80;

// Source times follow the A3 grip and hold. Early water wings remain on
// their existing ballistic arc; this is capillary water from the wet fish
// and the underside of the raised short bill, not new water from the sky.
const plan:readonly Drift[]=[
 {id:'bill-blade',start:52.438,at:52.518,radius:.0179,wet:'bill',trail:[.027,-.064,.039],
  recoil:[1.24,.04,2.24],carry:.255,seed:1.7,tubing:true},
 {id:'deep-flank',start:52.407,at:52.482,radius:.0122,wet:[.35,.76],trail:[.036,-.045,.030],
  recoil:[1.58,-.02,2.39],carry:.262,seed:3.11,tubing:true},
 {id:'silver-run',start:52.471,at:52.546,radius:.0109,wet:[.75,.66],trail:[-.006,-.092,.040],
  recoil:[1.32,.02,1.61],carry:.18,seed:9.21,tubing:true},
 // Exact source rig #6 leading-edge drip, same ballistic inputs.
 {id:'nose-wash',start:52.452,at:52.497,radius:.0129,wet:'wash',trail:[0,0,0],
  recoil:[0,0,0],carry:0,seed:7.2,tubing:true},
 {id:'thin-wake',start:52.398,at:52.464,radius:.0078,wet:'bill',trail:[-.017,-.036,-.007],
  recoil:[-.56,-.18,1.37],carry:.27,seed:4.3},
 {id:'low-chip',start:52.435,at:52.487,radius:.0046,wet:[.73,.62],trail:[.019,-.035,.009],
  recoil:[-.32,.22,.94],carry:.246,seed:5.01},
 {id:'outer-chip',start:52.446,at:52.502,radius:.0049,wet:[.31,.84],trail:[.047,-.038,.038],
  recoil:[1.74,.08,2.44],carry:.197,seed:1.23},
 {id:'neck-offshoot',start:52.437,at:52.510,radius:.0068,wet:'bill',trail:[-.031,-.063,.008],
  recoil:[.20,.39,1.33],carry:.271,seed:7.4},
 {id:'skin-thread',start:52.489,at:52.554,radius:.0033,wet:[.90,.78],trail:[.018,-.064,.032],
  recoil:[1.47,-.10,1.93],carry:.177,seed:6.04},
 {id:'high-spark',start:52.495,at:52.568,radius:.0058,wet:'bill',trail:[.011,-.072,.027],
  recoil:[.53,.25,1.44],carry:.223,seed:2.46},
];

type Plate={sceneRGB:T.IUniform<T.Texture|null>;softRGB:T.IUniform<T.Texture|null>;resolution:T.IUniform<T.Vector2>;plateReady:T.IUniform<number>};
const fresh=():Plate=>({sceneRGB:{value:null},softRGB:{value:null},resolution:{value:new T.Vector2(1,1)},plateReady:{value:0}});
const geometry=new T.SphereGeometry(1,112,80);
const thinGeometry=new T.SphereGeometry(1,52,32);
const K=33,J=12;
const vShader=`
 varying vec3 N,W;
 void main(){
  vec4 p=modelMatrix*vec4(position,1.);W=p.xyz;
  N=(normalMatrix*normal)*mat3(viewMatrix);
  gl_Position=projectionMatrix*viewMatrix*p;
 }
`;
const fShader=`
 varying vec3 N,W;
 uniform vec3 sun;
 uniform float amount;
 void main(){
  vec3 n=N*inversesqrt(max(1e-7,dot(N,N))),i=normalize(W-cameraPosition);
  if(!gl_FrontFacing)n=-n;
  vec3 r=reflect(i,n);
  float glint=exp(-68.*dot(r-sun,r-sun));
  float f=pow(1.-clamp(dot(-i,n),0.,1.),3.);
  vec3 color=mix(vec3(.12,.23,.27),vec3(.49,.62,.71),smoothstep(-.18,.73,r.y));
  color+=vec3(1.,.75,.45)*glint*2.42;
  gl_FragColor=vec4(color,amount*(.23+.61*f+.17*glint));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }
`;
function rudimentaryWater(){
 return new T.ShaderMaterial({vertexShader:vShader,fragmentShader:fShader,transparent:true,depthWrite:false,
  uniforms:{sun:{value:dispersion},amount:{value:0},shell:{value:new T.Vector4()},axes:{value:V()},rot:{value:new T.Matrix3()},
   detail:{value:0}}});
}
function tube(){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(new Float32Array((K+1)*J*3),3).setUsage(T.DynamicDrawUsage));
 const index:number[]=[];
 for(let i=0;i<K;i++)for(let j=0;j<J;j++){
  const p=i*J+j,q=i*J+(j+1)%J;
  index.push(p,q,p+J,q,q+J,p+J);
 }
 g.setIndex(index);
 const mat=rudimentaryWater();mat.side=T.DoubleSide;mat.forceSinglePass=true;
 const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;mesh.visible=false;
 return mesh;
}
// Load an actual point from the finished fish's skin grid, not a screen
// corner or a point that might later drift inside the prop on its parent.
function anchorFor(fry:Rig,mark:Drift['wet']){
 if(mark==='bill')return (t:number)=>fry.lower(t).add(V(0,-.0017,0));
 const body=fry.holder.children[0].children[0] as T.Mesh<T.BufferGeometry>;
 const uv=body.geometry.getAttribute('uv'),p=body.geometry.getAttribute('position');
 const aim=mark==='wash'?[.873,.50]:mark;
 let best=Infinity,idx=0;
 for(let k=0;k<uv.count;k++){
  const dist=Math.abs(uv.getX(k)-aim[0])+Math.abs(uv.getY(k)-aim[1]);
  if(dist<best){idx=k;best=dist;}
 }
 const ref=V().fromBufferAttribute(p,idx);
 return (_t:number)=>body.localToWorld(ref.clone());
}
function trajectory(d:Drop,t:number){
 const elapsed=t-d.spec.at;
 const drag=d.spec.radius<.007?.575:.264;
 const march=-Math.expm1(-drag*elapsed)/drag;
 const p=d.origin.clone().addScaledVector(d.speed,march);
 p.y=d.origin.y+d.speed.y*elapsed-.5*G*elapsed*elapsed;
 return p;
}
function shapeAt(d:Drop,t:number){
 const dt=t-d.spec.at;
 const mounted=dt<0;
 const head=mounted?d.anchor(t):null;
 const phase=soften(t,d.spec.start,d.spec.at);
 const p=mounted?head!.clone():trajectory(d,t);
 if(mounted){
  // d.offset is the frozen mouth/fish-relative trail. Surveying the
  // current attachment after actors.pose keeps the sheet connected.
  const off=V(...d.spec.trail);
  const duration=d.spec.at-d.spec.start;
  const q=T.MathUtils.clamp((t-d.spec.start)/duration,0,1);
  // Match the tangent of detached flight at the last instant of the
  // connected neck. The neighbouring fish surface is still accelerating.
  const junction=q*q*(q-1.)*duration;
  p.addScaledVector(off,.19+.81*phase).addScaledVector(d.speed.clone().sub(d.prior),junction);
 }
 const kern=mounted?.57+.43*phase:1;
 const time=Math.max(0,dt),rate=55.+8.4*Math.cos(d.spec.seed);
 const shape=mounted?.76+.39*phase:Math.exp(-time/.091)*Math.cos(rate*time+.22)*.93-.025;
 const stretch=Math.max(.73,1.+shape);
 const x=d.spec.radius*kern/Math.sqrt(stretch);
 const under=V(...d.spec.trail).negate().normalize();
 const fan=V(-d.speed.x,.55-.06*d.speed.y+2.9*time,-d.speed.z).normalize()
    .lerp(up,.58+.30*soften(time,0,.15)).normalize();
 const axis=mounted?head!.clone().sub(p).normalize():under.lerp(fan,soften(time,0,.048)).normalize();
 return {p,x,y:d.spec.radius*kern*stretch,z:x*(.91+.11*Math.sin(d.spec.seed)),
   axis,shape,phase,mounted,dt};
}
function writeTube(d:Drop,shape:ReturnType<typeof shapeAt>,t:number,alpha:number){
 const m=d.loom!;
 const age=t-d.spec.at;
 const tail=age>0;
 const live=t>d.spec.start+.003&&age<.024;
 m.visible=live&&alpha>0;
 if(!m.visible)return;
 const a=d.anchor(t),phase=shape.phase;
 const toward=tail?d.origin.clone().sub(d.anchor(t)):shape.p.clone().sub(a);
 if(tail)toward.multiplyScalar(.26*(1.-soften(age,0,.024)));
 else toward.addScaledVector(shape.axis,shape.y*.38);
 const side=V(toward.z,.15,-toward.x).normalize();
 const tangent=toward.clone().normalize(),normal=side.clone().cross(tangent).normalize();
 const attr=m.geometry.getAttribute('position');
 const foot=tail?.004:.0092;
 for(let i=0;i<=K;i++){
  const u=i/K;
  const sway=Math.sin(Math.PI*u)*(.011+.008*Math.sin(d.spec.seed+phase*3.))*phase;
  const c=a.clone().addScaledVector(toward,u).addScaledVector(side,sway);
  const collapse=1.-.86*soften(t,d.spec.at-.022,d.spec.at+.003)*Math.sin(u*Math.PI)**.49;
  const ends=(1.-u)*foot+.0022*u+.0017*Math.sin(u*17.+phase*6.+d.spec.seed);
  const r=collapse*Math.max(.00019,ends)*(tail?.43:1.);
  for(let k=0;k<J;k++){
   const phi=k/J*Math.PI*2;
   const v=c.clone().addScaledVector(side,r*Math.cos(phi)).addScaledVector(normal,r*.73*Math.sin(phi));
   attr.setXYZ(i*J+k,v.x,v.y,v.z);
  }
 }
 attr.needsUpdate=true;m.geometry.computeVertexNormals();
 m.material.uniforms.amount.value=alpha*(tail?1.-soften(age,0,.024):soften(t,d.spec.start+.003,d.spec.start+.023));
}

/** Initialize with the approved actor pose. Only the setup samples action
 * times; shooting and scrubbing never drives the puppet from this module. */
export function makeLiftSpray(fry:Rig,poseAt:(t:number)=>void){
 const root=new T.Group();root.name='Shallows · slow capillary pull-off';
 const plate=fresh(),rootRotation=new T.Matrix4();
 const tracks:Drop[]=plan.map(seed=>{
  const anchor=anchorFor(fry,seed.wet);
  const old=fry.impacts[6],spec=seed.wet==='wash'?{...seed,at:old.at,radius:old.r}:seed;
  poseAt(spec.at);
  const contact=anchor(spec.at);
  if(spec.wet==='wash'){
   const tip=old.p.clone().sub(contact);
   spec.trail=tip.toArray() as Three;
  }
  const origin=contact.clone().add(V(...spec.trail));
  poseAt(spec.at-.002);
  const before=anchor(spec.at-.002);
  poseAt(spec.at+.002);
  const after=anchor(spec.at+.002);
  const prior=after.sub(before).multiplyScalar(250);
  const speed=spec.wet==='wash'?old.v.clone():prior.clone().multiplyScalar(spec.carry).add(V(...spec.recoil));
  const hit=spec.at+(speed.y+Math.sqrt(speed.y**2+2*G*Math.max(0.,origin.y)))/G;
  const mesh=new T.Mesh(spec.radius>.008?geometry:thinGeometry,optical(plate));
  mesh.name='Capillary · '+spec.id;mesh.visible=false;root.add(mesh);
  const loom=spec.tubing?tube():null;
  if(loom){loom.name='Water filament · '+spec.id;root.add(loom);}
  return {spec,origin,speed,prior,anchor,hit,mesh,loom};
 });
 poseAt(startAt);
 const tail=Math.max(...tracks.map(d=>d.hit))+.006;
 function focusAt(t:number){
   // A stable composition point between the near drops. The result does
   // not jump when the next film tears or an exterior glint leaves frame.
   const p=trajectory(tracks[0],Math.max(tracks[0].spec.at-.018,t));
   const q=trajectory(tracks[1],Math.max(tracks[1].spec.at-.018,t));
   return p.lerp(q,.40);
 }
 function setReference(sharp:T.Texture,w:number,h:number,soft?:T.Texture){
   plate.sceneRGB.value=sharp;plate.softRGB.value=soft??sharp;plate.resolution.value.set(w,h);plate.plateReady.value=1;
 }
 function apply(t:number,weight=1){
  root.visible=weight>0&&t>52.390&&t<tail;
  if(!root.visible)return;
  fry.drops[6].visible=false;
  for(const d of tracks){
   const {mesh,spec,hit}=d;
   mesh.visible=t>spec.start+.006&&t<hit+.004;
   if(!mesh.visible){if(d.loom)d.loom.visible=false;continue;}
   const shape=shapeAt(d,t);
   mesh.position.copy(shape.p);
   mesh.scale.set(shape.x,shape.y,shape.z);
   mesh.quaternion.setFromUnitVectors(up,shape.axis);
   mesh.rotateY(.96*Math.sin(spec.seed)+shape.dt*1.45);
   const uniforms=mesh.material.uniforms;
   uniforms.axes.value.copy(mesh.scale);
   uniforms.rot.value.setFromMatrix4(rootRotation.makeRotationFromQuaternion(mesh.quaternion));
   uniforms.shell.value.set(.09+.122*Math.max(0.,shape.shape),.037*Math.cos(spec.seed+shape.dt*29.),
    .100*Math.sin(spec.seed)*Math.exp(-Math.max(0.,shape.dt)*10.),.077*Math.cos(spec.seed));
   uniforms.amount.value=weight*soften(t,spec.start+.008,spec.start+.027)*(1.-soften(t,hit-.006,hit+.004));
   uniforms.detail.value=spec.radius>.008?1.:.48;
   if(d.loom)writeTube(d,shape,t,weight);
  }
 }
 function audit(t:number){
   return tracks.flatMap(d=>{
    if(t<d.spec.at||t>d.hit+.004)return [];
    return [{id:d.spec.id,point:trajectory(d,t).toArray(),from:d.origin.toArray(),radius:d.spec.radius,
      release:d.spec.at,hit:d.hit,y:shapeAt(d,t).y}];
   });
 }
 return {root,apply,audit,focusAt,setReference};
}

// Object-space pear profile shared by entry shading, exit-surface ray hits
// and actual geometry. The sheared tip follows the retreating lower jaw.
const form=`
 uniform vec4 shell;
 uniform vec3 axes;
 uniform mat3 rot;
 vec3 nav(vec3 p){return p*inversesqrt(max(1.e-10,dot(p,p)));}
 float widthAt(float y){return 1.-shell.x*y+shell.y*(y*y-.2);}
 vec3 gradient(vec3 p,out float f){
   float h=widthAt(p.y);
   vec2 x=(p.xz-shell.zw*p.y)/h;
   f=dot(x,x)+p.y*p.y-1.;
   float j=dot(x,shell.zw+x*(2.*shell.y*p.y-shell.x))/h;
   return vec3(x.x/h,p.y-j,x.y/h);
 }
`;
const vertexShader=form+`
 varying vec3 here,viewRay;
 varying vec2 focal;
 void main(){
   here=position;
   here.xz=position.xz*widthAt(position.y)+shell.zw*position.y;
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
 uniform float amount,detail,plateReady;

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
   float focus=facing-.349+.068*(1.+side)+.30*shell.x*n.y+.023*dot(sun,i);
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
   vec3 v=nav(direction/max(vec3(.00016),axes));
   vec3 q=p-v*(2.*dot(p,v));
   float e;
   for(int j=0;j<3;j++){
     vec3 g=gradient(q,e);
     q-=v*clamp(.5*e/max(.17,dot(g,v)),-.20,.20);
   }
   outward=nav(gradient(q,e)/max(vec3(.00016),axes));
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
   vec3 viewPoint=viewRay+mat3(viewMatrix)*rot*((exitPos-here)*axes+ray*(axes.x*14.1));
   vec2 uv=.5+.67*focal*viewPoint.xy/max(.001,-viewPoint.z);
   float edge=max(abs(uv.x-.5),abs(uv.y-.5));
   float blend=(1.-smoothstep(.35,.54,edge))*smoothstep(.0,.042,-viewPoint.z)*plateReady;
   uv=clamp(uv,.002,.998);
   float footprint=length(fwidth(uv)*resolution);
   // Retain the real motion and bright flank, not the aliased V of the
   // far-away tail. The reference is prefiltered before optical inversion.
   float lod=clamp(log2(max(1.,resolution.y*.0039+footprint*.7)),.80,4.6);
   vec3 body=textureLod(sceneRGB,uv,lod).rgb;
   vec3 scene=mix(body,texture2D(softRGB,uv).rgb,
                  .36+.49*smoothstep(1.7,7.,footprint));
   return mix(riverAir(rot*ray),scene,blend*.83);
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
   vec3 transmitted=through(b,p)+amber*powerOfSun(rot*b);
   vec3 secondary=riverAir(rot*escaped)+amber*powerOfSun(rot*escaped);
   float depth=length((p-here)*axes)/max(.0007,axes.x);
   vec3 attenuate=exp(-depth*vec3(.037,.009,.008));
   return dot(band,attenuate*((1.-bounce)*transmitted+bounce*secondary));
 }
 void main(){
   float error;
   vec3 localN=nav(gradient(here,error)/max(vec3(.00016),axes));
   vec3 n=rot*localN;
   vec3 i=nav(viewRay*mat3(viewMatrix));
   vec3 outside=reflect(i,n);
   vec3 highlight=riverAir(outside)+vec3(1.,.84,.64)*powerOfSun(outside);
   // Projected entrance pupil within the thick close-focus lens. Keep the
   // reflected solar point and the outside of the water on the real ray.
   vec3 pupil=nav(vec3(viewRay.xy*.69,viewRay.z)*mat3(viewMatrix))*rot;
   vec3 inside=vec3(path(pupil,localN,1.330,vec3(1,0,0)),
                    path(pupil,localN,1.334,vec3(0,1,0)),
                    path(pupil,localN,1.341,vec3(0,0,1)));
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
   float h=outside.y-.048+.018*sin(phase*6.)+.009*cos(phase*11.+shell.x*6.);
   float light=exp(-54.*abs(h))*smoothstep(.60,1.,line)*(.64+.28*sin(8.*phase+shell.x*4.));
   float shade=exp(-5.2*abs(h-.14))*smoothstep(-.65,.93,line);
   inside*=1.-.47*shade;
   inside+=gold*light*.50;
   // Sharpen water's dark reflection beside the translucent edge.
   float band=exp(-90.*pow(abs(facing-.21),2.));
   inside*=1.-.43*band;
   vec3 col=mix(inside,highlight,F(facing))+.86*detail*caustic(i,n,facing);
   float rimAA=clamp(.28+.72*smoothstep(.005,max(.041,fwidth(facing)*1.23),facing),0.,1.);
   float core=.64+.36*detail;
   gl_FragColor=vec4(max(col,vec3(.0)),clamp(amount*rimAA*core,0.,1.));
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`;

function optical(plate:Plate){
 return new T.ShaderMaterial({
  vertexShader,fragmentShader,transparent:true,depthWrite:false,
  uniforms:{...plate,sun:{value:dispersion},amount:{value:0},shell:{value:new T.Vector4()},
    axes:{value:V()},rot:{value:new T.Matrix3()},detail:{value:0}},
 });
}
