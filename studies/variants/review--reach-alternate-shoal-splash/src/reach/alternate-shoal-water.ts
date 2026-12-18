import * as T from 'three';
import { RIVER_KEY } from './route';
import type { makeShoalCatch } from './shoal-catch-a';

type Fry=ReturnType<ReturnType<typeof makeShoalCatch>['mount']>;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {sin,cos,PI,sqrt,max,min,pow,abs,floor}=Math;
const {clamp,lerp,smoothstep}=T.MathUtils;
const rng=(k:number)=>{const x=sin(k*12.9898+78.233)*43758.5453;return x-floor(x);};
const gravity=19.8;
const sun=V(...RIVER_KEY).normalize();

function fluid(film:boolean) {
 const m=new T.ShaderMaterial({
  side:film?T.DoubleSide:T.FrontSide,transparent:true,depthWrite:false,
  uniforms:{sun:{value:sun},amp:{value:1},film:{value:film?1:0}},
  vertexShader:`
    varying vec3 P,N;
    varying vec2 id;
    void main(){
      vec4 p=modelMatrix*vec4(position,1.);
      P=p.xyz;
      N=normalize(normalMatrix*normal);
      id=uv;
      gl_Position=projectionMatrix*viewMatrix*p;
    }
  `,
  fragmentShader:`
    uniform vec3 sun;
    uniform float amp,film;
    varying vec2 id;
    varying vec3 P,N;
    void main(){
      vec3 O=normalize(cameraPosition-P);
      vec3 n=normalize(N*mat3(viewMatrix));
      n=faceforward(n,-O,n);
      vec3 R=reflect(-O,n);
      float facing=max(dot(n,O),0.);
      float edge=.02+.98*pow(1.-facing,3.4);
      float high=max(dot(R,sun),0.);
      float tiny=pow(high,275.);
      float core=pow(high,61.);
      float side=pow(max(0.,dot(R,normalize(vec3(.55,.34,.76)))),30.);
      float upper=smoothstep(-.15,.66,R.y);
      float valley=exp(-R.y*R.y*155.);
      vec3 mirror=mix(vec3(.12,.15,.15),vec3(.44,.55,.64),upper);
      mirror=mix(mirror,vec3(.052,.076,.085),valley*.80);
      float curl=film*smoothstep(.57,.97,id.y)*(.46+.54*pow(edge,.47));
      float root=mix(1.,smoothstep(0.,.24,id.y),film);
      float streak=smoothstep(.26,.82,.49+.33*sin(id.x*19.2+.42*sin(P.z*22.))
        +.15*cos(id.x*37.5+P.x*5.6));
      float tipBand=film*smoothstep(.71,.96,id.y)*streak;
      float emission=.49*side+.86*core+3.32*tiny;
      vec3 col=mix(vec3(.060,.109,.121),mirror,.36+.64*edge)
        +vec3(.96,.707,.43)*emission+vec3(.143,.187,.204)*curl
        +vec3(.37,.43,.47)*tipBand*(.52+.48*upper);
      float a=amp*root*clamp(mix(.38+.53*edge,.17+.55*edge,film)
        +.56*emission+.40*curl+.21*tipBand,0.,.96);
      gl_FragColor=vec4(col,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
 });
 m.forceSinglePass=true;
 return m;
}

const side=29,levels=10;
type Veil={p:T.Vector3;at:number;life:number;angle:number;span:number;reach:number;height:number;drive:number;mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>;carry:boolean};
function makeVeil(scene:T.Scene,x:Omit<Veil,'mesh'>):Veil{
 const n=side*levels, g=new T.BufferGeometry();
 const pos=new T.BufferAttribute(new Float32Array(3*n),3).setUsage(T.DynamicDrawUsage);
 const uv=new T.BufferAttribute(new Float32Array(2*n),2);
 const idx:number[]=[];
 for(let j=0;j<levels;j++)for(let i=0;i<side;i++){
  const k=j*side+i;uv.setXY(k,i/(side-1),j/(levels-1));
  if(j+1<levels&&i+1<side){idx.push(k,k+side,k+side+1,k,k+side+1,k+1);}
 }
 g.setAttribute('position',pos);g.setAttribute('uv',uv);g.setIndex(idx);
 const mesh=new T.Mesh(g,fluid(true));mesh.name=x.carry?'side of the rising withdrawal sheet':'split surface ridge';
 mesh.renderOrder=7;mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
 return {...x,mesh};
}
function veilAt(v:Veil,t:number,fish:T.Vector3){
 const u=(t-v.at)/v.life,m=v.mesh;
 m.visible=u>0&&u<1;
 if(!m.visible)return;
 const falloff=1-smoothstep(u,.57,1);
 const rise=2.85*pow(u,.64)*pow(1-u,1.10);
 const open=smoothstep(u,0,.14);
 const pos=m.geometry.getAttribute('position') as T.BufferAttribute;
 for(let i=0;i<side;i++){
  const c=i/(side-1),tail=pow(sin(c*PI),.89);
  const theta=v.angle+(c-.5)*v.span+.155*u*sin(c*4.25+v.drive);
  const irregular=.64+.22*cos(2*PI*(c-.29))+.11*sin(c*24.60+v.drive)+.067*cos(c*41.3+v.drive);
  const hinge=.016+(v.carry?.053:.13)*u;
  const carryLift=v.carry?min(max(0,fish.y-.028),.29)*falloff*.58:0;
  const top=.004+tail*(v.height*rise*irregular+carryLift*(.65+.35*sin(5.6*c+.36)));
  for(let j=0;j<levels;j++){
   const h=j/(levels-1),curl=pow(h,1.31)*(.98-.34*pow(h,4.1));
   const r=hinge+open*v.reach*curl*(.63+.37*u)*(.55+.45*tail)+.012*sin(c*11.7+h*4.1+v.drive)*h*rise;
   const drift=lerp(.008,.106,u)*v.drive*.28;
   const tether=v.carry?pow(h,.45)*falloff*.47:0;
   pos.setXYZ(j*side+i,v.p.x+sin(theta)*r+drift+(fish.x-v.p.x)*tether,
    .002+top*h+.004*sin(c*31+u*8.1)*h*h*tail*falloff,
    v.p.z+cos(theta)*r+drift*.42+(fish.z-v.p.z)*tether);
  }
 }
 pos.needsUpdate=true;m.geometry.computeVertexNormals();m.material.uniforms.amp.value=open*falloff;
}

// Two short, unequal strings pulled from the exposed flank; they pinch
// at different ages and sink before the camera leaves the waterline.
const tubeSteps=19,circ=9;
function makeThread(scene:T.Scene,j:number){
 const g=new T.BufferGeometry();
 const pos=new T.BufferAttribute(new Float32Array(tubeSteps*circ*3),3).setUsage(T.DynamicDrawUsage);
 const uv=new T.BufferAttribute(new Float32Array(tubeSteps*circ*2),2),idx:number[]=[];
 for(let a=0;a<tubeSteps;a++)for(let b=0;b<circ;b++){
  const i=a*circ+b,n=a*circ+((b+1)%circ);
  uv.setXY(i,b/circ,a/(tubeSteps-1));
  if(a+1<tubeSteps)idx.push(i,n,i+circ,n,n+circ,i+circ);
 }
 g.setIndex(idx);g.setAttribute('position',pos);g.setAttribute('uv',uv);
 const mesh=new T.Mesh(g,fluid(false));mesh.frustumCulled=false;mesh.visible=false;
 mesh.name='closing thread from the withdrawal tongue '+(j+1);mesh.renderOrder=7;scene.add(mesh);return mesh;
}
function threadAt(mesh:ReturnType<typeof makeThread>,j:number,t:number,space:Fry['holder'],exit:number){
 const d=t-exit-.038-.026*j,u=d/(.123-.017*j);
 const from=space.localToWorld(V(j===0?.146:.214,-.021,.017+.011*j));
 const gate=smoothstep(u,0,.20)*(1-smoothstep(u,.58,1));
 mesh.visible=u>0&&u<1&&from.y>.045&&gate>.001;
 if(!mesh.visible)return false;
 // The visible strand starts *under the fish*, on a clear outside edge,
 // then thins and pulls away into the larger sheet. Never a glass rod
 // reaching from the fish to the water through the entire lift.
 const detach=smoothstep(u,.45,.74);
 const len=min(from.y*.88,lerp(.062,.203,smoothstep(u,0,.55)))*(1-.38*detach);
 const g=mesh.geometry.getAttribute('position') as T.BufferAttribute;
 for(let a=0;a<tubeSteps;a++){
  const h=a/(tubeSteps-1),x=.026+.032*j+.092*h*h+.027*detach;
  const p=from.clone().add(V(x+sin(h*5.05+1.2*j)*.027*h, -len*h-.090*detach,
        .019+.065*h*h+cos(h*4.3)*.009*h));
  for(let k=0;k<circ;k++){
   const theta=k/circ*2*PI;
   const taper=pow(sin((.02+.96*h)*PI),.58);
   const r=(.0097-.0021*j)*taper*(.72+.28*sin(h*16.4+1.3*j))*sqrt(gate);
   g.setXYZ(a*circ+k,p.x+sin(theta)*r,p.y+cos(theta)*r*.22,p.z+cos(theta)*r);
  }
 }
 mesh.material.uniforms.amp.value=gate;
 g.needsUpdate=true;mesh.geometry.computeVertexNormals();
 return true;
}

type Particle={p:T.Vector3;dx:number;dz:number;vy:number;at:number;life:number;x:number;radius:number;group:number};
const ball=new T.SphereGeometry(1,12,9);
export function makeAlternateSplash(scene:T.Scene,fry:Fry){
 // Evidence in the take: two surface contacts, not one omnidirectional
 // detonation. Entry skates across the surface; lift draws an offset
 // tongue and the broken thread lags the minnow. Its meniscus comes from
 // the real waterplane, not a 2D streak following the lens.
 const e=fry.impact.clone();e.y=.002;
 const l=fry.lift.clone();l.y=.003;
 const sheets=[
   makeVeil(scene,{p:e,at:fry.entry,life:.204,angle:1.15,span:1.88,reach:.265,height:.298,drive:1.38,carry:false}),
   makeVeil(scene,{p:e.clone().add(V(-.025,0,-.018)),at:fry.entry+.014,life:.160,angle:-1.48,span:1.05,reach:.140,height:.100,drive:1.07,carry:false}),
   makeVeil(scene,{p:l,at:fry.exit-.010,life:.209,angle:.88,span:1.45,reach:.180,height:.208,drive:1.16,carry:true}),
   makeVeil(scene,{p:l.clone().add(V(.022,0,.019)),at:fry.exit+.026,life:.150,angle:-1.86,span:.76,reach:.116,height:.086,drive:2.04,carry:false}),
 ];
 const threads=[makeThread(scene,0),makeThread(scene,1)];
 const specs:Particle[]=[];
 function set(p:T.Vector3,at:number,count:number,base:number,b:number,group:number,minR:number,maxR:number,minVy:number,maxVy:number,vel:number){
  for(let i=0;i<count;i++){
   const k=group*47+i+13,raw=rng(k),theta=base+(rng(k+17)-.5)*b;
   const sp=vel*(.27+.73*rng(k+63));
   const vy=lerp(minVy,maxVy,rng(k+27)),delay=.075*pow(rng(k+31),.9);
   const rp=pow(rng(k+83),.79),lead=(i===3||i===12||i===17)&&((group%2)===1);
   const r=lead?maxR*1.43:lerp(minR,maxR,rp);
   const seat=V(sin(theta)*raw*.059,raw*.017,cos(theta)*raw*.059).add(p);
   const life=(vy+sqrt(vy*vy+2*gravity*seat.y))/gravity;
   specs.push({p:seat,at:at+delay,dx:sin(theta)*sp,dz:cos(theta)*sp,vy,life,x:rng(k+12),radius:r,group});
  }
 }
 set(e,fry.entry+.003,22,1.24,2.99,1,.0039,.016,1.27,2.36,1.79);
 set(e,fry.entry+.019,10,-1.44,1.90,2,.003,.010,.86,1.78,1.62);
 set(l,fry.exit+.015,21,1.21,2.58,3,.004,.014,1.05,2.68,1.51);
 set(l,fry.exit+.036,7,-1.18,1.21,4,.003,.012,1.05,2.12,.94);
 // Off-bill droplets are already simulated in the approved original rig.
 // Keep their positions; changing their surface makes the support drops
 // read as water under the closer camera.
 const keep=fry.drops.map(x=>({mat:x.material,geo:x.geometry}));
 const bead=fluid(false);
 const beads=specs.map(k=>{
  const o=new T.Mesh(ball,bead);
  o.userData.splash=k.group;o.name='leased water off a breaking ridge';o.frustumCulled=false;
  o.visible=false;o.renderOrder=6;scene.add(o);return o;
 });
 const hh=V();
 function apply(t:number,on:boolean){
  const fish=fry.holder.position;
  let particles=0,veils=0;
  for(const v of sheets){
   if(on){veilAt(v,t,fish);if(v.mesh.visible)veils++;}
   else v.mesh.visible=false;
  }
  let livingThreads=0;
  for(let i=0;i<threads.length;i++){
   if(on&&fry.holder.visible){if(threadAt(threads[i],i,t,fry.holder,fry.exit))livingThreads++;}
   else threads[i].visible=false;
  }
  for(let i=0;i<specs.length;i++){
   const s=specs[i],m=beads[i],u=t-s.at;
   m.visible=on&&u>=0&&u<s.life;
   if(!m.visible)continue;
   const h=s.vy-gravity*u;
   const y=s.p.y+s.vy*u-.5*gravity*u*u;
   const k=.50+.50*smoothstep(u,0,.033);
   const tail=lerp(1,.62,smoothstep(u/s.life,.87,1));
   m.position.set(s.p.x+s.dx*u,y,s.p.z+s.dz*u);
   m.visible=y>-.002;
   const v=hh.set(s.dx,h,s.dz),stretch=1+.31*min(2.1,v.length());
   m.quaternion.setFromUnitVectors(V(0,1,0),v.normalize());
   m.scale.set(s.radius*k*tail/sqrt(stretch),s.radius*k*tail*stretch,s.radius*k*tail/sqrt(stretch));
   if(m.visible)particles++;
  }
  for(let i=0;i<keep.length;i++){
   const o=fry.drops[i] as T.Mesh,vis=on&&o.visible&&t>=51.97&&t<=53.09;
   o.material=vis?bead:keep[i].mat;o.geometry=vis?ball:keep[i].geo;
  }
  return {particles,veils,threads:livingThreads};
 }
 return {apply,sheets,beads,threads};
}
