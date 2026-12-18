import * as T from 'three';
import {makeHeron} from './bird';
import type {Pose} from './pose';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,alpha:true});
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.13;
const stage=document.querySelector<HTMLElement>('#stage')!;
stage.append(renderer.domElement);
const studio=new T.Scene();
studio.add(new T.HemisphereLight(0xe3eff8,0x8c8980,1.61));
for(const [color,intensity,x,y,z] of [[0xfff1de,2.64,-3,5,4],[0xcee9ff,2.83,2,4,-4],[0xe3fcff,.38,-4,.5,-2]]){
 const l=new T.DirectionalLight(color,intensity);l.position.set(x,y,z);studio.add(l);
}
const birds=Array.from({length:5},(_,i)=>makeHeron(studio,V(),0,1,i));
const o=new T.OrthographicCamera(-2,2,1.25,-1.25,.02,200);
interface View {
 bird?:number;eye?:number[];aim?:number[];pose?:Pose;span?:number;width?:number;height?:number;
}
function inspectBird({bird=0,eye=[-6,1,2],aim=[0,.765,.055],pose={neck:.055},span=1.84,width=innerWidth,height=innerHeight}:View={},save=true){
 renderer.setSize(width,height,false);
 const k=span/2;
 o.top=k;o.bottom=-k;o.left=-k*width/height;o.right=-o.left;
 o.position.fromArray(eye).add(V().fromArray(aim));o.lookAt(V().fromArray(aim));o.updateProjectionMatrix();
 birds.forEach((b,i)=>{b.root.visible=i===bird;if(b.root.visible)b.pose(pose,0)});
 renderer.render(studio,o);
 return save?renderer.domElement.toDataURL('image/png'):undefined;
}
Object.assign(window,{inspectBird});
let id=Math.min(4,Math.max(0,Number(new URL(location.href).searchParams.get('bird'))||0));
const control=(id:string)=>document.getElementById(id) as HTMLInputElement;
const neck=control('neck'),spread=control('wings');
const crest=document.querySelector<HTMLSelectElement>('#crest');
if(crest)crest.value=String(id);
const controls=document.querySelectorAll<HTMLButtonElement>('button[data-view]');
let yaw=-1.541,elevation=.083,preset='side',pending=false,upright=0;
function draw(){
 pending=false;
 const n=Number(neck.value)/100,w=Number(spread.value)/100;
 const cw=stage.clientWidth,ch=stage.clientHeight;
 if(!cw||!ch)return;
 const balanced=T.MathUtils.smoothstep(w,.23,.97);
 const direction=[Math.sin(yaw)*Math.cos(elevation),Math.sin(elevation),Math.cos(yaw)*Math.cos(elevation)].map(v=>v*6);
 const span=Math.max(1.90+.36*n+1.56*w+.298*upright,(2.82+.949*n+2.68*w-.827*upright)*ch/cw);
 const ratio=Math.min(2,devicePixelRatio||1);
 inspectBird({bird:id,eye:direction,aim:[0,.682+.21*n+.505*w+.201*upright,.065+.342*n-.121*w+.043*upright],span,
  width:Math.round(cw*ratio),height:Math.round(ch*ratio),pose:{neck:n,pitch:.115,yaw:balanced*.24,wings:w,upright}},false);
 control('length').value=neck.value+'%';control('fan').value=spread.value+'%';
 controls.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===preset)));
}
function request(){
 if(!pending){pending=true;requestAnimationFrame(draw);}
}
function view(name:string){
 preset=name;
 if(name==='perch'){upright=1;yaw=-1.569;elevation=.052;neck.value='0';spread.value='0';}
 if(name==='reset'){upright=0;neck.value='0';spread.value='0';preset='side';}
 if(name==='spread'){upright=0;yaw=2.82;elevation=.675;spread.value='100';}
 if(name==='back'){yaw=2.436;elevation=.389;}
 if(name==='hero'){yaw=-.923;elevation=.197;}
 if(preset==='side'){upright=0;yaw=-1.541;elevation=.083;}
 request();
}
controls.forEach(b=>b.addEventListener('click',()=>view(b.dataset.view!)));
crest?.addEventListener('change',()=>{id=T.MathUtils.clamp(Number(crest.value)||0,0,4);request();});
neck.addEventListener('input',request);spread.addEventListener('input',request);
stage.addEventListener('pointerdown',e=>stage.setPointerCapture(e.pointerId));
stage.addEventListener('pointermove',e=>{
 if(stage.hasPointerCapture(e.pointerId)){
  preset='';yaw-=e.movementX*.009;elevation=T.MathUtils.clamp(elevation+e.movementY*.008,-1.29,1.29);request();
 }
});
window.addEventListener('resize',request);draw();
