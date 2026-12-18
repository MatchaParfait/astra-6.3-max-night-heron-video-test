import assert from 'node:assert/strict';import {buildSync} from 'esbuild';
// The textures are not rendered here. The shim enables geometric checks in Node.
const noop=()=>{},pixels=(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4).fill(128)});
globalThis.document={createElement(){
 const canvas={width:1,height:1};
 canvas.getContext=()=>new Proxy({canvas,
  createImageData:pixels,getImageData:(_x,_y,w,h)=>pixels(w,h),
  createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},
  {get:(o,k)=>o[k]??noop});
 return canvas;
}};
const text=buildSync({stdin:{contents:`export * as T from 'three'; export * from './src/reach/bridge-spark'; export * from './src/adult-feather-finish';export * from './src/reach/route';export * from './src/reach/terrain';export * from './src/reach/sequence-cast';`,resolveDir:process.cwd()},platform:'node',format:'cjs',write:false,bundle:true}).outputFiles[0].text;
let m={exports:{}}; Function('module','exports',text)(m,m.exports); const {T,frameReachCast,makeExpandedTerrain,reachCameraAt}=m.exports;
const scene=new T.Scene(), set=makeExpandedTerrain(scene,{detail:'art'});
const cast=frameReachCast(scene,set.groundY,set.footingY,true,m.exports.applyAdultFeatherFinish,{heart:true,hook:true,juvenile:true,shoal:true,waiting:true});

const spark=m.exports.makeBridgeSpark(cast),bird=cast.sites.find(b=>b.root.name.startsWith('4 ')),seen=new Map();
bird.root.traverse(m=>{if(m.isMesh)seen.set(m,m.material);});
cast.bridgeCue.droplets.forEach(m=>seen.set(m,m.material));
const select=[0,2,5];
assert(Math.abs(cast.physicalTime(127.64)-cast.physicalTime(124.96)-.67)<1.e-8);
for (const t of [124.56,124.7,124.795,124.91,125.30,126.65,126.88,127.22,127.5,128,127.22,126.88,124.795]){
 cast.pose(t);set.update(cast.physicalTime(t));scene.updateMatrixWorld(true);
 const p=cast.physicalTime(t);
 const alpha=cast.bridgeCue.droplets.map(d=>d.material.opacity);
 spark(p,true);
 assert.deepEqual(cast.bridgeCue.droplets.map(d=>d.material.opacity),alpha);
 const changes=Array.from(seen).filter(([m,orig])=>m.material!==orig);
 const detail=[];
 for(const [mesh] of changes){
  const i=cast.bridgeCue.droplets.indexOf(mesh);
  if(i>=0){
   const eye=new T.Vector3(...reachCameraAt(t).eye),d=mesh.position.clone().sub(eye),ray=new T.Raycaster(eye,d.clone().normalize(),.03,d.length()-.025);
   const blockers=ray.intersectObject(bird.root,true).filter(o=>{let h=o.object;while(h){if(!h.visible)return false;h=h.parent;}return true;});
   assert(select.includes(i)&&mesh.visible&&blockers.length===0);
   detail.push([i,blockers.length]);
  }else{
   assert(mesh.visible&&mesh.parent.parent.scale.x===-1);
   detail.push(['wing',mesh.visible,mesh.parent.parent.scale.x,mesh.geometry.attributes.position.count]);
  }
 }
 if(t===124.795)assert.equal(detail.length,3);
 if(t===126.88)assert.equal(detail.length,1);
 if([124.56,125.3,128].includes(t))assert(!detail.length);
 spark(p,false);
 assert.deepEqual(cast.bridgeCue.droplets.map(d=>d.material.opacity),alpha);
 if(Array.from(seen).some(([m,orig])=>m.material!==orig))throw new Error('A: material restoration failed');
 console.log(t,p.toFixed(4),JSON.stringify(detail));
}
