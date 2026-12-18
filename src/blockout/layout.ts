import * as T from 'three';
import {makeHeron} from '../bird';
import {CREST_NAMES} from '../crests-final';
import {clamp,type Pose} from '../pose';

// World convention: +X follows the bank, +Z crosses the near channel, Y=0 is the water.
export type XZ = [number,number];
interface Mark {
  x:number; z:number; y:number; heading:number; size:number;
  radius:XZ; pose:Pose; beat:number;
}
const marks:Mark[] = [
  {x:-6.22,z: .19,y:.26,heading: 1.27,size:1.04,radius:[1.24,.81],pose:{neck:0,pitch:.093,body:-.035},beat:2.08},
  {x:-3.16,z: .53,y:0,  heading: 1.03,size:1.01,radius:[.94,.66],pose:{neck:.102,pitch:.176},beat:4.67},
  {x:-.14, z:-.24,y:.27,heading:-1.41,size:.98,radius:[1.02,.77],pose:{upright:.78,neck:.018,pitch:.138,yaw:-.10},beat:7.10},
  {x:3.42, z: .58,y:.17,heading:  .49,size:1.00,radius:[1.33,.88],pose:{upright:.28,neck:.036,pitch:.115},beat:9.72},
  {x:7.53, z:-.94,y:.24,heading: 1.38,size:.96,radius:[1.35,.76],pose:{upright:.075,neck:.109,pitch:.06},beat:13.68}
];

export function stageBirds(scene:T.Scene) {
  const stations=marks.map((mark,id)=>({...mark,id,crest:CREST_NAMES[id]}));
  const strike=new T.Vector3();
  const birds=stations.map(s=>{
    const anchor=new T.Vector3(s.x,s.y,s.z);
    const bird=makeHeron(scene,anchor,s.heading,s.size,s.id);
    if(s.id===1){
      // Survey the existing rig before the first frame; the stage height,
      // not the bird or the water, is calibrated to the proposed tip contact.
      bird.pose({neck:1,pitch:.825,body:-.012},0);
      anchor.y=s.y=-bird.billWorld().y;
      bird.pose({neck:1,pitch:.825,body:-.012},0);
      strike.copy(bird.billWorld());
    }
    bird.pose(s.pose,0);
    bird.root.name='Station '+(s.id+1)+' · '+s.crest;
    bird.root.traverse(o=>{if(o instanceof T.Mesh&&!o.material.transparent)o.castShadow=true;});
    return bird;
  });
  scene.updateMatrixWorld(true);
  return {birds,stations,strike};
}
export type Stage=ReturnType<typeof stageBirds>;

// Time in this camera study only, eye xyz, point of interest xyz, vertical FOV.
const path=[
  [0.00, -3.84,.72,6.87, -4.51,.93,.15,29.3],
  [1.00, -5.55,.84,5.22, -5.47,.94,.16,31.3],
  [2.08, -6.58,1.08,3.87,-6.09,.96,.23,31.6],
  [3.30, -5.20,1.31,4.05,-4.71,.90,.35,34.5],
  [4.67, -3.91,1.59,4.62,-2.60,.82,.81,36.5],
  [5.46, -3.01,1.66,4.53,-2.02,.94,.70,36.5],
  [7.10, -.58,1.36,3.94,  -.22,1.19,-.09,34.4],
  [8.05,  .69,1.26,4.57,   .90,1.21,.06, 35.0],
  [9.72, 2.98,1.93,5.99,  3.53,1.61,.65, 35.26],
  [10.52,4.00,1.31,5.82,  4.08,1.30,.61, 35.4],
  [11.55,5.38,1.22,5.04,  5.76,1.15,.23, 34.8],
  [12.68,6.92,1.16,3.83,  7.31,1.08,-.69,33.4],
  [13.68,7.90,1.15,3.20,  7.76,1.02,-.89,32.1],
  [14.50,8.24,1.20,3.04,  7.86,1.03,-.92,31.9],
];
export const duration=path[path.length-1][0];

// One differentiable track. Time-aware, slope-limited Hermite tangents avoid
// a zoom or tilt overshoot between short and long intervals.
export function viewAt(time:number) {
  const t=clamp(time,0,duration);
  let i=0;
  while(i<path.length-2 && t>path[i+1][0])++i;
  const a=path[i],b=path[i+1],h=b[0]-a[0],u=(t-a[0])/h,v=u*u,w=u*v;
  function slope(k:number,d:number) {
    const grad=(j:number)=>(path[j+1][d]-path[j][d])/(path[j+1][0]-path[j][0]);
    if(k===0)return grad(0);
    if(k===path.length-1)return 0;
    const p=grad(k-1),q=grad(k);
    return p*q<=0?0:2*p*q/(p+q);
  }
  function at(d:number){
    return (2*w-3*v+1)*a[d]+(w-2*v+u)*h*slope(i,d)+(3*v-2*w)*b[d]+(w-v)*h*slope(i+1,d);
  }
  return {t,eye:[at(1),at(2),at(3)],aim:[at(4),at(5),at(6)],fov:at(7)};
}
export function setCamera(camera:T.PerspectiveCamera,time:number){
  const view=viewAt(time);
  camera.position.fromArray(view.eye);
  camera.lookAt(new T.Vector3().fromArray(view.aim));
  camera.fov=view.fov;
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  return view;
}
