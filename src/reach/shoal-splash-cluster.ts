import * as T from 'three';
import {RIVER_KEY} from './route';
import type {CatchCue} from './shoal-catch-a';

type MountedCatch=ReturnType<CatchCue['mount']>;
type V3=T.Vector3;
type Knot=readonly [delay:number, along:number, edge:number, radius:number, sideExit:number, rise:number, impulse?:readonly [vx:number,vy:number,vz:number]];
type Ribbon={
 angle:number; speed:number; up:number; lag:number; neck:number; end:number;
 width:number; curl:number; seed:number; knots:readonly Knot[];
};
type Flight={
 release:number; origin:V3; velocity:V3; radius:number; hit:number;
 phase:number; drag:number; parent:number;
};
const Y=new T.Vector3(0,1,0),G=20.5;
const SUN=new T.Vector3(...RIVER_KEY).normalize();
const clamp=T.MathUtils.clamp;
const sm=T.MathUtils.smoothstep;
const petal=(angle:number)=>new T.Vector3(Math.sin(angle),0,Math.cos(angle));

// The same contact produces a fast low skirt and then two uneven lobes.
// Near/far, low/high, capillary offshoots, not a ring of unit beads.
const pattern:readonly Ribbon[]=[
 {angle:1.154,speed:2.16,up:2.91,lag:-.010,neck:.035,end:.077,width:.047,curl:.030,seed:2.72,knots:[
  [.023,.88,-.68,.0052,-.22,.19],[.030,1,.22,.0119,.13,.24],[.033,.97,.82,.0067,.25,-.06],
  [.035,1,-.32,.0152,-.11,.34],[.041,.77,-.91,.0041,-.45,.35],
  [.046,.63,.71,.0092,.39,-.12],[.050,.60,-.87,.0045,-.25,.05],[.060,.36,.31,.0031,.33,.13]]},
 {angle:-.358,speed:1.84,up:2.45,lag:.000,neck:.043,end:.082,width:.036,curl:-.026,seed:7.4,knots:[
  [.016,.79,.84,.0036,.42,-.08],[.025,.85,-.33,.0058,-.32,.39],[.034,1,-.59,.0106,-.15,.34],
  [.040,1,.33,.0128,.27,.10],[.041,.95,.76,.0062,.49,.20],[.052,.72,.55,.0071,.46,-.26],
  [.058,.48,-.82,.0047,-.62,.08]]},
 {angle:1.716,speed:2.14,up:1.38,lag:-.006,neck:.034,end:.054,width:.023,curl:.009,seed:8.82,knots:[
  [.016,.92,.45,.0029,.41,.23],[.021,.75,-.75,.0049,-.15,.13],[.028,.93,-.24,.0071,-.12,.18],
  [.033,.92,.95,.0035,.39,.08],[.034,.82,-.85,.0048,-.57,.29],[.041,.53,.42,.0039,.21,.05]]},
 {angle:.358,speed:1.78,up:1.39,lag:.017,neck:.029,end:.065,width:.015,curl:.017,seed:4.92,knots:[
  [.012,.79,.82,.0034,.44,.12,[2.11,1.30,3.76]],
  [.018,.78,-.63,.0052,-.28,.19,[.72,1.35,4.36]],
  [.023,.93,.57,.0036,.51,.18],
  [.027,1,-.43,.0066,-.33,.23],[.031,.92,.94,.0039,.27,.27,[2.64,1.06,3.93]],[.037,.69,-.89,.0046,-.39,.30],
  [.046,.45,-.12,.0027,.16,.11]]},
 {angle:-1.03,speed:1.29,up:1.71,lag:.009,neck:.044,end:.065,width:.022,curl:-.018,seed:3.74,knots:[
  [.021,1,-.74,.0032,-.43,.28],[.034,1,.60,.0076,.23,.21],[.038,.92,-.31,.0041,-.32,.05],
  [.045,.87,.70,.0056,.31,-.13],[.052,.62,-.53,.0032,-.41,.08]]},
];
const cu=T.MathUtils.lerp;
const U=30,C=12,TUBES=24,RING=10;
function membrane(kind:Ribbon,u:number,across:number,t:number){
 const forward=petal(kind.angle),lateral=new T.Vector3(forward.z,0,-forward.x);
 const s=clamp(t,0,kind.end), born=sm(s,0,.015), fall=sm(s,kind.neck+.006,kind.end);
 const curl=kind.curl*Math.sin(Math.PI*u*.66)*(1.+.29*Math.sin(s*93.+kind.seed));
 const walk=kind.speed*s*u*(1.+.06*Math.cos(kind.seed+6.*u-34.*s));
 const sideThump=.63*Math.sin(u*19.-s*71.+kind.seed)+.33*Math.cos(30.*u+s*87.);
 const shoulder=(.31+.72*Math.sin(Math.PI*Math.pow(Math.max(0.,u),.76))+.11*Math.cos(kind.seed+4.8*u));
 const width=kind.width*born*(1.-.71*fall)*Math.max(.10,shoulder)*(1.+.12*sideThump);
 const offset=curl*born+across*width*(.94+.20*across*sideThump);
 const y=(kind.up*s-.5*G*s*s)*u+.042*born*u*(1.-u)+across*(.36*width+.012*u*born)
    +.32*width*across*across*sideThump;
 const x=forward.x*walk+lateral.x*offset,z=forward.z*walk+lateral.z*offset;
 return new T.Vector3(x,Math.max(0.,y),z);
}
// Use the same retreating rim for both rendering and detachment. This
// keeps late retraction beads attached to the membrane until pinch-off.
// Particles inherit the outgoing front's momentum, not the speed at
// which the residual sheet retracts after one of its neighbours snaps.
function sheetPoint(kind:Ribbon,u:number,v:number,phase:number){
 const taper=1-.78*sm(phase,kind.neck,kind.end);
 const tipTear=1.-.18*sm(phase,kind.neck-.006,kind.end)*Math.sin(v*5.1+kind.seed)**2;
 return membrane(kind,u*taper*tipTear,v,phase);
}
const solveFlight=(origin:V3,velocity:V3,radius:number,release:number,phase:number,drag:number,parent:number):Flight=>({
 origin,velocity,radius,release,phase,drag,parent,
 hit:release+(velocity.y+Math.sqrt(velocity.y**2+2*G*Math.max(0.,origin.y)))/G,
});
const place=(flight:Flight,age:number,out=new T.Vector3())=>{
 const planar=-Math.expm1(-flight.drag*age)/flight.drag;
 out.copy(flight.origin).addScaledVector(flight.velocity,planar);
 out.y=flight.origin.y+flight.velocity.y*age-.5*G*age*age;
 return out;
};
// All highlights use the scene key and actual turning normals, not sprites.
// The shallow shadow/blue sky/warm river contributions stay in world space.
const common=`
 varying vec3 world, normalWorld;
 varying vec2 filmUV;
 uniform vec3 sun;
 uniform float weight;
 uniform float seed;
 uniform float phase;
 uniform vec4 holes[8];
 vec3 safeDirection(vec3 p){return p*inversesqrt(max(1.e-10,dot(p,p)));}
 float ap(vec3 a,vec3 b,float w){return exp(-dot(a-b,a-b)*w);}
 vec3 behind(vec3 d){
   float high=smoothstep(-.09,.68,d.y);
   vec3 dusk=mix(vec3(.062,.106,.122),vec3(.275,.386,.512),high);
   float low=exp(-8.3*abs(d.y+.013));
   float facing=dot(d,sun);
   dusk+=low*(.07+.16*smoothstep(.05,.97,facing))*vec3(1.,.76,.50);
   dusk+=vec3(.27,.214,.158)*ap(d,sun,9.);
   float horiz=dot(d.xz,vec2(.62,.78));
   float canopy=.098+.021*cos(horiz*23.)+.017*sin(horiz*44.);
   dusk*=1.-.41*exp(-28.*abs(d.y-canopy))*smoothstep(-.74,.40,-facing);
   return dusk;
 }
`;
const vertexShader=`
 varying vec3 world, normalWorld;
 varying vec2 filmUV;
 void main(){
   vec4 p=modelMatrix*vec4(position,1.);
   world=p.xyz;filmUV=uv;
   normalWorld=normalize((normalMatrix*normal)*mat3(viewMatrix));
   gl_Position=projectionMatrix*viewMatrix*p;
 }
`;
const beadFragment=common+`
 uniform float life;
 void main(){
   if(world.y<-.00024)discard;
   vec3 n=safeDirection(normalWorld),i=safeDirection(world-cameraPosition);
   if(!gl_FrontFacing)n=-n;
   float facing=clamp(dot(n,-i),0.,1.);
   vec3 r=reflect(i,n);
   vec3 internal=refract(i,n,.750);
   vec3 exitN=safeDirection(n+2.*dot(-n,internal)*internal);
   vec3 transmitted=refract(internal,-exitN,1.334);
   vec3 outgoing=mix(safeDirection(reflect(internal,exitN)),transmitted,step(.01,dot(transmitted,transmitted)));
   vec3 through=behind(outgoing);
   vec3 reflection=behind(r);
   float F=.023+.977*pow(1.-facing,4.9);
   vec3 col=mix(through*.80,reflection,F);
   float glint=ap(r,sun,244.);
   float swell=ap(r,sun,25.);
   float side=max(0.,dot(n,safeDirection(sun-i*dot(sun,i))));
   float wetEdge=pow(1.-facing,1.62)*pow(side,2.8);
   float coldEdge=pow(1.-facing,3.9)*(1.-side);
   float innerGlint=ap(outgoing,sun,84.);
   col+=vec3(1.,.79,.58)*(2.6*glint+.42*swell+.78*wetEdge+.44*innerGlint);
   col+=vec3(.39,.61,.80)*.34*coldEdge;
   float red=ap(r,normalize(sun+vec3(.018,-.027,.009)),174.);
   float blue=ap(r,normalize(sun+vec3(-.024,.016,-.009)),186.);
   float limb=exp(-84.*pow(facing-.365,2.));
   col+=limb*.416*vec3(red*.96,.43*(red+blue),blue*.87);
   float shaded=1.-smoothstep(.0,.19,world.y);
   float dark=exp(-61.*pow(facing-.24,2.));
   col*=1.-.52*dark*shaded;
   float alpha=weight*life*(.12+.68*F+.45*swell+.36*glint+.30*wetEdge+.23*innerGlint);
   gl_FragColor=vec4(max(col,vec3(0.)),clamp(alpha,0.,.91));
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }
`;
const ribbonFragment=common+`
 void main(){
   if(world.y<-.00024)discard;
   vec3 n=safeDirection(normalWorld),i=safeDirection(world-cameraPosition);
   if(!gl_FrontFacing)n=-n;
   float facing=clamp(dot(n,-i),0.,1.);
   vec3 r=reflect(i,n);
   float F=.024+.976*pow(1.-facing,4.3);
   float across=2.*filmUV.y-1.;
   float width=abs(across+.071*sin(25.*filmUV.x+seed)*sin(7.*filmUV.x));
   float rim=smoothstep(.68,1.,width);
   float tip=smoothstep(.74,1.,filmUV.x);
   float rib=.5+.5*sin(filmUV.x*32.-seed+13.*across);
   float lit=pow(max(0.,dot(r,sun)),22.);
   float fold=pow(max(0.,dot(n,safeDirection(sun-i*dot(sun,i)))),2.9);
   float softened=(.14+.86*fold)*rim;
   vec3 col=mix(behind(refract(i,n,.750))*.74,behind(r),F);
   col+=(.048+.31*lit+.70*softened)*vec3(1.0,.76,.49)*(.21+.69*rim+.10*rib);
   col+=vec3(1.,.84,.61)*ap(r,sun,205.)*(.37+.75*rim+.19*tip);
   float crest=exp(-115.*pow(width-.86,2.))*(.68+.32*rib);
   col+=vec3(.27,.15,.032)*crest*lit+vec3(.039,.084,.156)*crest*pow(1.-facing,3.);
   // The local film thins right behind the released rim or satellite
   // bead. Smooth thin pockets become tears; they are not patterned in
   // screen space and never open before the actual detachment time.
   float filament=1.;
   for(int k=0;k<8;k++){
     vec4 h=holes[k];
     if(h.w>0.){
       float age=phase-h.z;
       float open=smoothstep(.0004,.014,age);
       vec2 delta=(filmUV-h.xy)*vec2(1.,.55);
       float f=length(delta);
       float r=h.w*(.15+.9*open);
       filament*=1.-open*(1.-smoothstep(.30*r,r,f));
     }
   }
   float breakup=filament*smoothstep(0.,.016,world.y)*(1.-.18*smoothstep(.94,1.,width));
   float alpha=weight*breakup*(.12+.40*F+.27*rim+.16*lit+.04*tip+.13*softened);
   gl_FragColor=vec4(col,clamp(alpha,0.,.79));
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }
`;

