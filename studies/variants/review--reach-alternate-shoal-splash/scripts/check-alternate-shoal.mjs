/** Geometry checks: actual scene, camera, foot solver, fish and authored splash. */
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import * as T from 'three';
const noop=()=>{},pixels=(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4).fill(128)});
globalThis.document={createElement(){
 const canvas={width:1,height:1};
 canvas.getContext=()=>new Proxy({canvas,createImageData:pixels,getImageData:(_x,_y,w,h)=>pixels(w,h),
  createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop});
 return canvas;
}};
const contents=`export * from './src/reach/alternate-shoal-camera';export * from './src/reach/alternate-shoal-water';
export * from './src/reach/terrain-geo';export * from './src/reach/sequence-cast';export * from './src/reach/shoal-catch-a';`;
const code=(await build({stdin:{contents,resolveDir:process.cwd(),loader:'ts'},write:false,bundle:true,minify:true,format:'esm'})).outputFiles[0].contents;
const m=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),length=m.altLength(true);
const cam=new T.PerspectiveCamera(39,16/9,.06,250),world=new T.Scene();
const geo=new T.Group(),solids=m.landforms(geo,'art'),base=m.survey(solids);
const floor=(x,z)=>base(x,z).y,ground=(x,z)=>Math.max(0,floor(x,z));
const a=m.makeShoalCatch('a3');a.mouthSafe=true;
const cast=m.frameReachCast(world,ground,floor,true,undefined,{waiting:true,shoal:true,hook:true,heart:true,juvenile:true,catchA:a});
const bird=cast.sites.at(-1),fry=cast.fry,fish=fry.holder;
const fx=m.makeAlternateSplash(world,fry),reg={duration:length,frames:0,geometry:0,
 minSpeed:Infinity,maxSpeed:0,minClear:Infinity,maxTurn:0,maxDolly:0,
 minFishWidth:Infinity,maxFishWidth:0,peakWater:0,shared:0,maxReturnPitchDown:0,minReturnAim:Infinity,marks:[]};
const q=(p)=>p.toArray().map(a=>+a.toFixed(5));
const points=o=>{
 o.updateMatrixWorld(true);
 const r=[];
 o.traverse(n=>{
  if(!n.isMesh||!n.visible)return;
  const p=n.geometry.getAttribute('position');
  for(let i=0;i<p.count;i+=3)r.push(v().fromBufferAttribute(p,i).applyMatrix4(n.matrixWorld));
 });
 return r;
};
const times=Array.from({length:Math.floor(90*length)+1},(_,i)=>i/90).concat(length);
let before, recent, raised=-Infinity;
for(const s of times){
 const t=m.altSource(s,true),c=m.alternateShoalCamera(s,true,fry.impact);
 const p=v(...c.eye),aim=v(...c.aim);
 assert.ok(Math.abs(m.altScreen(t,true)-s)<1e-8);
 if(s===0||s===length)assert.deepEqual(c,m.alternateShoalCamera(m.altScreen(t,false),false,fry.impact));
 cam.position.copy(p);cam.lookAt(aim);cam.rotateX(c.recoil.pitch);cam.rotateZ(c.recoil.roll);
 cam.fov=c.fov;cam.near=c.near;cam.updateProjectionMatrix();cam.updateMatrixWorld();
 let clearance=p.y-ground(p.x,p.z);
 for(const x of [-1,1])for(const y of [-1,1]){
  const n=v(x,y,-1).unproject(cam);clearance=Math.min(clearance,n.y-ground(n.x,n.z));
 }
 assert.ok(clearance>.09,'View plane clips water or bank at '+t);
 reg.minClear=Math.min(reg.minClear,clearance);
 if(before){
  const dt=s-before.s,rate=(t-before.t)/dt;
  assert.ok(rate>.24499&&rate<1.000001,'Nonmonotone/reverse clock '+s);
  reg.minSpeed=Math.min(reg.minSpeed,rate);reg.maxSpeed=Math.max(reg.maxSpeed,rate);
  reg.maxTurn=Math.max(reg.maxTurn,cam.quaternion.angleTo(before.rot)*180/Math.PI/dt);
  reg.maxDolly=Math.max(reg.maxDolly,cam.position.distanceTo(before.p)/dt);
 }
 if(t>=52.67){
  const look=aim.clone().sub(p);
  const pitch=Math.atan2(look.y,Math.hypot(look.x,look.z))*180/Math.PI;
  raised=Math.max(raised,pitch);
  reg.maxReturnPitchDown=Math.max(reg.maxReturnPitchDown,raised-pitch);
  reg.minReturnAim=Math.min(reg.minReturnAim,aim.y);
 }
 if(t>=51.92&&t<=54.42){
  cast.pose(t);
  const water=fx.apply(t,true);
  const f=fish.position.clone().project(cam),surface=fry.impact.clone().project(cam);
  const e=bird.head.children[3].getWorldPosition(v()).project(cam);
  const head=bird.head.getWorldPosition(v()).project(cam);
  assert.ok(Math.abs(e.x)<.96&&Math.abs(e.y)<.95,'Eye lost at '+t);
  if(t>=52.08&&t<=52.42)assert.ok(Math.abs(surface.x)<.93&&Math.abs(surface.y)<.94,'Origin clipped at '+t);
  if(t>=52.355&&t<54.26&&fish.visible){
   const all=points(fish).map(x=>x.project(cam));
   const box=new T.Box2().setFromPoints(all.map(x=>new T.Vector2(x.x,x.y)));
   const width=.5*(box.max.x-box.min.x);
   if(t<53.27){
    reg.minFishWidth=Math.min(reg.minFishWidth,width);reg.maxFishWidth=Math.max(reg.maxFishWidth,width);
   }
   assert.ok(Math.max(Math.abs(f.x),Math.abs(f.y))<.89,'Handoff fish clipped at '+t);
  }
  if(fish.visible&&fish.position.y>.045&&water.particles>0&&Math.abs(f.x)<.77&&Math.abs(f.y)<.83&&Math.abs(e.x)<.86&&Math.abs(e.y)<.90&&Math.abs(surface.y)<.96){
    reg.shared++;
  }
  reg.peakWater=Math.max(reg.peakWater,water.particles);
  if(!recent||t-recent>=.044){
   reg.marks.push({s:+s.toFixed(4),t:+t.toFixed(4),eye:q(e),head:q(head),fish:q(f),surface:q(surface),water});
   recent=t;
  }
  reg.geometry++;
 }
 reg.frames++;before={s,t,rot:cam.quaternion.clone(),p:p.clone()};
}
assert.ok(reg.shared>25,'No sustained shared fish, eye and water in frame');
assert.ok(reg.maxReturnPitchDown<2.8&&reg.minReturnAim>.78,'Return dipped to the water after passing subject');
console.log(JSON.stringify(reg,null,2));
