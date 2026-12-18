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
const src=`export * from './src/reach/route';export * from './src/reach/terrain';export * from './src/reach/sequence-cast';
export * from './src/reach/shoal-accent';export * from './src/reach/swimmer';export * from './src/reach/swim-wake';
export * from './src/feature/crown-breeze';`;
const bundle=await build({stdin:{contents:src,resolveDir:process.cwd(),loader:'ts'},
 write:false,bundle:true,format:'esm',platform:'node',minify:true});
const {makeExpandedTerrain,makeSwimWake,frameReachCast,createReachSwimmer,
 reachCameraAt,reachRecoil,createCrownBreeze,feelForWater}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const scene=new T.Scene(),wake=makeSwimWake(),stage=makeExpandedTerrain(scene,{detail:'art',disturbance:wake.effect});
let enabled=false;
const cast=frameReachCast(scene,stage.groundY,stage.footingY,true);
cast.timing.shoal=(t,p,target)=>enabled?feelForWater(t,p,target):p;
const swimmer=createReachSwimmer(scene,wake);
const breeze=createCrownBreeze(cast.sites);
const v=(...xyz)=>new T.Vector3(...xyz),cam=new T.PerspectiveCamera(39,16/9,.06,250);
const sites=[...cast.sites,swimmer.bird];
const refs=sites.map(rig=>{
 const ground=rig.head.parent;
 const foot=ground.children.filter(o=>o.isGroup&&o.children.length===8&&o.children.every(x=>x.isMesh));
 assert.equal(foot.length,2,'Track the rendered feet, not the 8-child head');
 const fish=rig.head.children.find(n=>n.isGroup&&n.children.length===5);
 const parts=[];
 rig.root.traverse(o=>{
   if(o.isMesh&&o.geometry){
     const {position}=o.geometry.attributes;
     // Sparse vertex sample, enough to check corrected envelope and wing
     // morph influencers and whether unrelated actor geometry has moved.
     const ids=[0,.04,.115,.31,.477,.599,.748,.91,1].map(f=>Math.floor(f*(position.count-1)));
     parts.push({o,ids});
   }
 });
 const coat=ground.getObjectByName('Continuous folded throat, crown, back & wedge');
 const wing=ground.children[0].children[0].children.map(o=>o.children[0]);
 return {rig,foot,fish,parts,coat,wing};
});
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const copy=x=>[...x.matrixWorld.elements];
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function read(t,b){
 enabled=b;
 const c=reachCameraAt(t),recoil=reachRecoil(t);
 cam.position.set(...c.eye);cam.lookAt(v(...c.aim));cam.rotateX(recoil.pitch);cam.rotateZ(recoil.roll);
 cam.fov=c.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();
 breeze.restore();cast.pose(t);
 const clock=cast.physicalTime(t);breeze.apply(clock,1);
 // Never include the swimmer off-camera during the dense waiting windows.
 if(t>=85.6&&t<=94)swimmer.apply(clock,true);
 else swimmer.bird.root.visible=false;
 const data=refs.map(({rig,foot,fish,parts,coat,wing})=>{
   if(!rig.root.visible)return null;
   rig.root.updateMatrixWorld(true);
   const bill=rig.billWorld(),head=rig.head.getWorldPosition(v()),tip=bill.clone().project(cam);
   const body=[30,53,66,72].map(k=>v().fromBufferAttribute(coat.geometry.attributes.position,k*89).applyMatrix4(coat.matrixWorld).toArray());
   const w=wing.map(w=>v(-.12,-.047,-.71).applyMatrix4(w.matrixWorld).project(cam).toArray());
   return {root:copy(rig.root),feet:foot.map(copy),head:head.toArray(),rotation:copy(rig.head),
     bill:bill.toArray(),fish:fish?.visible?copy(fish):null,body,w,tip:tip.toArray(),
     surface:parts.map(({o,ids})=>{
       const pos=o.geometry.attributes.position;
       return [o.visible,copy(o),o.morphTargetInfluences?.slice(),
               ids.flatMap(j=>[pos.getX(j),pos.getY(j),pos.getZ(j)])];
     })};
 });
 return {clock,camera:copy(cam),contact:cast.contact.toArray(),data};
}
const trace={dip:{},verified:0,protected:0,settle:{},fish:{}};
let feet;
const A=[],B=[];
for(let i=0;i<=456;i++){
 const t=(2901+i)/60; // 48.35 .. 55.95, inclusive
 const a=read(t,false),b=read(t,true),x=a.data[4],y=b.data[4];
 assert.deepEqual(a.contact,b.contact);
 assert.deepEqual(a.camera,b.camera);
 assert.equal(a.clock,b.clock);
 assert.ok(eq(a.data.slice(0,4),b.data.slice(0,4)));
 assert.deepEqual(x.root,y.root);
 if(!feet)feet=x.feet;
 assert.deepEqual(feet,y.feet);assert.deepEqual(x.feet,y.feet);
 if(t<=49.08||t>=53.02||(t>=52.1&&t<=52.18)){
   assert.ok(eq(x,y),'contact or shoulder mismatch at '+t);
 }
 assert.ok(y.bill[1]>=a.contact[1]-1e-7,'submergence at '+t);
 for(const [bird,rows] of [[x,A],[y,B]]){
  const prev=rows.at(-1);
  rows.push({t,bill:bird.bill,y:bird.bill[1],head:bird.head,
   speed:prev?dist(bird.bill,prev.bill)*60:0,v:prev?(prev.bill[1]-bird.bill[1])*60:0});
 }
 trace.verified++;
}
for(const [letter,rows] of [['A',A],['B',B]]){
 const strike=rows.filter(x=>x.t<=52.10&&x.t>=49.08),top=strike.reduce((a,b)=>a.v>b.v?a:b);
 const restore=rows.filter(x=>x.t>52.18&&x.t<=53.02).reduce((a,b)=>a.v<b.v?a:b);
 const at=t=>rows[Math.round((t-48.35)*60)],travel=at(49.1).y-at(52.10).y;
 const last=(at(51.75).y-at(52.10).y)/travel;
 trace.dip[letter]={verticalPeakDown:top.v,downAt:top.t,verticalPeakUp:restore.v,upAt:restore.t,last35Hundredths:last,
  height51_75:at(51.75).y,contact:at(52.10).bill,maxFrameSpeed:Math.max(...rows.map(x=>x.speed))/60};
}
assert.ok(trace.dip.B.last35Hundredths>.4&&trace.dip.B.last35Hundredths<.8);
assert.ok(trace.dip.B.maxFrameSpeed<.08);
for(const t of [45.62,46.3,55.96,84.8,88.76,96.45,124.60,126.04,127.91,128.18,128.74,129.10,131.49,153.45,159.21,161.34,163.76,165.25,168.18,169.63,170.97,171.61,173.05,184.18,193.12,209.4,256.24,274.3]){
 const a=read(t,false),b=read(t,true);
 assert.ok(eq(a,b),'protected frame different at '+t);
 trace.protected++;
 if(t>=124.6&&t<140)trace.settle[t]={head:a.data[2].head,bill:a.data[2].bill};
 if(t>=155&&t<175)trace.fish[t]={root:a.data[3].root.slice(12,15),feet:a.data[3].feet.map(m=>m.slice(12,15)),bill:a.data[3].bill};
}
console.log(JSON.stringify(trace));
