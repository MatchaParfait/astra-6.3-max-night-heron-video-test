import * as T from 'three';
import {makeHeron} from '../bird';
import type {Stage} from './layout';
import {setCamera} from './layout';

// Orthographic reference pass for the plan. Each scene root is copied without
// re-posing it. For the same scale in the map, one unit maps to exactly 160 px.
export function topView(stage:Stage){
  const ortho=new T.OrthographicCamera(-11,11,3,-3,.02,30);
  ortho.position.set(0,12,0);ortho.up.set(0,0,-1);ortho.lookAt(0,0,0);
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
  renderer.setSize(22*160,6*160,false);
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;
  const scene=new T.Scene();
  scene.add(new T.HemisphereLight(0xe3edf8,0x9c8d74,1.64));
  const key=new T.DirectionalLight(0xffe5c6,2.67);key.position.set(-3,6,3);
  const rim=new T.DirectionalLight(0xe3f5fe,2.24);rim.position.set(3,5,-3);
  scene.add(key,rim);
  for(const bird of stage.birds)scene.add(bird.root.clone());
  renderer.render(scene,ortho);
  const pass={png:renderer.domElement.toDataURL(),left:-11,top:-3,scale:160};
  renderer.dispose();
  return pass;
}

export function clearance(stage:Stage,bank:T.Mesh[]){
  const ray=new T.Raycaster();
  // Compare both actual foot pivots against the surface below by a vertical ray.
  const footing=stage.stations.map(({x,z,heading,size,id,y})=>[-1,1].map(side=>{
    const foot=new T.Vector3(side*.135,0,.018+side*.092)
      .multiplyScalar(size).applyAxisAngle(new T.Vector3(0,1,0),heading).add(new T.Vector3(x,y,z));
    ray.set(foot.clone().add(new T.Vector3(0,2,0)),new T.Vector3(0,-1,0));
    const below=ray.intersectObjects(bank,false)[0];
    return {name:below?.object.name,gap:below?foot.y-below.point.y:null};
  }));
  // This calibration rig is never attached to a rendered scene. A single static
  // max-span envelope checks framing; it is neither a motion nor a collision test.
  const s=stage.stations[3],surveyScene=new T.Scene();
  const gauge=makeHeron(surveyScene,new T.Vector3(s.x,s.y,s.z),s.heading,s.size,s.id);
  gauge.pose({wings:1,hop:.335},0);
  surveyScene.updateMatrixWorld(true);
  const camera=new T.PerspectiveCamera(35,16/9,.04,125);
  setCamera(camera,s.beat);
  const box=new T.Box3(),world=new T.Box3(),p=new T.Vector3();
  const left=new T.Vector3(+Infinity,0,0),right=new T.Vector3(-Infinity,0,0),top=new T.Vector3(0,-Infinity,0);
  gauge.root.traverseVisible(o=>{
    if(!(o instanceof T.Mesh)||o.material.transparent)return;
    for(let i=0;i<o.geometry.attributes.position.count;i++){
      o.getVertexPosition(i,p);p.applyMatrix4(o.matrixWorld);world.expandByPoint(p);
      if(p.x<left.x)left.copy(p);
      if(p.x>right.x)right.copy(p);
      if(p.y>top.y)top.copy(p);
      box.expandByPoint(p.project(camera));
    }
  });
  const sight=[left,right,top].map(point=>{
    const d=point.clone().sub(camera.position);
    ray.set(camera.position,d.clone().normalize());
    ray.far=d.length()-.002;
    const hit=ray.intersectObjects(bank,false)[0];
    return {point:point.toArray(),blocker:hit?.object.name??null};
  });
  return {footing,span:{min:world.min.toArray(),max:world.max.toArray(),sight,
    margins:{left:(1+box.min.x)/2,right:(1-box.max.x)/2,top:(1-box.max.y)/2,bottom:(1+box.min.y)/2}}};
}
