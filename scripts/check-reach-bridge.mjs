import {build} from 'esbuild';
import assert from 'node:assert/strict';
import * as T from 'three';

// This test uses scene meshes, not a WebGL substitute finish. Legacy procedural
// textures need a paint context during import; their pixels never enter rays.
const noop=()=>{},pixels=(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4).fill(128)});
globalThis.document={createElement(){
 const canvas={width:1,height:1};
 canvas.getContext=()=>new Proxy({canvas,
  createImageData:pixels,getImageData:(_x,_y,w,h)=>pixels(w,h),
  createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},
  {get:(o,k)=>o[k]??noop});
 return canvas;
}};
const src=`export * from './src/reach/route';export * from './src/reach/terrain';export * from './src/reach/sequence-cast';`;
const bundle=await build({stdin:{contents:src,resolveDir:process.cwd(),loader:'ts'},
 write:false,bundle:true,format:'esm',platform:'node',minify:true});
const core=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const scene=new T.Scene(),stage=core.makeExpandedTerrain(scene,{detail:'art'});
const cast=core.frameReachCast(scene,stage.groundY,stage.footingY,true);
const b=cast.sites.find(x=>x.root.name.startsWith('4 '));
const vec=a=>a.toArray().map(x=>+x.toFixed(4));
const hits=[],tested={rays:0,frames:0};
for(let t=124.58;t<=128.5;t+=1/48){
 cast.pose(t);scene.updateMatrixWorld(true);
 const head=b.head.getWorldPosition(new T.Vector3()),tip=b.billWorld();
 const nodes=b.head.parent.children;
 const feet=nodes.flatMap((o,i)=>o.isGroup&&o.children.length===8&&Math.abs(o.scale.x)===1&&
  o.children.every(c=>c.isMesh)&&nodes.slice(i-3,i).length===3&&nodes.slice(i-3,i).every(c=>c.isMesh)
  ?[o.getWorldPosition(new T.Vector3())]:[]);
 assert.equal(feet.length,2);
 const p=core.reachCameraAt(t),eye=new T.Vector3(...p.eye);
 const checks=[head,...[.25,.44,.56,.68,.8,.9,1].map(w=>head.clone().lerp(tip,w)),...feet];
 const cam=new T.PerspectiveCamera(p.fov,16/9);
 cam.position.copy(eye);cam.lookAt(new T.Vector3(...p.aim));cam.updateMatrixWorld(true);
 for(const [id,point] of checks.entries()){
  const d=point.clone().sub(eye),hit=new T.Raycaster(eye,d.clone().normalize(),.025,d.length()-.025)
   .intersectObject(stage.bridge,false)[0];
  const ndc=point.clone().project(cam);tested.rays++;
  if(hit||Math.abs(ndc.x)>.97||Math.abs(ndc.y)>.97) hits.push({t:+t.toFixed(4),id,hit:hit?vec(hit.point):null,ndc:vec(ndc)});
 }
 tested.frames++;
}
const reedRays=[];
const reedTerrain=stage.group.children.filter(o=>o===stage.bridge||o.name.includes('rushes'));
for(const t of [124.40,124.58,124.6,124.62,124.68,124.77,124.88,125.07,125.23,125.55]){
 cast.pose(t);stage.update(cast.physicalTime(t));scene.updateMatrixWorld(true);
 const p=core.reachCameraAt(t),eye=new T.Vector3(...p.eye);
 const tip=cast.bridgeCue.cap.getWorldPosition(new T.Vector3()),d=tip.clone().sub(eye);
 const ray=new T.Raycaster(eye,d.clone().normalize(),.025,d.length()-.025);
 const hit=ray.intersectObjects([...reedTerrain,cast.bridgeCue.timber],false)[0];
 const cam=new T.PerspectiveCamera(p.fov,16/9);
 cam.position.copy(eye);cam.lookAt(new T.Vector3(...p.aim));cam.updateMatrixWorld(true);
 const ndc=tip.clone().project(cam);
 reedRays.push({t,ndc:vec(ndc),clear:!hit&&Math.abs(ndc.x)<.92&&Math.abs(ndc.y)<.9,what:hit?.object.name??null});
}
const p=cast.physicalTime;
assert.equal(p(124.6),124.6);
assert.ok(Math.abs((p(127.64)-p(124.96))-.67)<1e-10);
assert.ok(Math.abs((p(129)-p(128.20))-.80)<1e-10);
console.log(JSON.stringify({...tested,failed:hits.length,examples:hits.slice(0,12),quarterSpeedElapsed:p(127.64)-p(124.96),waterWindPhaseLag:129-p(129),reedRays}));
assert.equal(hits.length,0,'4 bill/foot points intersect the bridge or leave the frame; inspect actual feathers separately');

assert.ok(reedRays.every(v=>v.clear),'The cause of the startle must be visible, not just the bill and feet');
