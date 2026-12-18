// CPU-only: confirm the selected shot really has an unobstructed off-screen
// sun. Re-run on changes to terrain, camera or key; this is NOT a real-time
// dynamic occlusion pass and is deliberately not used on other shots.
import {buildSync} from 'esbuild';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const box={exports:{}},require=createRequire(import.meta.url);
const {outputFiles:[b]}=buildSync({stdin:{contents:`
 export {makeExpandedTerrain,REACH_SUN} from './src/reach/terrain';
 export {reachCameraAt,reachRecoil,REACH_RUNTIME,RIVER_KEY} from './src/reach/route';
 export {sunCue} from './src/reach/solar-veil';
 export * as T from 'three';`,resolveDir:process.cwd()},bundle:true,write:false,format:'cjs',platform:'node',external:['three']});
Function('module','exports','require',b.text)(box,box.exports,require);
const {T,makeExpandedTerrain,reachCameraAt,reachRecoil,REACH_RUNTIME,RIVER_KEY,REACH_SUN,sunCue}=box.exports;
assert.deepEqual(RIVER_KEY,REACH_SUN);
const camera=new T.PerspectiveCamera(39,16/9,.06,250);
let min=Infinity,peak=0,nearest,brightest,count=0;
for(let i=0;i<=REACH_RUNTIME*60;i++){
 const t=i/60,c=reachCameraAt(t),r=reachRecoil(t);
 camera.position.set(...c.eye);camera.lookAt(new T.Vector3(...c.aim));
 camera.rotateX(r.pitch);camera.rotateZ(r.roll);
 camera.fov=c.fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
 const q=sunCue(camera,t);
 if(q.gap<min){min=q.gap;nearest={t,...q};}
 if(q.gain>peak){peak=q.gain;brightest={t,...q};}
 if(q.gain>0){count++;assert(t>258.24&&t<261.10);}
}
assert(min>.15&&min<.18&&peak>.94);
console.log({nearest,brightest,count});
const scene=new T.Scene(),set=makeExpandedTerrain(scene,{detail:'art'});
scene.updateMatrixWorld(true);
const sun=new T.Vector3(...RIVER_KEY).normalize(),up=new T.Vector3(0,1,0);
const side=new T.Vector3().crossVectors(up,sun).normalize();
const lift=new T.Vector3().crossVectors(sun,side).normalize();
const ray=new T.Raycaster(new T.Vector3(),sun.clone(),.03,240);
let shots=0;
for(let k=0;k<=12;k++){
 const t=258.27+2.7*k/12;
 ray.ray.origin.fromArray(reachCameraAt(t).eye);
 for(const [x,y] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){
  ray.ray.direction.copy(sun).addScaledVector(side,.0155*x).addScaledVector(lift,.0155*y).normalize();
  const hit=ray.intersectObject(set.group,true)[0];
  assert(!hit,'Solar disc obscured at '+t+' by '+hit?.object.name);
  shots++;
 }
}
console.log(shots+' clear lines through static set geometry (central ray and four solar limb samples).');
