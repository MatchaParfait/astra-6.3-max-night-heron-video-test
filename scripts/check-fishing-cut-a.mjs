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
function sample(t,mode=true){
 a.enabled=mode;
 const c=reachCameraAt(t),r=reachRecoil(t);
 cam.position.set(...c.eye);cam.lookAt(v(...c.aim));cam.rotateX(r.pitch);cam.rotateZ(r.roll);cam.fov=c.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();
 cast.pose(t);cast.sites.forEach(({root})=>root.updateMatrixWorld(true));
 fx.holder.updateMatrixWorld(true);
 const tip=bird.billWorld(),head=bird.head.getWorldPosition(v()),fish=fx.holder.position.clone(),held=fx.holder.visible;
 const ndc=q=>q.clone().project(cam);
 const nose=fx.holder.localToWorld(v(.202,-.009,0)),tail=fx.holder.localToWorld(v(-.159,.005,0));
 const jaw=fx.jawPoint(t),lower=fx.lower(t),width=(q,p)=>{const d=ndc(q).sub(ndc(p));return Math.hypot(d.x*384,d.y*216)};
 return {tip,head,fish,jaw,lower,held,nose,tail,noseLocal:bird.head.worldToLocal(nose.clone()),fLen:width(nose,tail),fishD:ndc(fish),ht:ndc(head),
   foot:matrices(feet),others:matrices(cast.sites.slice(0,4).map(s=>s.head)),root:matrices([bird.root]),projection:matrices([cam]),drop:fx.drops.map(x=>x.visible?x.position.toArray():null)};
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
const result={clearance,frames:0,lockedPairs:0,entry:fx.entry,exit:fx.exit,atBite:fx.bite.toArray(),trace:[],freeRings:[],maxNDC:-1,minTip:1,maxStep:0,maxJawError:0,minFishPixels:Infinity};
for(const d of fx.impacts){
 const y=d.p.y+d.v.y*d.life-.5*20.5*d.life*d.life;
 assert.ok(Math.abs(y)<1e-6&&d.life>0);
 result.freeRings.push(d.at+d.life);
}
assert.equal(feet.length,2);
assert.ok(Math.abs(fx.entry-52.1)<1/60);
assert.ok(fx.exit>52.21&&fx.exit<52.4);
assert.ok(fx.bite.y<-.03);
let last,feetLock;
for(let i=0;i<=600;i++){
 const t=(2808+i)/60;
 const base=sample(t,false),q=sample(t,true);
 if(t>49&&t<52.7)checkBed(t);
 feetLock??=q.foot;
 assert.deepEqual(q.foot,feetLock);
 for(const name of ['foot','others','root','projection'])assert.deepEqual(q[name],base[name],name+' at '+t);
 if(t<=49||t>=55){
  assert.deepEqual(q.head,base.head);assert.deepEqual(q.tip,base.tip);assert.equal(q.held,false);
  assert.ok(q.drop.every(d=>!d));result.lockedPairs++;
 }
 if(t>=52.21&&t<=53.82){
  assert.ok(q.held);
  result.maxJawError=Math.max(result.maxJawError,q.fish.distanceTo(q.jaw));
 }
 if(t>52.45&&t<53.44)result.minFishPixels=Math.min(result.minFishPixels,q.fLen);
 if(t>=51.7&&t<54.8){
  const pos=coat.geometry.attributes.position;
  let top=q.tip.clone().project(cam).y;
  for(let k=0;k<pos.count;k+=3)top=Math.max(top,v().fromBufferAttribute(pos,k).applyMatrix4(coat.matrixWorld).project(cam).y);
  result.maxNDC=Math.max(result.maxNDC,top);result.minTip=Math.min(result.minTip,q.lower.y);
  if(i%6===0)result.trace.push([t,q.tip.y,q.lower.y,q.fish.y,q.fLen,top,q.noseLocal.x,q.noseLocal.y,q.noseLocal.z].map(n=>+n.toFixed(4)));
 }
 if(last)result.maxStep=Math.max(result.maxStep,q.tip.distanceTo(last.tip));
 last=q;result.frames++;
}
for(const t of [46.8,49.1,50,51.5,52.12,52.205,52.21,52.28,52.49,52.79,53.27,53.7,54.12,54.5,56.8]){
 const one=sample(t);sample(56.8);sample(46.8,false);const two=sample(t);
 if(!one.held){for(const x of [one,two])for(const k of ['fish','nose','tail','fishD','noseLocal','fLen'])delete x[k];}
 assert.deepEqual(one,two,'reverse seek at '+t);
}
for(let i=0;i<75;i++){
 const t=52+i/180;sample(t);checkBed(t);
}
console.log(JSON.stringify(result));
for(const [name] of probes)assert.ok(clearance[name]?.gap>.01,name+' clears submerged bar');
assert.ok(result.maxJawError<1e-7);
assert.ok(result.maxStep<.083);
assert.ok(result.minFishPixels>38);
assert.ok(result.maxNDC<.99);
