/** Numerics use the full model, surveyed stance, original camera and
 * foot solver. No screenshots or performance measurement here. */
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import * as T from 'three';

// The procedural textures initialize even though this is geometry-only.
const noop=()=>{},pixels=(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4).fill(128)});
globalThis.document={createElement(){
 const canvas={width:1,height:1};
 canvas.getContext=()=>new Proxy({canvas,
  createImageData:pixels,getImageData:(_x,_y,w,h)=>pixels(w,h),
  createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},
  {get:(o,k)=>o[k]??noop});
 return canvas;

}};
const contents=`export * from './src/reach/route';export * from './src/reach/shoal-camera';
export * from './src/reach/terrain-geo'; export * from './src/reach/terrain-plants';
export * from './src/reach/sequence-cast';export * from './src/reach/shoal-catch-a';`;
const code=(await build({stdin:{contents,resolveDir:process.cwd(),loader:'ts'},write:false,bundle:true,minify:true,format:'esm'})).outputFiles[0].contents;
const m=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const {SHOAL_WINDOW,SHOAL_CUES,SHOAL_SLOW,shoalSourceAt,shoalScreenAt,shoalCameraAt,landforms,survey,plantReach,makeShoalCatch,frameReachCast}=m;
const [from,to]=SHOAL_WINDOW,rad=180/Math.PI;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),cam=new T.PerspectiveCamera(39,16/9,.06,250);
const group=new T.Group(),solids=landforms(group,'art'),bar=survey(solids);
const floor=(x,z)=>bar(x,z).y,ground=(x,z)=>Math.max(0,floor(x,z));
const flora=plantReach(group,ground,'art');
group.updateMatrixWorld(true);
const local=group.children.filter(o=>o.isMesh).filter(o=>{
 o.geometry.computeBoundingBox();
 const b=o.geometry.boundingBox;
 return b.min.x<-17&&b.max.x>-25&&b.min.z<20&&b.max.z>14;
});
const a=makeShoalCatch();a.trial='a3';
const useSafe=process.env.SHOAL_CAMERA_SAFE==='1';if(useSafe){assert.ok('mouthSafe'in a);a.mouthSafe=true;}
const cast=frameReachCast(new T.Scene(),ground,floor,true,undefined,{waiting:true,shoal:true,hook:true,heart:true,juvenile:true,catchA:a});
const bird=cast.sites.at(-1),fish=cast.fry.holder;
const feet=bird.head.parent.children.filter(x=>x.isGroup&&x.children.length===8&&x.children.every(z=>z.isMesh));
const coat=bird.head.parent.getObjectByName('Continuous folded throat, crown, back & wedge');
const ray=new T.Raycaster(),near=cam.near;
function orient(t,re){
 const c=shoalCameraAt(t,re);
 cam.position.set(...c.eye);cam.lookAt(v(...c.aim));cam.rotateX(c.recoil.pitch);cam.rotateZ(c.recoil.roll);
 cam.fov=c.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();
 return c;
}
function offset(t){
 const a=shoalSourceAt(t+.001,true),b=shoalSourceAt(t-.001,true);
 return (a-b)*500;
}
const info={frames:0,nearWater:10,nearGround:10,maxV:0,maxTurn:0,maxLean:0,minTimeRate:1,maxTimeRate:1,frame:[]};
let prev;
for(let i=0;i<=600;i++){
 const t=from+i/60,c0=orient(t,true),p=cam.position.clone(),q=cam.quaternion.clone(),s=offset(t);
 info.minTimeRate=Math.min(info.minTimeRate,s);info.maxTimeRate=Math.max(info.maxTimeRate,s);
 info.nearWater=Math.min(info.nearWater,p.y);info.nearGround=Math.min(info.nearGround,p.y-ground(p.x,p.z));
 if(prev){
  info.maxV=Math.max(info.maxV,p.distanceTo(prev.p)*60);
  info.maxTurn=Math.max(info.maxTurn,q.angleTo(prev.q)*60*rad);
 }
 info.maxLean=Math.max(info.maxLean,Math.abs(v(0,0,-1).applyQuaternion(q).y));
 assert.ok(Math.abs(shoalScreenAt(c0.source,true)-t)<1e-7);
 prev={p,q};info.frames++;
}
assert.ok(info.nearWater>.52&&info.nearGround>.5&&info.maxV<2 && info.maxTurn<26 && info.maxLean<.4);
assert.ok(info.minTimeRate>=.33999&&info.maxTimeRate<1.3);
assert.deepEqual(shoalCameraAt(from,true),shoalCameraAt(from,false));
assert.deepEqual(shoalCameraAt(to,true),shoalCameraAt(to,false));
const round=d=>Math.round(d*10000)/10000;
const coords=v=>[v.x,v.y].map(round);
function blocked(p,avoid=.038){
 const dir=p.clone().sub(cam.position),d=dir.length();
 ray.set(cam.position,dir.normalize());ray.near=near;ray.far=d-avoid;
 return ray.intersectObjects(local,false)[0]?.object.name??false;
}
for(const t of [46.8,48.7,50.8,51.89,52.100955529,52.21,52.292772656,52.355,52.43,52.55,52.79,53.10,53.37,53.55,53.63,53.72,53.9,54.083,54.148,54.228,54.38,54.6,55.33,56.8]){
 const f=(re)=>{
  const screen=shoalScreenAt(t,re),c=orient(screen,re);
  cast.pose(c.source);bird.root.updateMatrixWorld(true);fish.updateMatrixWorld(true);flora.update(c.source);
  const head=bird.head.getWorldPosition(v()),tip=bird.billWorld(),fp=feet.map(f=>f.getWorldPosition(v()));
  const jaw=cast.fry.jawPoint(t),mid=fish.position.clone();
  const ndc=p=>p.clone().project(cam);
  const nose=fish.localToWorld(v(.2,-.01,0)),tail=fish.localToWorld(v(-.16,.005,0));
  const delta=ndc(nose).sub(ndc(tail));
  const pos=coat.geometry.attributes.position;
  const bounds=new T.Box2();
  for(let i=0;i<pos.count;i+=8){
   const q=ndc(v().fromBufferAttribute(pos,i).applyMatrix4(coat.matrixWorld));bounds.expandByPoint(new T.Vector2(q.x,q.y));
  }
  const attach=[head,jaw,...fp];
  const visible=attach.map(p=>p.y>0?blocked(p):false);
  const fishSee=fish.visible&&t>=52.355?blocked(t<54.083?mid:tail):null;
  return {screen:round(screen),head:coords(ndc(head)),tip:coords(ndc(tip)),feet:fp.map(x=>coords(ndc(x))),gaze:coords(ndc(jaw)),
   fishLength:fish.visible&&t>=52.355?round(Math.hypot(1280*delta.x,720*delta.y)):null,bounds:[bounds.min.toArray().map(round),bounds.max.toArray().map(round)],blocks:[...visible,fishSee]};
 };
 const A=f(false),B=f(true);
 for(const q of [B.head,B.tip,...B.feet])assert.ok(Math.abs(q[0])<.88&&Math.abs(q[1])<.90,'Cut a subject at '+t);
 assert.ok(!B.blocks.some(Boolean),'Sightline obscured at '+t+': '+B.blocks);
 info.frame.push({source:t,A,B});
}
console.log(JSON.stringify(info,null,2));
