import * as T from 'three';
import {traceShade} from './terrain-water';
import {dusk} from '../blockout/sky';
import {buildFeatureBank} from './terrain-bank';
import {buildFeaturePier} from './terrain-pier';
import {buildFeaturePlants} from './terrain-plants';

/** A single physical set. The host owns cameras, cast, action cues and lights. */
export function makeFeatureTerrain(scene:T.Scene){
  const group=new T.Group();
  group.name='Continuous forest · sandspit · inlet';
  scene.add(group);
  const {solids,groundY,footingY}=buildFeatureBank(scene,group);
  const bridge=buildFeaturePier(group);
  const windAt=buildFeaturePlants(group,groundY);
  const sun=new T.Vector3(-.72,.35,.67);
  const trunks=group.getObjectByName('Willow grove · rooted timber') as T.Mesh;
  traceShade(scene,[...solids,bridge,trunks],sun);
  const waterAt=dusk(scene,sun);
  function update(t:number){waterAt(t);windAt(t);}
  return {group,groundY,footingY,solids,bridge,update};
}
