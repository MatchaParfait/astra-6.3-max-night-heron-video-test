import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {makeExpandedTerrain,REACH_STAGE,REACH_SUN} from './terrain';

const pick=[
  {label:'斜降看西柳林',eye:[-37.5,4.16,7.05],target:[-31.29,1.22,10.68],fov:38.6,time:15},
  {label:'近看孤浅滩',eye:[-22.68,1.17,19.65],target:[-21.05,.65,15.78],fov:34.4,time:47},
  {label:'大空弯 · 两岸',eye:[-12,5.60,6.0],target:[12.37,1.10,2.81],fov:45,time:82},
  {label:'桥脚 · 有水跨',eye:[8.21,1.42,8.61],target:[10.27,.60,4.07],fov:40.4,time:124.6},
  {label:'跨过桥端看新岸',eye:[16.35,5.97,5.56],target:[19.28,.80,-5.65],fov:46.2,time:141},
  {label:'内湾 · 低水窗',eye:[21.75,1.72,-8.37],target:[18.24,1.25,-6.55],fov:35.2,time:156},
  {label:'泥汊 · 两条行线',eye:[25.99,.77,-14.08],target:[25.55,.58,-9.80],fov:35.2,time:217},
  {label:'豁口 · 出河段',eye:[44.64,5.04,-14.16],target:[63.15,1.28,-6.37],fov:44,time:284},
  {label:'总图 · 核对实体距离',eye:[-.6,61,24],target:[.4,.2,0],fov:70,time:94},
] as const;
const screen=document.querySelector<HTMLDivElement>('#screen')!,caption=document.querySelector('#caption')!;
const query=new URLSearchParams(location.search),detail=query.get('detail')==='block'?'block':'art';
document.documentElement.dataset.detail=detail;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(44,16/9,.045,265);
scene.fog=new T.Fog(0x8d9099,14,122);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,alpha:false});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.025;
renderer.shadowMap.enabled=detail==='art'&&query.get('flat')!=='1';
renderer.shadowMap.type=T.PCFSoftShadowMap;
screen.append(renderer.domElement);
const orbit=new OrbitControls(camera,renderer.domElement);
orbit.enableDamping=false;orbit.minDistance=.8;orbit.maxDistance=130;
orbit.maxPolarAngle=Math.PI*.51;
const skyFill=new T.HemisphereLight(0xc9daf2,0x495851,1.55);
const sun=new T.DirectionalLight(0xffdfb4,3.0),sunVector=new T.Vector3(...REACH_SUN).normalize();
sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-15,right:15,top:13,bottom:-16,near:.13,far:79});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.027;sun.shadow.bias=-.00015;
scene.add(skyFill,sun,sun.target);
const stage=makeExpandedTerrain(scene,{detail});
const pins=new T.Group();scene.add(pins);
for(const [x,z,y] of Object.values(REACH_STAGE)){
  const pin=new T.Mesh(new T.CylinderGeometry(.12,.14,1.18,14),new T.MeshStandardMaterial({color:0xdf8b3d}));
  pin.position.set(x,y+.59,z);pins.add(pin);
}
const coordinates=(a:readonly number[])=>'('+a.map(n=>n.toFixed(2)).join(', ')+')';
let index=0;
function draw(){renderer.render(scene,camera);}
function setView(k:number){
  index=Math.max(0,Math.min(pick.length-1,k|0));
  const shot=pick[index];pins.visible=index===8||query.get('pins')==='1';
  caption.textContent=`${shot.label} · ${shot.time.toFixed(1)} 秒参考位 · 机位 XYZ ${coordinates(shot.eye)} · 朝 ${coordinates(shot.target)}`;
  const select=document.querySelector<HTMLSelectElement>('#views')!;
  select.value=String(index);
  const link=new URL(location.href);link.searchParams.set('detail',detail==='block'?'art':'block');
  if(index>0)link.searchParams.set('view',String(index));
  const toggle=document.querySelector<HTMLAnchorElement>('#toggle')!;toggle.href=link.href;
  toggle.textContent=detail==='block'?'对照：美术版':'对照：灰盒';
  orbit.target.fromArray(shot.target);
  camera.position.fromArray(shot.eye);camera.fov=shot.fov;camera.updateProjectionMatrix();
  sun.target.position.fromArray(shot.target);sun.position.copy(sun.target.position).addScaledVector(sunVector,36);
  sun.target.updateMatrixWorld();stage.update(shot.time);orbit.update();
  draw();return shot;
}
function resize(){
  const {clientWidth:w,clientHeight:h}=screen;
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();draw();
}
for(let i=0;i<pick.length;i++){
  const e=document.createElement('option');e.value=String(i);e.textContent=pick[i].label;
  document.querySelector('#views')!.append(e);
}
document.querySelector<HTMLSelectElement>('#views')!.addEventListener('change',e=>setView(Number((e.target as HTMLSelectElement).value)));
orbit.addEventListener('change',draw);
resize();
const requested=Number(query.get('view')??0);
setView(Number.isFinite(requested)?requested:0);
new ResizeObserver(resize).observe(screen);
(window as unknown as {reachTerrainStudy:unknown}).reachTerrainStudy={detail,pick,setView,setTime:(t:number)=>{
  stage.update(t);draw();
},overview:()=>setView(8),surface:stage.probeSurface};
screen.dataset.ready='true';
