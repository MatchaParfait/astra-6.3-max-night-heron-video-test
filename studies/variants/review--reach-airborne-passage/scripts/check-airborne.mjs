// Geometry-only test: use real meshes and bone weights, not a rectangular
// billboard. The canvas stand-in is for texture creation, not visual QA.
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const ctx=new Proxy({}, {get(_t,key){
 if(key==='getImageData'||key==='createImageData')return (...a)=>({data:new Uint8ClampedArray(a.at(-1)*a.at(-2)*4)});
 if(key==='createLinearGradient'||key==='createRadialGradient')return ()=>({addColorStop(){}});
 return ()=>{};
}});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const load=`export * as T from 'three'; export * from './src/reach/route'; export * from './src/reach/airborne-passage';`;
const {outputFiles:[out]}=await build({stdin:{contents:load,resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'esm'});
const {T,reachCameraAt,reachRecoil,createAirbornePassage,AIRBORNE_SHOT,AIRBORNE_EXPOSURE}=
 await import('data:text/javascript;base64,'+Buffer.from(out.contents).toString('base64'));
const scene=new T.Scene(),{root,pose}=createAirbornePassage(scene);
const camera=new T.PerspectiveCamera(39,16/9,.06,250),pt=new T.Vector3();
const [start,finish]=AIRBORNE_EXPOSURE;
assert.equal(scene.children.length,1);
assert.equal(root.visible,false);
function frame(t,enable=true,phase){
 const {eye,aim,fov}=reachCameraAt(t),recoil=reachRecoil(t);
 camera.position.set(...eye);camera.lookAt(...aim);camera.rotateX(recoil.pitch);camera.rotateZ(recoil.roll);
 camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
 pose(t,enable,phase);root.updateMatrixWorld(true);
}
function projected(t){
 frame(t);
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity,tip=-Infinity;
 root.traverseVisible(mesh=>{
  if(!mesh.isMesh)return;
  const n=mesh.geometry.attributes.position.count;
  for(let i=0;i<n;i++){
   mesh.getVertexPosition(i,pt).applyMatrix4(mesh.matrixWorld);
   if(mesh.isSkinnedMesh)tip=Math.max(tip,pt.y-root.position.y);
   pt.project(camera);
   left=Math.min(left,pt.x);right=Math.max(right,pt.x);
   top=Math.min(top,.5-.5*pt.y);bottom=Math.max(bottom,.5-.5*pt.y);
  }
 });
 return {left,right,top,bottom,tip,x:pt.copy(root.position).project(camera).x};
}
for(const t of [AIRBORNE_SHOT[0],start-.001,finish+.001,AIRBORNE_SHOT[1],0,281]){
 frame(t);assert(!root.visible);
}
const first=projected(start),last=projected(finish);
assert(first.right<-1.10 && last.left>1.10,'visibility cutoff in shot');
const mid=projected(70.46);
frame(70.46,false);assert(!root.visible);
frame(249);frame(34.3);frame(71.4);
assert.deepEqual(projected(70.46),mid,'non-repeatable reverse seek');
const normal=root.position.clone();
frame(70.46,true,1.11);assert.deepEqual(root.position.toArray(),normal.toArray());
let prev=-Infinity,visible=[],peaks=0,high=false;
for(let i=0;i<=Math.floor((finish-start)*60);i++){
 const t=start+i/60,r=projected(t);
 assert(r.x>prev,'direction reversal');prev=r.x;
 assert(r.top>.012&&r.bottom<.25,'sky margin violated');
 if(r.right>=-1 && r.left<=1){
  visible.push({t,...r});
  if(!high && r.tip>1.45){high=true;peaks++;}
  if(r.tip<.75)high=false;
 }
}
assert(visible.length>180 && visible.length<250,'crossing outside requested cadence');
assert(peaks>=11 && peaks<=14,'unexpected number of wing strokes');
console.log(JSON.stringify({
 startX:first.right,finishX:last.left,firstFrustum:visible[0].t,lastFrustum:visible.at(-1).t,
 frameCount60:visible.length,peakCount:peaks,topMargin:Math.min(...visible.map(r=>r.top)),
 bottom:Math.max(...visible.map(r=>r.bottom)),midFraction:(mid.right-mid.left)*.5,rewindExact:true
},null,2));