function wet(fragmentShader:string,seed:number){
 return new T.ShaderMaterial({
  vertexShader,fragmentShader,transparent:true,depthWrite:false,
  uniforms:{sun:{value:SUN},weight:{value:0},life:{value:1},seed:{value:seed},phase:{value:0},
   holes:{value:Array.from({length:8},()=>new T.Vector4())}},
 });
}
function sheet(kind:Ribbon){
 const g=new T.BufferGeometry(), uv=[], ix=[];
 for(let k=0;k<=U;k++)for(let a=0;a<=C;a++){
  uv.push(k/U,a/C);
  if(k<U&&a<C){const i=k*(C+1)+a;ix.push(i,i+1,i+C+1,i+1,i+C+2,i+C+1);}
 }
 g.setIndex(ix);
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('position',new T.BufferAttribute(new Float32Array((U+1)*(C+1)*3),3).setUsage(T.DynamicDrawUsage));
 const m=wet(ribbonFragment,kind.seed);
 m.side=T.DoubleSide;m.forceSinglePass=true;
 kind.knots.forEach(([time,u,v,r],i)=>m.uniforms.holes.value[i].set(u,.5+.5*v,time,.047+3.9*r));
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;
 return mesh;
}

/** One new set of liquid shapes only. The jaw, fish and camera still use
 * the approved source clock. Mount root in the world scene so real fish
 * and bill geometry occlude transparent water where physically needed. */
