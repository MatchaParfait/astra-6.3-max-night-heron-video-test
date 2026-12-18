import type {HeronLook} from './heron-look';
import {mantle} from './mantle';
import {features} from './features';
import {feet} from './feet';
import * as T from 'three';
import {plumage} from './plumage';
import {clamp,type Pose} from './pose';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const ell=new T.SphereGeometry(1,24,16);
const low=new T.SphereGeometry(1,12,8);
const mat=(color:number,roughness=.83)=>new T.MeshStandardMaterial({color,roughness});
const pale=mat(0xddddd1), throat=mat(0xd5d7c8), crown=mat(0x273443);
const black=mat(0x0b1117,.25);
// Subtle matte microfiber detail, procedurally authored; no image assets.
function fiber(){
 const c=document.createElement('canvas');c.width=128;c.height=128;
 const x=c.getContext('2d')!,img=x.createImageData(c.width,c.height);
 for(let y=0;y<128;y++)for(let u=0;u<128;u++){
  const i=(y*128+u)*4,v=128+19*Math.sin(u*1.83+Math.sin(y*.17)*.72)+13*Math.sin(u*.49+y*.29)+8*Math.cos(y*2.30+u*3.65);
  img.data[i]=img.data[i+1]=img.data[i+2]=v;img.data[i+3]=255;
 }
 x.putImageData(img,0,0);const tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(3,3);tex.anisotropy=2;return tex;
}
const textile=fiber();
const fishMat=new T.MeshStandardMaterial({color:0x9cbdb8,metalness:.48,roughness:.3,emissive:0x284945,emissiveIntensity:.25});
function mesh(parent:T.Object3D,geo:T.BufferGeometry,m:T.Material,x:number,y:number,z:number,sx:number,sy:number,sz:number){
 const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);parent.add(o);return o;
}
function contact(parent:T.Object3D){
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false, uniforms:{opacity:{value:.42}},
 vertexShader:'varying vec2 p; void main(){p=uv*2.0-1.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
 fragmentShader:'uniform float opacity;varying vec2 p; void main(){gl_FragColor=vec4(.015,.028,.032,opacity*pow(max(0.0,1.0-dot(p,p)),2.0));}'});
 const o=new T.Mesh(new T.PlaneGeometry(1.55,1.12),m);o.rotation.x=-Math.PI/2;o.position.y=.012;parent.add(o);return m;
}
export function makeHeron(scene:T.Scene,anchor:T.Vector3,heading:number,size=1,id=0,look?:HeronLook,sculptedFeathers=false){
 const root=new T.Group();root.position.copy(anchor);root.rotation.y=heading;root.scale.setScalar(size);scene.add(root);
 const shadow=contact(root);
 const grounded=new T.Group();root.add(grounded);
 const posture=new T.Group();grounded.add(posture);
 const top=new T.Group();posture.add(top);
 const head=new T.Group();head.rotation.order='YXZ';grounded.add(head);
 const adultDetail=sculptedFeathers&&!look;
 const coat=mantle(grounded,head,textile,look?.coat,adultDetail);
 const foldWings=plumage(top,head,id,textile,look,adultDetail);
 const face=features(head,id,look,adultDetail);
 const placeFeet=feet(grounded,look,adultDetail);
 const fish=new T.Group();fish.position.set(.03,-.097,.550);fish.rotation.z=.43;head.add(fish);
 mesh(fish,ell,fishMat,.08,-.035,0,.158,.050,.038);
 mesh(fish,low,pale,.082,-.055,0,.116,.021,.028);
 const tailGeo=new T.BufferGeometry();tailGeo.setAttribute('position',new T.Float32BufferAttribute([-.035,0,0,-.135,.071,0,-.114,0,0,-.135,-.058,0],3));tailGeo.setIndex([0,1,2,0,2,3]);tailGeo.computeVertexNormals();
 const fmat=fishMat.clone();fmat.side=T.DoubleSide;mesh(fish,tailGeo,fmat,0,-.035,0,1,1,1);
 mesh(fish,low,black,.199,-.030,.022,.012,.012,.009);mesh(fish,low,black,.199,-.030,-.022,.012,.012,.009);
 return {root,anchor,head,billWorld:()=>head.localToWorld(V(0,-.149,.706)),pose:(p:Pose,t:number)=>{
  const n=clamp(p.neck??.03),pitch=p.pitch??0,yaw=p.yaw??0,tilt=p.tilt??0,h=p.hop??0,puff=p.puff??0,bodyY=p.body??0;
  const travel=p.travel??0;
  root.position.copy(anchor).add(V(Math.sin(heading)*travel,0,Math.cos(heading)*travel));
  shadow.uniforms.opacity.value=.48-h*.63;
  grounded.position.y=h;

  // Perched posture: tilt the trunk and folded wings together about the chest.
  // The head keeps its own horizon; neither feet nor beak turn with the trunk.
  const up=clamp(p.upright??0);
  const turn=.752*up,sy=1-.19*up,sz=1-.14*up;
  posture.rotation.x=-turn;
  posture.scale.set(1,sy,sz);
  posture.position.set(0,.8+.36*up-.8*sy*Math.cos(turn),.012*up+.8*sy*Math.sin(turn));
  let originalTorso:T.Matrix4|undefined;
  if(p.thoraxTip||p.thoraxCarry){
   if(p.gazeFollowsThorax){
    posture.updateMatrix();
    originalTorso=posture.matrix.clone();
   }
   const tip=p.thoraxTip??0;
   // Rotate the feathered torso around the hip axis. The nape inherits
   // this transform at its shoulder end but the skull still holds gaze.
   const pivot=V(0,.527+.233*up+bodyY,.076-.14*up);
   posture.position.sub(pivot).applyAxisAngle(V(1,0,0),tip).add(pivot);
   posture.position.y+=p.thoraxDrop??0;
   posture.position.z+=p.thoraxCarry??0;
   posture.rotation.x+=tip;
  }
  posture.updateMatrix();
  const stretch=n*.96;
  top.scale.set(1+puff*.35-.074*stretch,1-.037*stretch-.16*puff,1+.086*stretch+puff*.22);
  top.position.y=bodyY+.786*(1-top.scale.y);
  head.position.set(Math.sin(yaw)*(.15+.42*n),1.146+bodyY+.413*n-pitch*(.13+1.09*n),.537+.796*n);
  head.position.y+=.451*up+(p.headLift??0);head.position.z-=.361*up;
  if(p.headSway)head.position.x+=p.headSway;
  if(p.headReach)head.position.z+=p.headReach;
  head.rotation.set(pitch-.097*up,yaw,tilt);
  if(originalTorso){
   // The low-frequency joint turn applies to skin and cranial pose as
   // one rigid coordinate change, around the same point as the shoulder.
   // The independent step-frequency gaze correction is already in head.
   const carry=posture.matrix.clone().multiply(originalTorso.clone().invert());
   coat(n,stretch,puff,bodyY,up,originalTorso,p.gular,0,carry);
   head.position.applyMatrix4(carry);
   head.quaternion.premultiply(new T.Quaternion().setFromRotationMatrix(carry)).normalize();
  }else coat(n,stretch,puff,bodyY,up,posture.matrix,p.gular,p.thoraxTip);
  foldWings(p.wings??0,pitch-.097*up,n,up);
  face(clamp(p.gape??0),clamp(p.blink??0),clamp(p.pupil??0,-1,1));
  placeFeet(p.step,bodyY,up);
  fish.visible=(p.fish??0)>.05;fish.rotation.x=Math.sin(t*8.7+id)*.19; fish.rotation.z=.19+.15*Math.sin(t*4.6);
 }};
}

// Opt in from the next approved composition. Older preview entry points
// and the young factory still select their earlier look without side effects.
export function makeDetailedHeron(scene:T.Scene,anchor:T.Vector3,heading:number,size=1,id=0){
 return makeHeron(scene,anchor,heading,size,id,undefined,true);
}
