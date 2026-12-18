import * as T from 'three';
import {makeHeron} from './bird';
import {river} from './river';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.14;document.body.append(renderer.domElement);
const studio=new T.Scene();studio.background=new T.Color(0x303636);
const stage=new T.Scene();stage.background=new T.Color(0x294350);stage.fog=new T.FogExp2(0x293e49,.038);
function light(scene:T.Scene){
 scene.add(new T.HemisphereLight(0xaccae3,0x4b4431,2.02));
 for(const [c,int,x,y,z] of [[0xffd3a1,2.28,-6,9,5],[0x93cfe9,2.24,6,7,-6],[0x8eb0c3,.38,0,2,10]]){
  const l=new T.DirectionalLight(c,int);l.position.set(x,y,z);scene.add(l);
 }
}
light(studio);light(stage);
const model=makeHeron(studio,V(),0,1.07,0);
const floor=new T.Mesh(new T.PlaneGeometry(140,140),new T.MeshStandardMaterial({color:0x3b4240,roughness:1}));
floor.rotation.x=-Math.PI/2;floor.position.y=-.011;studio.add(floor);
const drift=river(stage);
const o=new T.OrthographicCamera(-2,2,1.25,-1.25,.02,200);
const p=new T.PerspectiveCamera(42,innerWidth/innerHeight,.04,200);
const poses=[
 {eye:V(3.7,1.85,5.9),aim:V(0,.72,0),pose:{neck:0,body:-.04,puff:.18,pupil:.69}},
 {eye:V(6.0,1.60,.35),aim:V(0,.72,.13),pose:{neck:.10,puff:.090,pitch:.03}},
 {eye:V(5.5,1.58,1.40),aim:V(0,.69,.67),pose:{neck:.99,pitch:.76,pupil:.56,gape:.18}},
 {eye:V(.02,1.52,6.0),aim:V(0,.72,.12),pose:{neck:.035,pitch:.02,puff:.09}}
];
const shots=[
 {eye:V(-7.7,1.47,5.45),aim:V(-4.29,.64,.19),f:42},
 {eye:V(6.0,2.74,12.4),aim:V(.1,.43,.25),f:42},
 {eye:V(3.99,1.2,3.55),aim:V(5.45,.61,-.23),f:34}
];
function review(kind:string,i:number){
 if(kind==='model'){
  const ratio=innerWidth/innerHeight, range=i===2?1.11:1.09;
  o.top=range;o.bottom=-range;o.left=-range*ratio;o.right=range*ratio;o.updateProjectionMatrix();
  const q=poses[i];o.position.copy(q.eye);o.lookAt(q.aim);model.pose(q.pose,0);renderer.render(studio,o);
 }else{
  const q=shots[i];p.position.copy(q.eye);p.lookAt(q.aim);p.fov=q.f;p.updateProjectionMatrix();drift(0);renderer.render(stage,p);
 }
}
Object.assign(window,{review});review('model',0);
