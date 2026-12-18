import * as T from 'three';
import {dusk,type WaterDisturbance} from '../blockout/sky';
import {bakeRiverBed} from '../blockout/shallows';
import {buildFeaturePier} from '../feature/terrain-pier';
import {traceShade} from '../feature/terrain-water';
import {landforms,survey,REACH_SPAN,REACH_SUN} from './terrain-geo';
import {plantReach} from './terrain-plants';
import type {Detail} from './terrain-sediment';

export {REACH_STAGE,REACH_SPAN,REACH_SUN} from './terrain-geo';
export type {Detail,SurfaceHit,SurfaceType} from './terrain-sediment';

/** One physically larger river set, with a separate rollback-safe entry. */
export function makeExpandedTerrain(scene:T.Scene,{detail='art',disturbance,outletScale=false}:{detail?:Detail,disturbance?:WaterDisturbance,outletScale?:boolean}={}){
  const group=new T.Group();
  group.name='Expanded reach · west woods to branching river mouth';
  scene.add(group);
  const solids=landforms(group,detail),probeSurface=survey(solids);
  const footingY=(x:number,z:number)=>probeSurface(x,z).y;
  const groundY=(x:number,z:number)=>Math.max(0,footingY(x,z));
  // The lower surviving rail is a real shortened end assembly on this set;
  // the earlier cut keeps its shelf/rail height at the default.
  const bridge=buildFeaturePier(group,{lowEndRail:true});
  const place=new T.Matrix4().compose(new T.Vector3(11.14,0,10.30),
    new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),1.728),new T.Vector3(.64,1,1.06));
  // Bake the transform: surface queries, reflections and projected sunlight
  // all consume the same coordinates, no discrepancy with Object3D.matrix.
  bridge.geometry.applyMatrix4(place);
  bridge.name='Old pier · spans river arm from the south bank to isolated gravel';
  const vegetation=plantReach(group,groundY,detail,outletScale);
  const sun=new T.Vector3(...REACH_SUN);
  const art=detail==='art';
  bakeRiverBed(scene,solids,{width:art?2048:768,height:art?1120:416,x:-48,z:-25,spanX:98,spanZ:53});
  if(art)traceShade(scene,[bridge,...vegetation.casters,...solids],sun,true);
  const waterAt=dusk(scene,sun,{...REACH_SPAN,block:!art,disturbance});
  const update=(time:number)=>{vegetation.update(time);waterAt(time);};
  return {group,bridge,solids,groundY,footingY,probeSurface,update,useOutlet:vegetation.useOutlet};
}
