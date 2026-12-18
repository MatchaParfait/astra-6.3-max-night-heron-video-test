// Numeric 60 Hz audit, separate from browser playback and actual GPU throughput.
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const test=`import * as T from 'three';
import assert from 'node:assert/strict';
import {shelduckPose,shelduckWake,AMBIENT,PLATE} from './src/reach/shelduck-swim';
import {reachCameraAt} from './src/reach/route';
import {bankAt} from './src/reach/terrain-geo';

const camera=new T.PerspectiveCamera(39,16/9,.06,250),wake=shelduckWake();
const frames=Math.round((AMBIENT[1]-AMBIENT[0])*60);
const result={minBank:Infinity,first:Infinity,last:0,pulses:0,clipFrames:0,
  minSpeed:Infinity,maxSpeed:0,maxHeave:0,maxRoll:0,rewind:0};
let prev;
function state(p){
  wake.apply(p);
  return JSON.stringify([p,...Object.values(wake.effect.uniforms).map(u=>u.value)]);
}
const order=[];
for(let i=0;i<=frames;i++){
  const t=AMBIENT[0]+i/60,p=shelduckPose(t),c=reachCameraAt(t);
  camera.position.set(...c.eye);
  camera.lookAt(new T.Vector3(...c.aim));camera.fov=c.fov;
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  const project=(a,b=0)=>{
    const l=1/Math.hypot(1,p.slope);
    return new T.Vector3(p.x+l*(a-b*p.slope),0,p.z+l*(a*p.slope+b)).project(camera);
  };
  const bill=project(1.233),tail=project(-1.225);
  if(i===0||i===frames){
    assert(Math.max(bill.x,tail.x,project(-3.18,1.4).x,project(-3.18,-1.4).x)<-1);
  }
  if(tail.x>=-1&&bill.x<1){
    result.first=Math.min(result.first,t);result.last=Math.max(result.last,t);
  }
  result.minBank=Math.min(result.minBank,p.z-bankAt(false,p.x),bankAt(true,p.x)-p.z);
  assert([p.x,p.z,p.heave,p.roll,p.nod,p.bob].every(Number.isFinite));
  if(prev)assert(p.x>prev.x);
  if(t>=PLATE[0]&&t<=PLATE[1]){
    const speed=Math.hypot(p.x-prev.x,p.z-prev.z)*60;
    result.clipFrames++;
    result.minSpeed=Math.min(result.minSpeed,speed);result.maxSpeed=Math.max(result.maxSpeed,speed);
    result.maxHeave=Math.max(result.maxHeave,Math.abs(p.heave));
    result.maxRoll=Math.max(result.maxRoll,Math.abs(p.roll));
  }
  order.push(state(p));prev=p;
  const hits=wake.effect.uniforms.sdPulse.value.filter(x=>x.w>0).length;
  result.pulses=Math.max(result.pulses,hits);
}
for(let i=frames;i>=0;i--){
  assert.equal(state(shelduckPose(AMBIENT[0]+i/60)),order[i]);result.rewind++;
}
assert(result.minBank>6&&result.pulses<=4&&result.clipFrames===421);
assert(result.minSpeed>.1&&result.maxSpeed<1.2&&result.maxHeave<.017&&result.maxRoll<.024);
assert(result.first<195&&result.last>200&&result.last<202);
console.log(result);`;
const {outputFiles:[script]}=await build({stdin:{contents:test,resolveDir:process.cwd(),loader:'ts'},
  bundle:true,minify:true,platform:'node',packages:'external',format:'cjs',write:false});
new Function('require',script.text)(createRequire(import.meta.url));
