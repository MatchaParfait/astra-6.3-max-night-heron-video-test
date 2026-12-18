/** Geometry verification for the explicit water → spray → eye axis. */
import assert from 'node:assert/strict';
import * as T from 'three';
import {build} from 'esbuild';
const noop=()=>{},pixel=(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4).fill(128)});
globalThis.document={createElement(){
 const canvas={width:1,height:1};
 canvas.getContext=()=>new Proxy({canvas,
  createImageData:pixel,getImageData:(_x,_y,w,h)=>pixel(w,h),
  createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},
 {get:(o,k)=>o[k]??noop});
 return canvas;
}};
const source=`export * from './src/reach/route';
export * from './src/reach/shoal-macro-camera';
export * from './src/reach/shoal-catch-a';
export * from './src/reach/sequence-cast';
export * from './src/reach/terrain-geo';
export * from './src/reach/shoal-field-camera';
export * from './src/reach/shoal-splash-cluster';`;
const code=(await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'ts'},write:false,bundle:true,minify:true,format:'esm'})).outputFiles[0].contents;
const m=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const {makeShoalCatch,frameReachCast,survey,landforms,makeSplashCluster,fieldSource,fieldScreen,fieldCamera,FIELD_DURATION,FIELD_MATCH}=m;
const scene=new T.Scene(),stage=new T.Group(),grass=landforms(stage,'art'),surface=survey(grass);
const floor=(x,z)=>surface(x,z).y,ground=(x,z)=>Math.max(0,floor(x,z));
const action=makeShoalCatch('a3');action.mouthSafe=true;
const cast=frameReachCast(scene,ground,floor,true,undefined,{waiting:true,shoal:true,hook:true,heart:true,juvenile:true,catchA:action});
const fry=cast.fry,bird=cast.sites.at(-1),splash=makeSplashCluster(fry);
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),cam=new T.PerspectiveCamera(45,16/9,.06,250),x=T.MathUtils.radToDeg;
const vec=p=>p.toArray().map(k=>+k.toFixed(6));
const mark={water:fry.lift,eye:V(),head:V(),fish:fry.holder.position,fishVisible:true};
const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const inside=p=>Math.max(Math.abs(p.x),Math.abs(p.y))<1&&Math.abs(p.z)<=1;
const result={n:0,duration:FIELD_DURATION,slow:[99,0],minWater:Infinity,minToDrop:Infinity,countSpray:0,countFish:[1,0],peakDropHeight:0,zCross:[null,null],maxViewStep:0,minPitch:1,initialView:null,drift:0,matchingEye:null,projection:[],warnings:[]};
const samples=new Set([0,FIELD_DURATION,FIELD_MATCH-.00001,FIELD_MATCH,...Array.from({length:Math.ceil(FIELD_DURATION*120)},(_,i)=>i/120)]);
const reviews=[5.20,5.55,5.87,6.06,6.32,6.59,6.88,7.14,7.40,7.68,8.15,9.37,10.62,10.71];
reviews.forEach(s=>samples.add(s));
let prev;
for(const s of [...samples].sort((a,b)=>a-b)){
 const t=fieldSource(s);assert.ok(Math.abs(fieldScreen(t)-s)<1e-8);
 if(prev){
  const rate=(t-prev.t)/(s-prev.s);
  if(s-prev.s>1e-6){
   result.slow[0]=Math.min(result.slow[0],rate);result.slow[1]=Math.max(result.slow[1],rate);
   assert.ok(rate>=.075999&&rate<=1.00001);
  }
 }
 if((s>0&&s<5.2)||(s>FIELD_MATCH+.120&&s!==FIELD_DURATION)){prev={s,t};continue;}
 cast.pose(t);scene.updateMatrixWorld(true);
 bird.head.getWorldPosition(mark.head);bird.head.children[3].getWorldPosition(mark.eye);
 mark.fishVisible=fry.holder.visible;
 const a=fieldCamera(s,mark);
 cam.position.set(...a.eye);cam.lookAt(V(...a.aim));cam.rotateX(a.recoil.pitch);cam.rotateZ(a.recoil.roll);
 cam.fov=a.fov;cam.near=a.near;cam.updateProjectionMatrix();cam.updateMatrixWorld();
 const eye=mark.eye.clone().project(cam),realLook=V(...a.aim).sub(cam.position);
 const pitch=Math.atan2(realLook.y,Math.hypot(realLook.x,realLook.z));
 const localHead=mark.head.clone().sub(cam.position);
 if(s>=5.65&&s<FIELD_MATCH){
  result.initialView??=a.viewAz;
  result.drift=Math.max(result.drift,Math.abs(angle(result.initialView,a.viewAz)));
  if(prev?.az!=null)result.maxViewStep=Math.max(result.maxViewStep,Math.abs(angle(prev.az,a.viewAz))/(s-prev.s));
  if(s<=8.55){result.minPitch=Math.min(result.minPitch,pitch);assert.ok(pitch>-.001,'Turned down toward water at '+s);}
  assert.ok(localHead.dot(realLook)>0,'Looked away at '+s);
 }
 const clearance=p=>p.y-ground(p.x,p.z);
 let h=clearance(cam.position);
 for(const u of [-1,1])for(const v of [-1,1])h=Math.min(h,clearance(V(u,v,-1).unproject(cam)));
 result.minWater=Math.min(h,result.minWater);assert.ok(h>0,'Camera intersects terrain/water at '+s);
 const points=splash.audit(t),j=points.filter(d=>inside(V(...d.point).project(cam)));
 const diam=j.reduce((max,d)=>{
  const p=V(...d.point),z=-p.clone().applyMatrix4(cam.matrixWorldInverse).z;
  return Math.max(max,d.radius/(Math.max(.00001,z-d.radius)*Math.tan(T.MathUtils.degToRad(cam.fov)/2)));
 },0);
 result.countSpray=Math.max(result.countSpray,j.length);
 result.peakDropHeight=Math.max(result.peakDropHeight,diam);
 for(const d of points){
  const margin=cam.position.distanceTo(V(...d.point))-1.32*d.radius;
  result.minToDrop=Math.min(result.minToDrop,margin);
  if(s>5.45&&s<7.7&&margin<=0)result.warnings.push({s,margin,m:'ray centre inside a drop'});
 }
 if(s>=6.27&&s<=7.15&&points.length){
   const n=realLook.clone().normalize();
   const depths=points.map(d=>V(...d.point).sub(cam.position).dot(n));
   const first=Math.min(...depths),last=Math.max(...depths);
   if(first<-.012&&last>.12){
     result.zCross[0]??=s;
     result.zCross[1]=s;
   }
 }
 const hits=j.map(d=>-V(...d.point).applyMatrix4(cam.matrixWorldInverse).z);
 const depths=hits.length?[Math.min(...hits),Math.max(...hits)]:null;
 const total=(box)=>[box.min.x,box.max.x,box.min.y,box.max.y].map(v=>+v.toFixed(4));
 const b=new T.Box3();let n=0,visible=0;
 if(fry.holder.visible)fry.holder.traverse(o=>{
  if(!o.isMesh)return;
  const a=o.geometry.getAttribute('position');
  for(let k=0;k<a.count;k++){
   const w=V().fromBufferAttribute(a,k).applyMatrix4(o.matrixWorld);
   if(w.y<0)continue;
   const p=w.project(cam);n++;
   if(inside(p)){b.expandByPoint(p);visible++;}
  }
 });
 if(s>=6.22&&s<=7.40&&n>0){
  result.countFish[0]=Math.min(result.countFish[0],visible/n);
  result.countFish[1]=Math.max(result.countFish[1],visible/n);
 }
 if(s===FIELD_MATCH-.00001)result.matchingEye=[vec(eye)];
 if(s===FIELD_MATCH)result.matchingEye.push(vec(eye));
 if(reviews.includes(s))result.projection.push({
  s,t:+t.toFixed(5),az:+x(a.viewAz).toFixed(2),pitch:+x(pitch).toFixed(2),
  pos:vec(cam.position.clone().sub(fry.lift)),m:vec(eye),brush:j.length,h:diam,focus:a.focus,
  d:depths,fish:n?[visible/n,total(b)]:null,
 });
 prev={s,t,az:a.viewAz};result.n++;
}
assert.ok(result.drift<.176);
assert.ok(result.maxViewStep<.72);
assert.ok(result.minToDrop>0);
assert.ok(result.peakDropHeight<.30);
assert.ok(result.zCross[0]!==null&&result.zCross[1]-result.zCross[0]>.26);
assert.ok(result.countFish[0]>.55);
assert.ok(result.countSpray>=10);
assert.ok(Math.hypot(result.matchingEye[0][0]-result.matchingEye[1][0],result.matchingEye[0][1]-result.matchingEye[1][1])<.001);
console.log(JSON.stringify(result,null,2));
