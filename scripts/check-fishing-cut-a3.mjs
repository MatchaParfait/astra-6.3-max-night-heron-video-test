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
const src=`export * from './src/reach/route';export * from './src/reach/terrain-geo';export * from './src/reach/sequence-cast';
export * from './src/reach/shoal-catch-a';export * from './src/young-heron';export * from './src/loft';`;
const bundle=await build({stdin:{contents:src,resolveDir:process.cwd(),loader:'ts'},
 write:false,bundle:true,format:'esm',platform:'node',minify:true});
const mod=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

const {makeShoalCatch,frameReachCast,reachCameraAt,reachRecoil,landforms,survey}=mod;
const scene=new T.Scene(),solids=landforms(new T.Group(),'art'),bar=survey(solids);
const ground=(x,z)=>Math.max(0,bar(x,z).y),floor=(x,z)=>bar(x,z).y;
const a=makeShoalCatch(), cast=frameReachCast(scene,ground,floor,true,undefined,{waiting:true,shoal:true,hook:true,heart:true,juvenile:true,catchA:a});
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),bird=cast.sites.at(-1), fx=cast.fry,cam=new T.PerspectiveCamera(39,16/9,.06,250);
const feet=bird.head.parent.children.filter(x=>x.isGroup&&x.children.length===8&&x.children.every(z=>z.isMesh));
const matrices=ls=>ls.map(o=>Array.from(o.matrixWorld.elements));
function sample(t,mode='a3'){
 a.enabled=mode!=='point';a.trial=mode==='a3'?'a3':'a2';
 const c=reachCameraAt(t),r=reachRecoil(t);
 cam.position.set(...c.eye);cam.lookAt(v(...c.aim));cam.rotateX(r.pitch);cam.rotateZ(r.roll);cam.fov=c.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();
 cast.pose(t);cast.sites.forEach(({root})=>root.updateMatrixWorld(true));
 fx.holder.updateMatrixWorld(true);
 const tip=bird.billWorld(),head=bird.head.getWorldPosition(v()),fish=fx.holder.position.clone(),held=fx.holder.visible;
 const ndc=q=>q.clone().project(cam);
 const nose=fx.holder.localToWorld(v(.202,-.009,0)),tail=fx.holder.localToWorld(v(-.159,.005,0));
 const jaw=fx.jawPoint(t),lower=fx.lower(t),width=(q,p)=>{const d=ndc(q).sub(ndc(p));return Math.hypot(d.x*384,d.y*216)};
 return {tip,head,fish,jaw,lower,held,nose,tail,noseLocal:bird.head.worldToLocal(nose.clone()),fLen:width(nose,tail),fishD:ndc(fish),ht:ndc(head),
   scale:fx.holder.scale.toArray(),foot:matrices(feet),others:matrices(cast.sites.slice(0,4).map(s=>s.head)),root:matrices([bird.root]),projection:matrices([cam]),drop:fx.drops.map(x=>x.visible?x.position.toArray():null)};
}

// Survey() intentionally clips to the dry landing shelf. Use the original
// underwater triangles as well, not the shortcut chart, for this lunge.
function riverbed(solids) {
 const cells=new Map(),key=(x,z)=>x+8192*z;
 const bars=solids.filter(a=>a.name.includes('Isolated sand bar')||a.name.includes('Shallow bar'));
 assert.equal(bars.length,2);
 for(const m of bars) {
  const pos=m.geometry.attributes.position,ix=m.geometry.index;
  const at=(i)=>v().fromBufferAttribute(pos,ix?ix.getX(i):i).applyMatrix4(m.matrixWorld);
  for(let k=0;k<(ix?.count??pos.count);k+=3){
   const a=at(k),b=at(k+1),c=at(k+2);
   const u=b.clone().sub(a),w=c.clone().sub(a),det=u.x*w.z-u.z*w.x;
   if(Math.abs(det)<1e-12)continue;
   const tri={a,u,w,inv:1/det};
   for(let x=Math.floor(Math.min(a.x,b.x,c.x)*20);x<=Math.floor(Math.max(a.x,b.x,c.x)*20);x++)
    for(let z=Math.floor(Math.min(a.z,b.z,c.z)*20);z<=Math.floor(Math.max(a.z,b.z,c.z)*20);z++){
     const keyAt=key(x,z),ls=cells.get(keyAt)??[];ls.push(tri);cells.set(keyAt,ls);
    }
  }
 }
 return (p)=>{
  let y=-Infinity;
  for(const {a,u,w,inv} of cells.get(key(Math.floor(p.x*20),Math.floor(p.z*20)))??[]){
   const dx=p.x-a.x,dz=p.z-a.z,s=(dx*w.z-dz*w.x)*inv,t=(u.x*dz-u.z*dx)*inv;
   if(s>=-1e-7&&t>=-1e-7&&s+t<=1+1e-7)y=Math.max(y,a.y+s*u.y+t*w.y);
  }
  return y;
 }
}
const bed=riverbed(solids);
const probes=[['upper',bird.head.children[0]],['lower',bird.head.children[1].children[0]],
  ...fx.holder.children[0].children.map((m,i)=>['fish'+i,m])];
