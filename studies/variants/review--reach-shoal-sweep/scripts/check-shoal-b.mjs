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
const src=`export * from './src/reach/route';export * from './src/reach/terrain-geo';
export * from './src/reach/sequence-cast';export * from './src/reach/shoal-b-sweep';`;
const bundle=await build({stdin:{contents:src,resolveDir:process.cwd(),loader:'ts'},
 write:false,bundle:true,format:'esm',platform:'node',minify:true});
const {landforms,survey,frameReachCast,reachCameraAt,reachRecoil,createBillSearch}=
 await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const scene=new T.Scene(),solids=landforms(scene,'art'),hit=survey(solids);
const footing=(x,z)=>hit(x,z).y,floor=(x,z)=>Math.max(0,footing(x,z));
const billSearch=createBillSearch();
const cast=frameReachCast(scene,floor,footing,true,undefined,
 {waiting:true,shoal:true,heart:true,hook:true,juvenile:true,billSearch});
const bird=cast.sites[4],feet=bird.head.parent.children.filter(b=>b.isGroup&&b.children.length===8&&b.children.every(p=>p.isMesh));
const fish=bird.head.children.find(g=>g.isGroup&&g.children.length===5);
const coat=bird.head.parent.getObjectByName('Continuous folded throat, crown, back & wedge');
assert.equal(feet.length,2);assert.ok(fish&&coat);
const v=(...p)=>new T.Vector3(...p),cam=new T.PerspectiveCamera(39,16/9,.06,250);
const ray=new T.Raycaster(v(),v(0,-1,0));
const bars=solids.filter(a=>a.name.includes('Isolated sand bar')||a.name.includes('Shallow bar'));
assert.equal(bars.length,2);
const bed=(p)=>{ray.ray.origin.set(p.x,3,p.z);return ray.intersectObjects(bars,false)[0]?.point.y??-Infinity;};
const copy=b=>b.matrixWorld.elements.slice();
function read(t,on){
 billSearch.enabled.value=on;cast.pose(t);cast.sites.forEach(b=>b.root.updateMatrixWorld(true));
 const c=reachCameraAt(t),motion=reachRecoil(t);
 cam.position.set(...c.eye);cam.lookAt(v(...c.aim));cam.rotateX(motion.pitch);cam.rotateZ(motion.roll);
 cam.fov=c.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();
 const tip=bird.billWorld(),state=cast.probe();
 const face=bird.head.getWorldPosition(v()),ndc=tip.clone().project(cam);
 const y=tip.y;
 return {t,c,feet:feet.map(copy),root:copy(bird.root),head:copy(bird.head),tip:tip.toArray(),height:face.y,
  others:cast.sites.slice(0,4).map(r=>[copy(r.root),copy(r.head)]),fish:fish.visible,
  y,probe:state,pixel:[1280*(1+ndc.x),720*(1-ndc.y)]};
}
function dist(a,b){return Math.hypot(...a.map((n,i)=>n-b[i]));}
let previous=null,first=null,maxFrame=0,minDepth=1,minClearance=1,minCoat=1,maxLipError=0,maxMuzzle=0;
const rows=[],frames=new Map();
for(let i=0;i<=600;i++){
 const t=(2808+i)/60;
 const a=read(t,false),r=read(t,true);
 first??=a.feet;
 assert.deepEqual(a.feet,first);assert.deepEqual(r.feet,first);
 assert.deepEqual(a.others,r.others);assert.deepEqual(a.c,r.c);
 assert.deepEqual(a.root,r.root);assert(!a.fish&&!r.fish);
 if(t<=52.05||t>=54.68)assert.deepEqual(a.head,r.head);
 if(t<=52.05||t>=55.05)assert.deepEqual(a,r);
 if(previous&&t>52.05&&t<54.68)maxFrame=Math.max(maxFrame,dist(r.tip,previous.tip));
 if(r.y<0){
  if(!previous||previous.y>=0)assert.equal(rows.length,0,'Do not repeat the entry');
  minDepth=Math.min(minDepth,r.y);
  minClearance=Math.min(minClearance,r.y-bed(v(...r.tip)));
  const pos=coat.geometry.getAttribute('position');
  for(let j=0;j<pos.count;j+=5)minCoat=Math.min(minCoat,v().fromBufferAttribute(pos,j).applyMatrix4(coat.matrixWorld).y);
  const [x,z,w]=r.probe.lip;
  if(r.y<-.01){
   assert.ok(w>0,'Missing lip: '+t);
   const q=v(x,0,z);
   maxMuzzle=Math.max(maxMuzzle,q.distanceTo(v(...r.tip)));
   const mark=new T.Line3(bird.head.localToWorld(v(0,-.08,.507)),v(...r.tip)).closestPointToPoint(q,true,v());
   maxLipError=Math.max(maxLipError,q.distanceTo(mark));
  }
  rows.push(r);
 }
 if(i%10===0)frames.set(t,r);
 previous=r;
}
assert.ok(rows.length>56&&rows.length<80);
assert.ok(minDepth<-.10&&minDepth>-.16&&minClearance>.022);
assert.ok(minCoat>.08);assert.ok(maxLipError<.018);
assert.ok(maxFrame<.07,'Tip speed too high');
for(const [t,r] of [...frames].reverse())assert.deepEqual(r,read(t,true));
const protectedTimes=[0,20.60,38.15,45.62,56.81,61,84.80,88.76,96.45,103.80,124.60,127.356,155.18,175.0,193.12,198.64,202.4,209.4,219.9,240.1,256.24,279.52,281];
for(const t of protectedTimes)assert.deepEqual(read(t,true),read(t,false));
const marks=[52.10,52.36,52.84,53.16,53.29,53.39,53.51,53.62,54.4].map(t=>read(t,true));
console.log(JSON.stringify({checks:601,reverse:frames.size,protected:protectedTimes.length,
 oldTip:read(52.1,false).y,submerged:[rows[0].t,rows.at(-1).t],duration:rows.length/60,minDepth,minClearance,minCoat,
 maxFrame,maxLipError,maxMuzzle,travel:dist(marks[1].tip,marks[2].tip),return:dist(marks[2].tip,marks[3].tip),
 sources:rows[0].probe.events,
 marks:marks.map(({t,y,pixel,probe})=>({t,y,pixel,drops:probe.droplets.length}))},null,2));