function edgeTube(seed:number){
 const geometry=new T.BufferGeometry(),index:number[]=[];
 for(let i=0;i<TUBES;i++)for(let j=0;j<RING;j++){
  const a=i*RING+j,b=i*RING+(j+1)%RING,c=a+RING,d=b+RING;
  index.push(a,b,c,b,d,c);
 }
 geometry.setIndex(index);
 geometry.setAttribute('position',new T.BufferAttribute(new Float32Array((TUBES+1)*RING*3),3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('uv',new T.BufferAttribute(new Float32Array((TUBES+1)*RING*2),2));
 const material=wet(beadFragment,seed);
 material.side=T.DoubleSide;material.forceSinglePass=true;
 const mesh=new T.Mesh(geometry,material);mesh.visible=false;mesh.frustumCulled=false;
 return mesh;
}
function updateRim(mesh:ReturnType<typeof edgeTube>,kind:Ribbon,v:number,origin:V3,phase:number){
 const attr=mesh.geometry.getAttribute('position');
 const start=.09+.021*Math.sin(kind.seed);
 const end=.95-.10*Math.sin(kind.seed+.9);
 for(let k=0;k<=TUBES;k++){
  const u=cu(start,end,k/TUBES);
  const p=sheetPoint(kind,u,v,phase).add(origin);
  const dir=sheetPoint(kind,u+.002,v,phase).sub(sheetPoint(kind,u-.002,v,phase)).normalize();
  const a=dir.clone().cross(Y).normalize(),b=dir.clone().cross(a).normalize();
  const scallop=(.59+.41*Math.sin(k/TUBES*Math.PI)**.54)
        *(.77+.19*Math.sin(k*.91-kind.seed)+.08*Math.cos(phase*130.+k*1.4));
  const elast=.72+.28*sm(phase,.006,.022)-.43*sm(phase,kind.neck,kind.end);
  const r=(.00165+.018*kind.width)*scallop*elast;
  for(let j=0;j<RING;j++){
   const phi=Math.PI*2*j/RING;
   const q=p.clone().addScaledVector(a,r*Math.cos(phi)).addScaledVector(b,.84*r*Math.sin(phi));
   attr.setXYZ(k*RING+j,q.x,q.y,q.z);
  }
 }
 attr.needsUpdate=true;mesh.geometry.computeVertexNormals();
}

export function makeSplashCluster(fry:MountedCatch){
 const root=new T.Group();root.name='Shallows · ordered water-film breakup';
 const origin=fry.lift.clone();
 const ribbons=pattern.map((kind,i)=>({
  kind,sheet:sheet(kind),rim:i<3?edgeTube(kind.seed):null,side:i===1?-1:1,
 }));
 const flight:Flight[]=[];
 for(const [parent,kind] of pattern.entries()){
  const axis=petal(kind.angle),cross=new T.Vector3(axis.z,0,-axis.x);
  for(const [delay,u,v,r,side,up,impulse] of kind.knots){
   const t=fry.exit+kind.lag+delay;
   const from=sheetPoint(kind,u,v,delay).add(origin);
   const assumed=membrane(kind,u,v,delay+.0005).sub(membrane(kind,u,v,delay-.0005)).multiplyScalar(1000.);
   const velocity=assumed.multiplyScalar(.91).addScaledVector(cross,side).addScaledVector(Y,up)
     .addScaledVector(axis,.10+.21*u);
   // The thin ejecta skirt is faster and flatter than the two heavy
   // tongues. These small offspring originate at its moving lip, then
   // sweep past either side of the approaching lens.
   if(impulse)velocity.set(...impulse);
   velocity.y=Math.max(.55,velocity.y);
   const s=kind.seed+12.*u+7.*delay+2.63*v;
   flight.push(solveFlight(from,velocity,r,t,s,.26+.37*(1.-sm(r,.003,.013)),parent));
  }
 }
 // Retain the original real lower-bill bead as just one member of the
 // splash. Never create a new emitter tied to camera focus or pixels.
 const detached=fry.impacts[5];
 flight.push(solveFlight(detached.p,detached.v,detached.r,detached.at,.27,.00001,-1));
 const geometry=new T.SphereGeometry(1,36,24);
 const fineGeometry=new T.SphereGeometry(1,20,14);
 const beads=flight.map((path,i)=>{
  const shard=new T.Mesh(path.radius>.005?geometry:fineGeometry,wet(beadFragment,path.phase));
  shard.visible=false;shard.name='offshoot '+(path.parent+1)+'.'+(i+1);root.add(shard);
  return shard;
 });
 for(const r of ribbons){r.sheet.visible=false;root.add(r.sheet);if(r.rim)root.add(r.rim);}
 const replacements=[3,4,5];
 const initial=Math.min(...pattern.map(p=>fry.exit+p.lag));
 const tail=Math.max(...flight.map(x=>x.hit))+.02;
 const vel=new T.Vector3(), axis=new T.Vector3();
 function apply(t:number,weight=1){
  root.visible=weight>0&&t>initial-.002&&t<tail;
  if(!root.visible)return;
  // Only replace the three exit beads. The contact ripples, first-hit
  // droplets and subsequent movement are the original rig.
  for(const k of replacements)fry.drops[k].visible=false;
  for(let i=0;i<ribbons.length;i++){
   const {sheet,kind,rim,side}=ribbons[i], phase=t-fry.exit-kind.lag;
   sheet.visible=phase>.001&&phase<kind.end;
   if(rim)rim.visible=sheet.visible;
   if(!sheet.visible)continue;
   const alpha=sm(phase,.0005,.014)*(1.-sm(phase,kind.neck+.004,kind.end));
   sheet.material.uniforms.weight.value=weight*alpha;
   sheet.material.uniforms.phase.value=phase;
   const attr=sheet.geometry.getAttribute('position');
   for(let k=0;k<=U;k++)for(let a=0;a<=C;a++){
    const u=k/U,v=a/C*2.-1.;
    const p=sheetPoint(kind,u,v,phase).add(origin);
    attr.setXYZ(k*(C+1)+a,p.x,p.y,p.z);
   }
   attr.needsUpdate=true;sheet.geometry.computeVertexNormals();
   if(rim){
    updateRim(rim,kind,side,origin,phase);
    rim.material.uniforms.weight.value=weight*alpha;
   }
  }
  for(let i=0;i<flight.length;i++){
   const d=flight[i],mesh=beads[i], age=t-d.release;
   mesh.visible=age>=0&&t<d.hit+.007;
   if(!mesh.visible)continue;
   place(d,age,mesh.position);
   const speed=d.velocity.length();
   const pinched=(.225+.091*Math.sin(d.phase))*(.84+.16*sm(speed,1,3.))
                  *Math.exp(-age/(.053+.26*d.radius))*Math.cos(age*(71.+13.*Math.sin(d.phase))-.45);
   const stretch=1.+pinched+.073*sm(age,.051,.19);
   const merge=1.-sm(t,d.hit-.002,d.hit+.007);
   const appear=cu(.52,1.,sm(age,0.,.0055));
   mesh.scale.set(d.radius*appear/Math.sqrt(stretch),d.radius*appear*stretch,d.radius*appear/Math.sqrt(stretch));
   vel.copy(d.velocity).multiplyScalar(Math.exp(-d.drag*age));vel.y=d.velocity.y-G*age;
   axis.copy(vel).normalize();mesh.quaternion.setFromUnitVectors(Y,axis);
   mesh.material.uniforms.weight.value=weight;
   mesh.material.uniforms.life.value=merge;
  }
 }
 function audit(t:number){
  return flight.flatMap(d=>{
   const age=t-d.release;
   if(age<0||t>=d.hit+.007)return [];
   return [{from:d.origin.toArray(),point:place(d,age).toArray(),radius:d.radius,release:d.release,parent:d.parent,hit:d.hit}];
  });
 }
 return {root,apply,audit};
}
