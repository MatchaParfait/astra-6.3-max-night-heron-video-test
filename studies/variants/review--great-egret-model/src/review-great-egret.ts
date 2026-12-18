import * as T from 'three';
import {makeGreatEgret} from './great-egret';
import {makeDetailedHeron} from './bird';
import {applyAdultFeatherFinish} from './adult-feather-finish';
import {RIVER_KEY} from './reach/route';
const get=(id:string)=>document.getElementById(id)!;
const stage=document.querySelector('main')!;
const {clamp}=T.MathUtils;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {sin,cos,PI}=Math;
const angles={
 side:[PI/2,.036],angle:[-1.018,.116],front:[0,.062],behind:[2.56,.20],
 face:[1.424,.049],shoulder:[1.848,.308],feet:[-.821,.46]
};
type View=keyof typeof angles;
function review(){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const canvas=renderer.domElement;
 canvas.setAttribute('aria-label','大白鹭立体模型，可拖动环视和缩放');stage.append(canvas);
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-3,3,3,-3,.1,100);
 const hemi=new T.HemisphereLight(0xdce9f3,0x746d60,1.35);
 const key=new T.DirectionalLight(),rim=new T.DirectionalLight(0xd7ebff,1.5);
 key.castShadow=true;key.shadow.mapSize.set(2048,2048);
 Object.assign(key.shadow.camera,{left:-4.5,right:4.5,top:4.2,bottom:-4.2,near:.20,far:90});
 key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.0032;key.shadow.bias=-.00008;
 key.target.position.set(0,2,0);rim.target.position.copy(key.target.position);rim.position.set(-3.4,4,-4.45);
 const ground=new T.Mesh(new T.PlaneGeometry(50,50),new T.ShadowMaterial({opacity:.14}));
 ground.material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>',
   'gl_FragColor.a*=1.-smoothstep(.75,3.3,length(vShadowGround.xz));\n#include <tonemapping_fragment>');
  shader.vertexShader='varying vec3 vShadowGround;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',
    '#include <worldpos_vertex>\n vShadowGround=(modelMatrix * vec4(position,1.)).xyz;');
  shader.fragmentShader='varying vec3 vShadowGround;\n'+shader.fragmentShader;
 };
 ground.rotation.x=-PI/2;ground.receiveShadow=true;ground.position.y=-.0003;
 scene.add(hemi,key,rim,key.target,rim.target,ground);
 const egret=makeGreatEgret();scene.add(egret.root);
 let night:ReturnType<typeof makeDetailedHeron>|undefined;
 function adult(){
  if(!night){
   night=makeDetailedHeron(scene,V(),0,1,0);
   applyAdultFeatherFinish(night.root);
   night.pose({neck:.033,pitch:.053,body:-.014},0);
   night.root.traverse(o=>{if(o instanceof T.Mesh&&!o.material.isShaderMaterial)o.castShadow=o.receiveShadow=true;});
  }
  return night;
 }
 let warm=false,pair=false,view:View='side',zoom=1,free=false,[yaw,elevation]=angles.side;
 const views=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-view]'));
 const shift=V(),up=V(0,1,0),pivot=V(),focus=V();
 const pressed=(o:HTMLElement,b:boolean)=>o.setAttribute('aria-pressed',String(b));
 function frame(){
  const width=stage.clientWidth,height=stage.clientHeight;
  if(!width||!height)return;
  const dpr=Math.min(2,Math.max(devicePixelRatio,Math.min(2560/width,1440/height)));
  const w=Math.round(width*dpr),h=Math.round(height*dpr),A=width/height;
  if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false);
  const left=V(-cos(yaw),0,sin(yaw));
  const dir=V(sin(yaw)*cos(elevation),sin(elevation),cos(yaw)*cos(elevation));
  egret.root.position.set(0,0,0);
  if(night)night.root.visible=pair;
  let span=Math.max(5.83,3.62/A),center=V(0,2.13,.47);
  if(pair){
   // Slide the two stands along camera-right only: same depth, same scale and floor.
   egret.root.position.copy(left).multiplyScalar(1.51);
   adult().root.position.copy(left).multiplyScalar(-1.52);
   span=Math.max(6.02,6.72/A);center=V(0,2.14,.25);
  }else if(view==='face'){
   span=Math.max(.824,1.43/A);center=egret.face.clone();center.y-=.13;
  }else if(view==='shoulder'){
   span=Math.max(2.06,2.65/A);center=egret.shoulder.clone();center.y-=.085;
  }else if(view==='feet'){
   span=Math.max(1.63,1.73/A);center=egret.toes.clone();center.y-=.04;
  }
  if(!pair&&A<.82)span*=1.11;
  if(height<510)span*=1.08;
  focus.copy(center).add(shift);pivot.copy(focus).addScaledVector(dir,16);
  camera.position.copy(pivot);camera.up.copy(up);camera.lookAt(focus);
  camera.top=.5*span/zoom;camera.right=A*camera.top;camera.left=-camera.right;camera.bottom=-camera.top;
  camera.updateProjectionMatrix();
  renderer.toneMappingExposure=warm?1.10:1.005;
  key.position.copy(key.target.position).addScaledVector((warm?V(...RIVER_KEY):V(4.7,7.45,5.46)).normalize(),30);
  key.color.setHex(warm?0xffdfb4:0xffeddb);key.intensity=warm?2.92:2.265;
  hemi.groundColor.setHex(warm?0x6e6756:0x968e84);hemi.intensity=warm?1.07:1.34;
  rim.visible=!warm;
  stage.dataset.warm=String(warm);stage.dataset.pair=String(pair);
  renderer.render(scene,camera);
  for(const b of views)pressed(b,!free&&b.dataset.view===view);
  pressed(get('light'),warm);pressed(get('compare'),pair);
  stage.dataset.ready='true';
 }
 let queued=false;
 function request(){
  stage.dataset.ready='false';
  if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;frame();});}
 }
 function select(id:View){
  view=id;[yaw,elevation]=angles[id];zoom=1;shift.set(0,0,0);free=false;
  if(['face','shoulder','feet'].includes(id))pair=false;
  request();
 }
 function magnify(delta:number){zoom=clamp(zoom*delta,.65,9);request();}
 get('in').onclick=()=>magnify(1.25);get('out').onclick=()=>magnify(.8);
 get('light').onclick=()=>{warm=!warm;request();};
 get('compare').onclick=()=>{pair=!pair;select('side');};
 get('reset').onclick=()=>{pair=false;warm=false;select('side');};
 views.forEach((b)=>b.onclick=()=>select(b.dataset.view as View));
 window.addEventListener('resize',request);
 const pointers=new Map<number,T.Vector2>();
 canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,new T.Vector2(e.clientX,e.clientY));});
 canvas.addEventListener('pointermove',e=>{
  const start=pointers.get(e.pointerId);if(!start)return;
  const current=new T.Vector2(e.clientX,e.clientY),dx=current.x-start.x,dy=current.y-start.y;
  const other=Array.from(pointers.values()).find(k=>k!==start);
  if(other){
   magnify(current.distanceTo(other)/Math.max(1,start.distanceTo(other)));
  }
  if(other||e.shiftKey||e.buttons===2){
   const dist=(other?.5:1)*camera.top*2/canvas.clientHeight;
   shift.add(V(-dx*dist,dy*dist,0).applyQuaternion(camera.quaternion));
  }else{
   yaw-=dx*.008;elevation=clamp(elevation+dy*.006,-1.37,1.37);free=true;
  }
  pointers.set(e.pointerId,current);request();
 });
 for(const key of ['pointerup','pointercancel','lostpointercapture'] as const)canvas.addEventListener(key,e=>pointers.delete(e.pointerId));
 canvas.addEventListener('wheel',e=>{
  e.preventDefault();
  const x=2*e.clientX/canvas.clientWidth-1,y=1-2*e.clientY/canvas.clientHeight;
  const previous=zoom;magnify(Math.exp(-e.deltaY*.0012));
  shift.add(V(x*camera.right,y*camera.top,0).applyQuaternion(camera.quaternion).multiplyScalar(1-previous/zoom));
 },{passive:false});
 canvas.oncontextmenu=e=>e.preventDefault();
 canvas.ondblclick=()=>select(view);
 window.addEventListener('keydown',e=>{if(e.key==='Escape')get('reset').click();});
 frame();get('failure').hidden=true;
}
try{review();}catch(err){get('failure').textContent='模型未能载入。请用启用 WebGL 2 的桌面浏览器打开。';console.error(err);}
