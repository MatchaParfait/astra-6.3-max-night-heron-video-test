import * as T from 'three';
import type {WaterDisturbance} from '../blockout/sky';
import {V,random} from '../loft';
import {ease} from '../pose';
type Touch={x:number;z:number;t:number};

/** Cold little droplets and two travelling surface rings. The water
 * shader is the existing single Reflector's surface, never a pasted layer. */
export function makeEgretSplash(){
 const ages=new T.Uniform(new T.Vector2(-10,-10)),centers=new T.Uniform(new T.Vector4());
 const effect:WaterDisturbance={
  uniforms:{flightAges:ages,flightFeet:centers},
  declarations:'uniform vec2 flightAges; uniform vec4 flightFeet;',
  slope:`
  float flightRipple=0.;
  for(int i=0;i<2;++i){
   float f=i==0?flightAges.x:flightAges.y;
   if(f>0. && f<2.24){
    vec2 origin=i==0?flightFeet.xy:flightFeet.zw;
    vec2 off=xz-origin;
    float r=length(off*vec2(.92,1.22));
    float k=.047+.86*f;
    float ring=(exp(-pow((r-k)*25.,2.))-.50*exp(-pow((r-k-.052)*28.,2.)))
      +.25*exp(-pow((r-k+.148)*23.,2.))*smoothstep(.1,.26,f);
    float env=smoothstep(0.,.07,f)*(1.-smoothstep(.36,2.24,f));
    slope+=off/max(.03,r)*.041*ring*env;
    flightRipple+=.097*ring*env;
   }
  }`,
  shade:'col+=vec3(.71,.79,.80)*flightRipple;',
 };
 const origin=[V(0,0,0),V(0,0,0)];
 const bunch=new T.Group();bunch.name='Great egret · momentary toe spray';bunch.visible=false;
 const mat=new T.MeshPhysicalMaterial({color:0xd2e0de,roughness:.23,metalness:.27,clearcoat:.48,
  emissive:0x576468,emissiveIntensity:.15});
 const tiny=new T.SphereGeometry(1,7,6),r=random(90861);
 const drops=Array.from({length:19},(_,k)=>{
  const i=k%2,v=V(-.18-.83*r(),.71+1.04*r(),.05+.73*r()),delay=.032*r()+(k<4?.001:.016);
  const size=.013+.024*r();const mesh=new T.Mesh(tiny,mat);
  bunch.add(mesh);return {i,delay,v,size,mesh};
 });
 let launch:readonly Touch[]=[];
 function mount(scene:T.Scene,touch:readonly Touch[]){
  launch=touch;
  const yaw=2.57,front=V(Math.sin(yaw),0,Math.cos(yaw)),side=V(front.z,0,-front.x);
  for(const [i,pad] of touch.entries())origin[i].set(pad.x,0,pad.z);
  centers.value.set(origin[0].x,origin[0].z,origin[1].x,origin[1].z);
  for(const d of drops){
   d.v.set(front.x*d.v.x+side.x*(d.v.z-.40),d.v.y,front.z*d.v.x+side.z*(d.v.z-.40));
  }
  scene.add(bunch);
 }
 let lastDrops=0;
 function pose(t:number,enable:boolean){
  const a=enable?t-(launch[0]?.t??Infinity):-10,b=enable?t-(launch[1]?.t??Infinity):-10;
  ages.value.set(a,b);bunch.visible=enable&&a>0&&b<.46;lastDrops=0;
  if(!bunch.visible)return;
  for(const d of drops){
   const f=(d.i===0?a:b)-d.delay,h=d.v.y*f-3.75*f*f;
   const k=(1-ease(f,.19,.43))*ease(f,0,.018);
   d.mesh.visible=f>0&&h>.008&&k>.002;
   if(!d.mesh.visible)continue;
   d.mesh.position.copy(origin[d.i]).addScaledVector(d.v,f);d.mesh.position.y=h+.006;
   d.mesh.scale.set(d.size*.75*k,d.size*(1.3+.64*ease(f,0,.14))*k,d.size*.80*k);lastDrops++;
  }
 }
 return {effect,mount,pose,read:()=>({ages:ages.value.toArray(),drops:lastDrops,centers:centers.value.toArray(),events:launch})};
}
