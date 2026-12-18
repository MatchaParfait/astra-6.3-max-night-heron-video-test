import * as T from 'three';
import {topView,clearance} from './blockout/proof';
import {dusk} from './blockout/sky';
import {buildBank} from './blockout/bank';
import {duration,stageBirds,viewAt,setCamera} from './blockout/layout';

const capture=new URL(location.href).searchParams.has('capture');
if(capture)document.body.classList.add('capture');
const screen=document.getElementById('screen')!;
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:capture});
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.105;
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate=false;
renderer.shadowMap.needsUpdate=true;
screen.append(renderer.domElement);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,16/9,.04,125);
scene.fog=new T.Fog(0x817a85,4.45,24);
scene.add(new T.HemisphereLight(0xd1e3f4,0x8c7c66,1.59));
function sun(color:number,strength:number,x:number,y:number,z:number){
  const lamp=new T.DirectionalLight(color,strength);lamp.position.set(x,y,z);scene.add(lamp);return lamp;
}
const key=sun(0xffe6c8,2.02,-5,8,4);
key.castShadow=true;
key.shadow.mapSize.set(2048,1024);
Object.assign(key.shadow.camera,{left:-11,right:11,top:8,bottom:-7,near:.02,far:32});
key.shadow.camera.updateProjectionMatrix();
key.shadow.bias=-.00033;
key.shadow.normalBias=.010;
sun(0xffd19e,2.52,2,3,-7);
sun(0xa5cdea,.87,5,3,5);
const stage=stageBirds(scene),bank=buildBank(scene,stage);
const waterAt=dusk(scene);
scene.updateMatrixWorld(true);

function draw(t:number){
  setCamera(camera,t);waterAt(t);renderer.render(scene,camera);
}
function fit(){
  const w=capture?innerWidth:Math.min(1920,Math.round(screen.clientWidth*Math.min(devicePixelRatio,1.6)));
  renderer.setSize(w,Math.round(w*9/16),false);
}
fit();
if(capture){
  // Both map and camera probes are taken from the live set rather than a second layout file.
  const survey=()=>{
    const ray=new T.Raycaster();
    const test=(point:T.Vector3)=>{
      const ndc=point.clone().project(camera);
      const inFrame=Math.abs(ndc.x)<1&&Math.abs(ndc.y)<1&&Math.abs(ndc.z)<1;
      const delta=point.clone().sub(camera.position);
      let clear=false;
      if(inFrame){
        ray.far=delta.length()-.002;
        ray.set(camera.position,delta.normalize());
        clear=ray.intersectObjects(bank.blockers,false).length===0;
      }
      return {x:(1+ndc.x)/2,y:(1-ndc.y)/2,inFrame,clear};
    };
    const sample=(t:number)=>{
      const view=setCamera(camera,t);
      const heads=stage.birds.map(b=>test(b.head.getWorldPosition(new T.Vector3())));
      const bills=stage.birds.map(b=>test(b.billWorld()));
      return {...view,heads,bills,strike:test(stage.strike)};
    };
    return {duration,stations:stage.stations,bank:bank.map,strike:stage.strike.toArray(),
      beats:stage.stations.map(s=>sample(s.beat)),
      path:Array.from({length:Math.round(duration*24)+1},(_,i)=>viewAt(i/24)),
      tests:Array.from({length:Math.round(duration*8)+1},(_,i)=>sample(i/8))};
  };
  Object.assign(window,{study:{duration,survey,draw,
    orthographic:()=>topView(stage),clearance:()=>clearance(stage,bank.blockers)}});
  draw(0);
}else{
  const play=document.querySelector<HTMLButtonElement>('#play')!;
  const scrub=document.querySelector<HTMLInputElement>('#scrub')!;
  const timer=document.querySelector('output')!;
  scrub.max=String(duration);
  let t=0,start=0,running=false;
  const show=()=>{
    draw(t);scrub.value=String(t);timer.value=t.toFixed(2)+' s';
  };
  const tick=(now:number)=>{
    if(!running)return;
    t=Math.max(0,Math.min((now-start)/1000,duration));show();
    if(t===duration){running=false;play.textContent='重播';}else requestAnimationFrame(tick);
  };
  play.onclick=()=>{
    running=!running;play.textContent=running?'暂停':'播放';
    if(running){if(t===duration)t=0;start=performance.now()-t*1000;requestAnimationFrame(tick);}
  };
  scrub.oninput=()=>{t=Number(scrub.value);start=performance.now()-1000*t;show();};
  window.addEventListener('resize',()=>{fit();show();});
  window.addEventListener('keydown',e=>{if(e.code==='Space'&&e.target!==play){e.preventDefault();play.click();}});
  show();
}
