import * as T from 'three';
import {makeDetailedHeron} from '../bird';
import {dusk} from '../blockout/sky';
import {CREST_GROUP} from '../crests-final';
import {surface,random} from '../loft';
import {clamp,ease} from '../pose';
import {createAdultStalk,FEATURE_ADULT_CLOSE_STALK} from './adult-stalk';
import {createAdultDance} from './adult-dance';
import type {XZ} from './adult-foot-contact';

const $=<E extends HTMLElement>(id:string)=>document.getElementById(id) as E;
const screen=$('screen'),caption=$('scene-caption'),error=$('status');
const play=$<HTMLButtonElement>('play'),scrub=$<HTMLInputElement>('scrub'),rate=$<HTMLSelectElement>('rate');
const blur=$<HTMLInputElement>('blur'),blurLabel=$('blur-control'),time=$<HTMLOutputElement>('time');
const chooseStalk=$<HTMLButtonElement>('stalk'),chooseDance=$<HTMLButtonElement>('dance');
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,16/9,.04,105);
const direction=V(-.72,.35,.67).normalize(),rng=random(8143);
const caps=['独走三拍：看前脚怎样探住，胸和髋后移过去。','先停看，再突然向侧前一蹦。看惟一快拍和着地后那一次点步。'];
const worldLight=new T.HemisphereLight(0xcedbe6,0x70624a,1.15);
scene.fog=new T.Fog(0x7a7d87,8.8,31);
scene.add(worldLight);
const sun=new T.DirectionalLight(0xffd49a,2.65);
sun.position.copy(direction).multiplyScalar(15).add(V(1,.3,0));sun.target.position.set(1,.3,0);
sun.castShadow=true;
sun.shadow.mapSize.set(1536,1024);
Object.assign(sun.shadow.camera,{left:-7.3,right:7.3,top:4.6,bottom:-4.6,near:.1,far:35});
sun.shadow.bias=-.00025;sun.shadow.normalBias=.009;
scene.add(sun,sun.target);
const bounce=new T.DirectionalLight(0xa3c5db,.46);bounce.position.set(.28,3.4,-5);scene.add(bounce);
const wave=dusk(scene,direction);

// An isolated camera/footing study, not the long film's final slot.
// The same analytical bank surface draws the mesh and anchors the toes.
function shore(x:number){return -.92+.10*Math.cos(2.14*x)+.13*Math.sin(.87*x);}
function floor(x:number,z:number){
  const rim=z-shore(x);
  return .061+.028*Math.sin(2.68*x+1.13*z)+.017*Math.cos(4.13*z-1.41*x)
    +.019*Math.sin(5.97*x-3.11*z)+.32*ease(rim,1.61,4.94)-.155*(1-ease(rim,-.24,.32));
}
const earth=new T.Color(0x443a2f),sand=new T.Color(0x827459),wet=new T.Color(0x362d29);
const clay=surface(280,111,(u,v)=>{
  const x=-12+u*28,z=-1.7+v*12,y=floor(x,z);
  const swatch=clamp(.42+.15*Math.sin(11*x-9*z)+.17*Math.cos(22*z+21*x)+.20*rng());
  const color=earth.clone().lerp(sand,swatch).lerp(wet,(1-ease(z-shore(x),.13,1.16))*.64);
  return [V(x,y,z),color];
},true);
const dirt=new T.Mesh(clay,new T.MeshStandardMaterial({vertexColors:true,roughness:.86,side:T.DoubleSide}));
dirt.receiveShadow=true;scene.add(dirt);
const rock=new T.DodecahedronGeometry(1,1);
for(let i=0;i<64;i++){
  const x=-5.1+14*rng(),z=.50+5.15*rng(),radius=.045+.13*rng()**3;
  const stone=new T.Mesh(rock,new T.MeshStandardMaterial({color:earth.clone().lerp(sand,.27+.56*rng()),roughness:.88}));
  stone.position.set(x,floor(x,z)-.029,z);stone.scale.set(radius*(1+.49*rng()),radius*(.34+.28*rng()),radius);
  stone.rotation.y=6.3*rng();stone.castShadow=true;stone.receiveShadow=true;scene.add(stone);
}
const reedBase=new T.CylinderGeometry(.0022,.0085,1,5);
const wisp1=new T.MeshStandardMaterial({color:0x645d35,roughness:.79});
const wisp2=new T.MeshStandardMaterial({color:0x786b44,roughness:.85});
for(let i=0;i<173;i++){
  const x=-7+17*rng(),z=.92+4.6*rng(),h=.13+.75*rng()**2;
  const reed=new T.Mesh(reedBase,i%3?wisp1:wisp2);
  reed.position.set(x,floor(x,z)+h*.47,z);reed.scale.y=h;
  reed.rotation.z=.78*(rng()-.40);reed.rotation.x=.64*(rng()-.53);reed.castShadow=true;reed.receiveShadow=true;
  scene.add(reed);
}