const clearance={};
function checkBed(t) {
 const p=v();
 for(const [name,m] of probes) {
  const pos=m.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
   p.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld);
   if(p.y>.10)continue;
   const depth=bed(p),gap=p.y-depth;
   if(Number.isFinite(gap)&&(!clearance[name]||gap<clearance[name].gap))clearance[name]={t,gap,depth};
  }
 }
}
const coat=bird.head.parent.getObjectByName('Continuous folded throat, crown, back & wedge');

const near=(mesh,fish)=>{
 const cell=.025,bins=new Map(),p=v();
 const key=(x,y,z)=>x+' '+y+' '+z;
 const j=mesh.geometry.attributes.position;
 for(let i=0;i<j.count;i++){
  p.fromBufferAttribute(j,i).applyMatrix4(mesh.matrixWorld);
  const at=key(Math.floor(p.x/cell),Math.floor(p.y/cell),Math.floor(p.z/cell));
  const ls=bins.get(at)??[];ls.push(p.clone());bins.set(at,ls);
 }
 let gap=.064;
 const q=fish.geometry.attributes.position;
 for(let i=0;i<q.count;i++){
  p.fromBufferAttribute(q,i).applyMatrix4(fish.matrixWorld);
  const x=Math.floor(p.x/cell),y=Math.floor(p.y/cell),z=Math.floor(p.z/cell);
  for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++)for(let dz=-2;dz<=2;dz++){
   for(const a of bins.get(key(x+dx,y+dy,z+dz))??[]){
    const d=a.distanceTo(p);if(d<gap)gap=d;
   }
  }
 }
 return gap;
}

const result={clearance,entry:fx.entry,exit:fx.exit,bite:fx.bite.toArray(),frames:0,
 sameHeadBeforeAndAfter:0,maxNDC:-Infinity,maxGripError:0,maxJawShellGap:0,minFishPixels:Infinity,
 minA2Pixels:Infinity,maxFishWorldStep:0,maxFaceWorldStep:0,maxNoseSlide:0,finalTailZ:-1,trace:[],ownedOutside:[],dry:0};
