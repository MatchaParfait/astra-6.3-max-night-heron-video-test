import * as T from 'three';
import type {WaterDisturbance} from '../blockout/sky';
import {stageBirds,windows,type Guest} from './bird-staging';
import {shelduckWake} from './shelduck-swim';
import {REACH_RUNTIME} from './route';
import {gravelShoal} from './gravel-shoal';

// Keep the original single water mesh and its reflector. The two sets of
// uniforms have separate namespaces; inactive birds clear their wake.
export function createGuestCut(swimmer?:WaterDisturbance){
 const wake=shelduckWake(),shoal=gravelShoal(),a=swimmer,b=wake.effect,c=shoal.effect;
 const stack=a?[a,b,c]:[b,c];
 const effect:WaterDisturbance={
  uniforms:Object.assign({},...stack.map(layer=>layer.uniforms)),
  declarations:stack.map(layer=>layer.declarations).join('\n'),
  slope:stack.map(layer=>layer.slope).join('\n'),
  shade:stack.map(layer=>layer.shade).join('\n'),
 };
 function place(scene:T.Scene,solids:T.Mesh[]){
  const cast=stageBirds(scene,solids,wake);
  shoal.register(solids,cast.landings.right);
  return {...cast,pose(t:number,enabled:boolean){
   cast.pose(t,enabled);shoal.sync(cast.roots.egret.visible);
  }};
 }
 return {effect,place,windows};
}

type Cast=ReturnType<typeof stageBirds>;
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
