import * as T from 'three';
import {ease} from '../pose';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const up=V(0,1,0);

/** Real plant and remnant of timber keep the scene physically readable
 * without the juvenile that shared this cue in the short, crowded version.
 * Film retiming belongs to the caller, this uses only event-physical t. */
export function makeReachKnock(scene:T.Scene,ground:(x:number,z:number)=>number){
 // West edge of the isolated gravel apron: the camera sees past the rails
 // into actual wet stone here. This is a small loose stump, not a second
 // collision with the old bridge's handrail.
 const root=V(9.55,Math.max(.025,ground(9.55,4.89)),4.89);
 const contact=V(root.x-.10,root.y+.295,root.z-.10);
 const settle=V(root.x+.13,root.y+.56,root.z+.15);
 const wood=new T.MeshStandardMaterial({color:0x655447,roughness:.83});
 const stalk=new T.MeshStandardMaterial({color:0x827d52,roughness:.71});
 const timber=new T.Mesh(new T.CylinderGeometry(.071,.092,.307,9),wood);
 timber.position.copy(contact).add(V(.088,-.144,-.049));
 timber.rotation.z=.079;timber.castShadow=true;timber.receiveShadow=true;scene.add(timber);
 const links=Array.from({length:6},(_,i)=>{
  const r=.0115-.0012*i,mesh=new T.Mesh(new T.CylinderGeometry(Math.max(.003,r-.0017),r,1,7),stalk);
  mesh.castShadow=true;scene.add(mesh);return mesh;
 });
 const cap=new T.Mesh(new T.CapsuleGeometry(.023,.123,2,8),
  new T.MeshStandardMaterial({color:0x9b7c4d,roughness:.65}));
 cap.castShadow=true;scene.add(cap);
 // [release, radius, horizontal X, upward speed, inboard speed, life, glint].
 // Two larger beads leave the saturated reed tip and arc away. Finer mist
 // goes sideways, has no emissive contribution and dies sooner.
 const dropPaths=[
  [.009,.0183,.26,1.98,-1.75,.339,.87],[.033,.0063,.72,1.62,-.96,.255,.44],
  [.014,.0108,-.14,1.86,-1.20,.293,.58],[.058,.0077,.09,1.35,-1.93,.234,.49],
  [.084,.0069,.35,1.61,-1.45,.263,.39],[.025,.0122,.51,1.78,-1.52,.273,.68],
 ] as const;
 const droplets=dropPaths.map(([,r,,,,,glint])=>{
  const light=new T.Color(0xacc0cc).multiplyScalar(glint);
  const water=new T.MeshStandardMaterial({color:light,metalness:.12+glint*.13,roughness:.23+(1-glint)*.24,
   emissive:0x314655,emissiveIntensity:glint>.8?.09:0,transparent:true});
  const mesh=new T.Mesh(new T.SphereGeometry(r,10,7),water);
  mesh.visible=false;scene.add(mesh);return mesh;
 });
 const glint=ease;
 function at(p:number){
  const pressure=p<0?glint(p,-.96,-.022):Math.exp(-9.4*p)*Math.cos(37*p);
  const tip=settle.clone().lerp(contact,pressure).add(V(0,.012*Math.sin(6*p)*(1-Math.abs(pressure)),0));
  function stem(u:number){
   return root.clone().lerp(tip,u).add(V(.072*Math.sin(Math.PI*u),.112*Math.sin(Math.PI*u),.028*Math.sin(Math.PI*u)));
  }
  for(let i=0;i<links.length;i++){
   const a=stem(i/links.length),b=stem((i+1)/links.length),arm=b.clone().sub(a),n=links[i];
   n.position.copy(a).lerp(b,.5);n.quaternion.setFromUnitVectors(up,arm.normalize());n.scale.y=a.distanceTo(b)+.006;
  }
  cap.position.copy(tip);
  cap.quaternion.copy(links[links.length-1].quaternion);
  droplets.forEach((m,i)=>{
   const [delay,r,vx,vy,vz,life,g]=dropPaths[i],t=p-delay;
   m.visible=t>0&&t<life;
   if(!m.visible)return;
   m.position.copy(contact).add(V(vx*t+(i%3-1)*r,vy*t-6.1*t*t,vz*t+(i-2)*.006));
   m.material.opacity=(.54+g*.42)*(1-ease(t,life*.74,life));
   m.scale.setScalar(1-.18*t/life);
  });
 }
 return {at,contact,cap,timber,droplets};
}