const timeOrigin=FEATURE_ADULT_CLOSE_STALK.beats[0].from-1.45;
const toLocal=([x,z]:XZ):XZ=>[x-23,z+9.40];
const adult=makeDetailedHeron(scene,V(0,floor(0,0),0),1.72,.98,2);
adult.root.traverse(o=>{if(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial){o.castShadow=true;o.receiveShadow=true;}});
const stalk=createAdultStalk(adult,floor,{
  start:toLocal(FEATURE_ADULT_CLOSE_STALK.start),
  beats:FEATURE_ADULT_CLOSE_STALK.beats.map(b=>({...b,from:b.from-timeOrigin,to:b.to-timeOrigin,end:toLocal(b.end)}))
});
const dance=createAdultDance(adult,floor,{at:0,center:[1.47,-.056],heading:1.72,side:1});
const limits=[13.28,dance.endAt];
type Kind=0|1;
let mode:Kind=0,at=0,running=false,from=0,clock=0,frame=0;
const speed=()=>Number(rate.value);

try{
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.155;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.domElement.setAttribute('aria-label','夜鹭伏走与骤舞动作离线小样');
  screen.append(renderer.domElement);
  function fit(){
    const cap=new URLSearchParams(location.search).has('review')?800:2048;
    const px=Math.max(1,Math.floor(Math.min(screen.clientWidth*Math.min(2,devicePixelRatio),cap)/16));
    renderer.setSize(16*px,9*px,false);
  }
  function pose(t:number,kind:Kind,withBlur:boolean){
    if(kind===0)dance.hideBlur();
    const act=kind===0?stalk:dance,q=kind===0?stalk.apply(t):dance.apply(t,withBlur);
    const root=q.root,travel=kind===0?ease(t,.90,11.5):0;
    const x=kind===0?root.x+.91-.55*travel:3.54;
    const z=kind===0?root.z-3.93:-4.27;
    camera.position.set(x,kind===0?.92+.14*(1-travel):1.15,z);
    // Lock the A/B comparison camera, including during the hop.
    camera.lookAt(kind===0?root.x+.27:1.84,kind===0?.69:.91,kind===0?root.z:-.13);
    camera.updateMatrixWorld(true);wave(t);adult.root.updateMatrixWorld(true);
    return {q,act};
  }
  function draw(t:number){
    pose(t,mode,blur.checked);renderer.render(scene,camera);
    time.value=t.toFixed(2)+' / '+limits[mode].toFixed(2)+' 秒';
    scrub.value=String(t);
  }
  const request=()=>{if(!frame)frame=requestAnimationFrame(loop);};
  function updateButton(){
    play.textContent=running?'暂停':at>=limits[mode]?'重播':'播放';
    play.setAttribute('aria-pressed',String(running));
  }
  function loop(now:number){
    frame=0;
    if(running){
      at=clamp(from+(now-clock)*speed()/1000,0,limits[mode]);
      if(at>=limits[mode])running=false;else request();
    }
    draw(at);updateButton();
  }
  function select(kind:Kind){
    mode=kind;running=false;at=0;scrub.max=String(limits[mode]);
    blurLabel.hidden=kind===0;
    chooseStalk.setAttribute('aria-pressed',String(kind===0));
    chooseDance.setAttribute('aria-pressed',String(kind===1));caption.textContent=caps[mode];
    updateButton();draw(0);
  }
  let previousRate=1;
  rate.onchange=()=>{
    if(running){
      const now=performance.now();
      from=clamp(from+(now-clock)*previousRate/1000,0,limits[mode]);clock=now;
    }
    previousRate=speed();
  };
  play.onclick=()=>{
    if(running){running=false;updateButton();return;}
    if(at>=limits[mode])at=0;
    from=at;clock=performance.now();running=true;updateButton();request();
  };
  chooseStalk.onclick=()=>select(0);chooseDance.onclick=()=>select(1);
  scrub.oninput=()=>{running=false;at=Number(scrub.value);draw(at);updateButton();};
  blur.onchange=()=>{draw(at);};
  new ResizeObserver(()=>{fit();request();}).observe(screen);
  fit();select(0);

  // Headless test surface is deliberately separate from playback and the film.
  const probe=(kind:Kind,t:number,withBlur=false,drawFrame=false)=>{
    const {q,act}=pose(t,kind,withBlur);
    if(drawFrame)renderer.render(scene,camera);
    const lens=(p:T.Vector3)=>p.clone().project(camera).toArray();
    const landmarks=[adult.billWorld(),...act.feet.map(f=>f.getWorldPosition(V()))];
    const tips=adult.head.getObjectByName(CREST_GROUP)?.children??[];
    tips.forEach(plume=>{
      const mesh=plume as T.Mesh,vertices=mesh.geometry.getAttribute('position');
      landmarks.push(plume.localToWorld(V().fromBufferAttribute(vertices,vertices.count-1)));
    });
    return {root:q.root.toArray(),yaw:q.heading,pose:q.pose,feet:q.feet.map((f,i)=>{
      const actual=act.feet[i].getWorldPosition(V());
      return {position:actual.toArray(),target:f.point.toArray(),angle:f.yaw,planted:f.planted,
        error:actual.distanceTo(f.point),above:actual.y-floor(actual.x,actual.z)};
    }),image:landmarks.map(lens)};
  };
  Object.assign(window,{adultActionReview:{
    probe,limits,contacts:[stalk.contacts,dance.contacts],takeoff:dance.takeoff,
    frame:(kind:Kind,t:number,withBlur=false)=>{
      probe(kind,t,withBlur,true);return renderer.domElement.toDataURL('image/png');
    },
  }});
}catch(e){error.textContent=e instanceof Error?e.message:String(e);throw e;}
