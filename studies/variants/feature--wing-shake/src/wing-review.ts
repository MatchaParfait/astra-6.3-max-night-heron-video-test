import * as T from 'three';
import * as bird from './bird';
// The review can run on the original rig or after the adult finish lands.
const {makeDetailedHeron:makeHero=bird.makeHeron}=(Object.assign({},bird) as
  typeof bird & {makeDetailedHeron?:typeof bird.makeHeron});
import {act4} from './acts/startle';
import {storyActionTime} from './story-timing';
import {storyReaction} from './story-reactions';
import {applyWingShake,wingPhysicalTime,wingPose} from './feature/wing-shake';
import {dressing} from './feature/wing-stage';

const find=(id:string)=>document.getElementById(id)!;
const frame=document.querySelector('main')!,status=find('status');
function init(){
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.13;
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-3,3,2,-2,.01,85);
  const stage=dressing(scene),heron=makeHero(scene,new T.Vector3(0,.216,0),0,1,3);
  heron.root.traverse(m=>{if(m instanceof T.Mesh&&!m.material.transparent)m.castShadow=true;});
  const canvas=renderer.domElement;canvas.setAttribute('aria-label','拖动旋转，检查三梳展翅与落脚');frame.append(canvas);
  const seek=find('seek') as HTMLInputElement,button=find('play');
  const first=-.765,last=2.145;
  let mode='ramp',take='new',view='hero',firstPlay=true;
  let yaw=-.574,pitch=.175,playing=false,raf=0,stamp=0;
  const physical=(s:number)=>mode==='ramp'?wingPhysicalTime(s):mode==='slow'?.2*s:s;
  const screen=(p:number)=>{
    if(mode==='real')return p;
    if(mode==='slow')return p*5;
    if(p<=0)return p;
    if(p>=1.08)return p+2.32;
    let a=0,b=3.4;
    for(let i=0;i<40;i++){const m=(a+b)*.5;if(wingPhysicalTime(m)<p)a=m;else b=m;}
    return (a+b)*.5;
  };
  const duration=()=>screen(last)-screen(first);
  let elapsed=screen(.651)-screen(first);
  const current=()=>physical(elapsed+screen(first));
  function pose(p:number){
    const t=58.4+p;
    const input=take==='new'?wingPose(p):storyReaction(3,act4(storyActionTime(3,t)),t);
    heron.pose(input,p);
    applyWingShake(heron,take==='new'?p:-1);
    stage(p);heron.root.updateMatrixWorld(true);
  }
  const shot=(p:number)=>{
    const width=frame.clientWidth,height=frame.clientHeight;
    if(!width||!height)return;
    const scale=Math.min(devicePixelRatio||1,2,2560/width);
    const w=Math.round(width*scale),h=Math.round(height*scale),aspect=width/height;
    if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false);
    const detail=view==='feet';
    const target=new T.Vector3(0,detail?.52:1.722,detail?.036:0);
    camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    camera.position.multiplyScalar(9).add(target);
    camera.lookAt(target);
    const span=detail?Math.max(.97,1.65/aspect):Math.max(3.73,5.84/aspect);
    camera.top=span*.5;camera.bottom=-camera.top;
    camera.right=camera.top*aspect;camera.left=-camera.right;
    camera.updateProjectionMatrix();
    pose(p);renderer.render(scene,camera);
    button.textContent=playing?'暂停':'播放';
    seek.max=String(Math.round(1000*duration()));
    seek.value=String(Math.round(elapsed*1000));
    const rate=mode==='slow'?.2:mode==='real'?1:(physical(screen(p)+.0001)-physical(screen(p)-.0001))/.0002;
    const phrase=p<0?'静候':p<.155?'回眼 · 抓趾':p<.29?'压肩':p<.51?'肘先开':p<.72?'腕带羽尖':p<.91?'下拍':p<1.084?'回抖':p<1.33?'落稳 · 收翼':p<1.89?'冠羽余振':'平静';
    find('beat').textContent=take==='old'?'旧动作 · 同步对照':phrase;
    find('clock').textContent=rate.toFixed(2)+'×　'+elapsed.toFixed(2)+' / '+duration().toFixed(2)+' s';
    document.querySelectorAll<HTMLButtonElement>('button[data-view],button[data-take],button[data-time]').forEach(b=>{
      const active=b.dataset.view===view||b.dataset.take===take||b.dataset.time===mode;
      b.setAttribute('aria-pressed',String(active));
    });
    status.hidden=true;frame.dataset.ready='true';
  };
  function draw(){shot(current());}
  function halt(){playing=false;cancelAnimationFrame(raf);}
  function tick(now:number){
    elapsed=Math.min(duration(),elapsed+Math.max(0,now-stamp)/1000);stamp=now;
    if(elapsed>=duration())playing=false;
    draw();if(playing)raf=requestAnimationFrame(tick);
  }
  function play(){
    if(firstPlay||elapsed>=duration()-.001)elapsed=0;
    firstPlay=false;
    playing=true;stamp=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(tick);
  }
  button.onclick=()=>{if(playing){halt();draw();}else play();};
  find('restart').onclick=()=>{elapsed=0;play();};
  seek.oninput=()=>{halt();firstPlay=false;elapsed=Number(seek.value)/1000;draw();};
  document.querySelectorAll<HTMLButtonElement>('button[data-time]').forEach(b=>b.onclick=()=>{
    const p=current();mode=b.dataset.time!;elapsed=screen(p)-screen(first);draw();
  });
  document.querySelectorAll<HTMLButtonElement>('button[data-take]').forEach(b=>b.onclick=()=>{
    take=b.dataset.take!;draw();
  });
  document.querySelectorAll<HTMLButtonElement>('button[data-view]').forEach(b=>b.onclick=()=>{
    view=b.dataset.view!;
    [yaw,pitch]=view==='front'?[0,.052]:view==='back'?[2.84,.495]:view==='feet'?[-.91,.228]:[-.574,.175];
    draw();
  });
  let x=0,y=0;
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);x=e.clientX;y=e.clientY;};
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId))return;
    if(view!=='feet')view='orbit';
    yaw-=(e.clientX-x)*.008;pitch=T.MathUtils.clamp(pitch+(e.clientY-y)*.009,.022,1.12);
    x=e.clientX;y=e.clientY;draw();
  };
  window.onkeydown=e=>{
    if(e.target instanceof HTMLButtonElement&&e.key===' ')return;
    if(e.key===' '){e.preventDefault();button.click();}
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();halt();firstPlay=false;
      elapsed=T.MathUtils.clamp(elapsed+(e.key==='ArrowLeft'?-1:1)/60,0,duration());draw();
    }
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){halt();draw();}});
  new ResizeObserver(draw).observe(frame);
  if(new URLSearchParams(location.search).has('audit')){
    Object.assign(window,{wingAudit:{heron,pose,camera,wingPhysicalTime,wingPose,current,
      seek:(p:number)=>{halt();elapsed=screen(p)-screen(first);shot(p);}}});
  }
  draw();
}
try{init();}catch(error){
  status.innerText='未能启动三维显示，请在支持 WebGL 2 的浏览器打开。';throw error;
}