const scale=.935;
function inHead(){
 const inv=bird.head.matrixWorld.clone().invert(),p=v(),bounds=new T.Box3();
 for(const [,m] of probes.slice(2)){
  const points=m.geometry.attributes.position,mat=inv.clone().multiply(m.matrixWorld);
  for(let i=0;i<points.count;i++)bounds.expandByPoint(p.fromBufferAttribute(points,i).applyMatrix4(mat));
 }
 return bounds;
}
function auditMeshes(t){
 const p=coat.geometry.attributes.position;
 let top=-Infinity;
 for(let i=0;i<p.count;i+=3)top=Math.max(top,v().fromBufferAttribute(p,i).applyMatrix4(coat.matrixWorld).project(cam).y);
 result.maxNDC=Math.max(result.maxNDC,top);
}
function snap(t){
 const q=sample(t);
 const bb=q.held?inHead():null;
 const fr=(ls)=>ls.map(d=>+d.toFixed(4));
 const horn=bird.head.children[1].rotation.x;
 return {t,fishVisible:q.held,box:bb?[fr(bb.min.toArray()),fr(bb.max.toArray())]:null,
  facing:fr(bird.head.rotation.toArray().slice(0,3)),biteY:+q.jaw.y.toFixed(4),
  lowerY:+q.lower.y.toFixed(4),gape:+(horn/.38).toFixed(4),q,tailLocalZ:bird.head.worldToLocal(q.tail.clone()).z}
}
let last,lastLocalNose;
assert.equal(feet.length,2);
assert.ok(Math.abs(fx.entry-52.1)<1/60);
assert.ok(fx.exit>52.21&&fx.exit<52.4);
for(let i=0;i<=600;i++){
 const t=(2808+i)/60;
 const a2=sample(t,'a2'),q=sample(t,'a3');
 for(const name of ['foot','others','root','projection','drop'])assert.deepEqual(q[name],a2[name],name+' at '+t);
 if(t>=51.7&&t<54.85)auditMeshes(t);
 if(t<53.36||t>=55) {
  assert.deepEqual(q.head,a2.head);assert.deepEqual(q.tip,a2.tip);result.sameHeadBeforeAndAfter++;
 }
 if(t<=49||t>=55){
  assert.ok(!q.held&&!a2.held);
  result.ownedOutside.push(t);
 }
 if(t>=52.21&&t<=53.514){
  assert.ok(q.held);
  result.maxGripError=Math.max(result.maxGripError,q.fish.distanceTo(q.jaw));
  assert.deepEqual(q.scale,[scale*1.14,scale*1.1,scale*1.1]);
 }
 if(t>52.45&&t<53.44){result.minFishPixels=Math.min(result.minFishPixels,q.fLen);result.minA2Pixels=Math.min(result.minA2Pixels,a2.fLen);}
 if(t>52.30&&t<54.34&&last?.held){
  result.maxFishWorldStep=Math.max(result.maxFishWorldStep,last.fish.distanceTo(q.fish));
  result.maxFaceWorldStep=Math.max(result.maxFaceWorldStep,last.tip.distanceTo(q.tip));
 }
 if(q.held&&t>52.52){
  // Once held, the furthest geometry is not below the water again.
  for(const p of [q.nose,q.tail])assert.ok(p.y>0);
  result.dry++;
 }
 last=q;result.frames++;
}
for(let i=0;i<=112;i++){
 const t=49+i/30;sample(t);checkBed(t);
}
for(let i=0;i<84;i++){
 const t=51.98+i/180;sample(t);checkBed(t);
}
for(let i=0;i<=60;i++){
 const t=53.65+i/85;
 const q=sample(t),bb=inHead(),localNose=bird.head.worldToLocal(q.nose.clone());
 if(t>=53.91&&t<=54.34&&lastLocalNose)result.maxNoseSlide=Math.max(result.maxNoseSlide,localNose.z-lastLocalNose);
 lastLocalNose=localNose.z;
 if(t>54.33&&t<54.348)result.finalTailZ=Math.max(result.finalTailZ,bb.max.z);
}
for(const t of [49.94,52.1,52.21,52.31,52.79,53.46,53.60,53.71,53.84,53.95,54.035,54.10,54.17,54.22,54.28,54.34,54.42,54.58,54.70]){
 const {q,...r}=snap(t);result.trace.push(r);
 const initial=sample(t,'a3');sample(55.28,'a2');sample(49.94,'point');const backward=sample(t,'a3');
 if(!initial.held){for(const z of [initial,backward])for(const k of ['fish','nose','tail','fishD','noseLocal','fLen'])delete z[k];}
 assert.deepEqual(initial,backward,'reverse seek at '+t);
}
result.outsideFilmPart=result.ownedOutside.length;delete result.ownedOutside;
// While easing the fish to head-first there is still at least one jaw
// at the shell. These sampled vertex distances upper-bound mesh separation.
for(let i=0;i<=52;i++){
 sample(53.35+i/85);
 result.maxJawShellGap=Math.max(result.maxJawShellGap,
   Math.min(near(probes[0][1],probes[2][1]),near(probes[1][1],probes[2][1])));
}
assert.ok(result.maxJawShellGap<.005,'one jaw stays within the fish shell during the grip transfer');
console.log(JSON.stringify(result));
assert.ok(result.maxGripError<1e-7);
assert.ok(result.maxFishWorldStep<.12);
assert.ok(result.maxFaceWorldStep<.083);
assert.ok(result.maxNDC<.99);
assert.ok(result.minFishPixels/result.minA2Pixels>1.09);
assert.ok(result.maxNoseSlide<.0001,'fish moves inward, never back out on the finish');
assert.ok(result.finalTailZ<.07,'released behind the mandible hinge, not in front of the bill');
assert.ok(result.finalTailZ>-.3,'samples really got the last visible fish');
for(const [name] of probes)assert.ok(clearance[name]?.gap>.01,name+' clears submerged bar');
