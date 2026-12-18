import * as T from 'three';
import type {WaterDisturbance} from '../blockout/sky';
import {stageBirds,windows,type Guest} from './bird-staging';
import {shelduckWake} from './shelduck-swim';
import {REACH_RUNTIME} from './route';
import {gravelShoal} from './gravel-shoal';
import {makeEgretSplash} from './egret-splash';

// Darken only the thin meniscus where each shank emerges. Feet are
// underwater: project from the model's actual pad and hock pairs to
// the waterline, not from the projected toes or a screen-space offset.
function pondContact(){
 const centers=new T.Uniform(new T.Vector4()),on=new T.Uniform(0);
 const effect:WaterDisturbance={
  uniforms:{phContact:centers,phHere:on},
  declarations:'uniform vec4 phContact; uniform float phHere;',
  slope:'',
  shade:`
    if(phHere>.5 && distance(xz,phContact.xy)<.51){
     for(int i=0;i<2;++i){
      vec2 delta=xz-(i==0?phContact.xy:phContact.zw);
      float r=length(delta);
      float ring=exp(-pow(abs(r-.065-.008*bend)*54.,2.));
      float contact=exp(-dot(delta,delta)*418.);
      float cut=1.-smoothstep(.09,.14,r);
      col*=1.-cut*(.55*contact+(.06+.09*wind)*ring);
     }
    }`
 };
 function register(root:T.Group){
  const named=(part:string)=>root.children.filter(o=>o.name===part)
   .map(o=>o.getWorldPosition(new T.Vector3()));
  const ends=named('Ardeola · flexible hock'),pads=named('Ardeola · toes emerge from a close pad');
  if(pads.length!==2||ends.length!==2)throw Error('Both pond heron leg pairs are required');
  const [a,b]=pads.map((p,i)=>{
   const q=ends[i];
   if(p.y>=0||q.y<=0)throw Error('Check pond heron waterline');
   return p.lerp(q,-p.y/(q.y-p.y));
  });
  centers.value.set(a.x,a.z,b.x,b.z);
 }
 return {effect,register,sync:(visible:boolean)=>{on.value=visible?1:0;}};
}
// One water mesh and one reflector. Inactive birds clear their traces.
export function createGuestCut(swimmer?:WaterDisturbance,listen=false,liftoff=false){
 const wake=shelduckWake(),shoal=gravelShoal(liftoff),a=swimmer,b=wake.effect,c=shoal.effect;
 const contact=listen?pondContact():undefined;
 const stack=a?[a,b,c]:[b,c];
 if(contact)stack.push(contact.effect);
 const splash=liftoff?makeEgretSplash():undefined;
 if(splash)stack.push(splash.effect);
 const effect:WaterDisturbance={
  uniforms:Object.assign({},...stack.map(layer=>layer.uniforms)),
  declarations:stack.map(layer=>layer.declarations).join('\n'),
  slope:stack.map(layer=>layer.slope).join('\n'),
  shade:stack.map(layer=>layer.shade).join('\n'),
 };
 function place(scene:T.Scene,solids:T.Mesh[]){
  const cast=stageBirds(scene,solids,wake,listen,liftoff);
  contact?.register(cast.roots.pond);
  shoal.register(solids,cast.landings.right);
  if(splash&&cast.touches)splash.mount(scene,cast.touches);
  function posePond(t:number,on=true){cast.posePond(t,on);contact?.sync(on);}
  function poseDuck(t:number,on=true){cast.poseDuck(t,on);}
  function poseEgret(t:number,on=true,fly=false,corrected=true,ventral=false,settle=false){
   const s=cast.poseEgret(t,on,fly,corrected,ventral,settle);
   shoal.sync(on,s.contact);splash?.pose(t,s.flying&&fly);
  }
  return {...cast,spray:splash?.read,posePond,poseDuck,poseEgret,
   pose(t:number,enabled:boolean,fly=false,corrected=true,ventral=false,settle=false){
    const on=enabled?cast.active(t):[];
    posePond(t,on.includes('pond'));poseDuck(t,on.includes('duck'));
    poseEgret(t,on.includes('egret'),fly,corrected,ventral,settle);
   }};
 }
 return {effect,place,windows};
}

type Cast=Pick<ReturnType<typeof stageBirds>,'roots'|'features'|'active'|'landings'>;
const v=()=>new T.Vector3();
export function guestDiagnostics(cast:Cast,cam:T.PerspectiveCamera,obstacles:T.Object3D[]){
 function marks(id:Guest){
  return cast.features()[id].map(p=>{
   const dir=p.clone().sub(cam.position),z=dir.length();
   const ray=new T.Raycaster(cam.position,dir.normalize(),.04,z-.01);
   const block=ray.intersectObjects(obstacles,true).find(h=>{
    let q:T.Object3D|null=h.object;
    while(q){if(!q.visible)return false;q=q.parent;}
    return true;
   });
   const mark=p.clone().project(cam);
   return {world:p.toArray(),pixels:[(1+mark.x)*1280,(1-mark.y)*720],blocked:block?.object.name??null};
  });
 }
 // Measured using real mesh vertices above the original water plane;
 // these bounds are projections, not a substitute for looking at the image.
 function describe(){
  const p=v(),box=new T.Box3();
  const ids=Object.keys(cast.roots) as Guest[];
  return ids.filter(id=>cast.roots[id].visible).map(id=>{
   const root=cast.roots[id];box.makeEmpty();
   root.traverseVisible(o=>{
    if(!(o instanceof T.Mesh)||o.material instanceof T.ShaderMaterial)return;
    const a=o.geometry.getAttribute('position');
    for(let i=0;i<a.count;i++){
     o.getVertexPosition(i,p).applyMatrix4(o.matrixWorld);
     if(p.y<0)continue;
     p.project(cam);
     box.expandByPoint(p.set((1+p.x)*1280,(1-p.y)*720,p.z));
    }
   });
   return {id,root:root.position.toArray(),scale:root.scale.y,
    box:[box.min.x,box.min.y,box.max.x,box.max.y],points:marks(id)};
  });
 }
 function exclusivity(step=60){
  let simultaneous=0,frames=0;
  const samples:Record<string,number>={pond:0,duck:0,egret:0,empty:0};
  for(let frame=0;frame<=REACH_RUNTIME*step;frame++){
   const ids=cast.active(frame/step);frames++;
   if(!ids.length)samples.empty++;
   for(const id of ids)samples[id]++;
   if(ids.length>1)simultaneous++;
  }
  return {step,frames,samples,simultaneous};
 }
 return {describe,exclusivity,bed:cast.landings};
}
