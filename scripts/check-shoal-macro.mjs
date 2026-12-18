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
const contents=`export * from './src/reach/route';export * from './src/reach/shoal-macro-camera';export * from './src/reach/shoal-macro-drop';
export * from './src/reach/terrain-geo'; export * from './src/reach/terrain-plants';
export * from './src/reach/sequence-cast';export * from './src/reach/shoal-catch-a';`;
const code=(await build({stdin:{contents,resolveDir:process.cwd(),loader:'ts'},write:false,bundle:true,minify:true,format:'esm'})).outputFiles[0].contents;
const m=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const {landforms,survey,plantReach,makeShoalCatch,frameReachCast}=m;
const [from,to]=[0,m.length(true)],rad=180/Math.PI;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),cam=new T.PerspectiveCamera(39,16/9,.06,250);
const group=new T.Group(),solids=landforms(group,'art'),bar=survey(solids);
const floor=(x,z)=>bar(x,z).y,ground=(x,z)=>Math.max(0,floor(x,z));
const flora=plantReach(group,ground,'art');
group.updateMatrixWorld(true);
const local=group.children.filter(o=>o.isMesh).filter(o=>{
 o.geometry.computeBoundingBox();
 const b=o.geometry.boundingBox;
 return b.min.x<-17&&b.max.x>-25&&b.min.z<20&&b.max.z>14;
});
const a=makeShoalCatch();a.trial='a3';
a.mouthSafe=true;
const cast=frameReachCast(new T.Scene(),ground,floor,true,undefined,{waiting:true,shoal:true,hook:true,heart:true,juvenile:true,catchA:a});
const bird=cast.sites.at(-1),fish=cast.fry.holder;
const lens=m.makeMacroDrop(cast.fry),ray=new T.Raycaster();
let prev;
const record={duration:to,frames:0,minSpeed:1,maxSpeed:0,minClearance:100,
              peakTurn:[0,0],peakStep:[0,0],arc:0,minHeight:1,maxHeight:0,samples:[]};
const hz=60,ndc=p=>p.clone().project(cam),vec=p=>p.toArray().map(x=>Math.round(x*1e5)/1e5);
const times=Array.from({length:Math.floor(hz*to)+1},(_,i)=>i/hz);times.push(to);
for(const s of times){
 const t=m.macroSource(s,true);
 assert.ok(Math.abs(m.macroScreen(t,true)-s)<1e-8);
 if(prev){
  const rate=(t-prev.t)/(s-prev.s);
  record.minSpeed=Math.min(rate,record.minSpeed);record.maxSpeed=Math.max(rate,record.maxSpeed);
  assert.ok(rate>.034999&&rate<=1.000001);
 }
 if(s>=5.26&&s<=10.55){cast.pose(t);bird.root.updateMatrixWorld(true);fish.updateMatrixWorld(true);}
 const bead=lens.sample(t),head=bird.head.getWorldPosition(v());
 const c=m.macroCamera(s,true,bead,{center:fish.position,head,shown:fish.visible});
 if(s===0||s===to){
   const A=m.macroCamera(s===0?0:m.length(false),false,bead,{center:fish.position,head,shown:fish.visible});
   assert.deepEqual(A,c);
 }
 cam.position.set(...c.eye);cam.lookAt(v(...c.aim));cam.rotateX(c.recoil.pitch);cam.rotateZ(c.recoil.roll);
 cam.fov=c.fov;cam.near=c.near;cam.updateProjectionMatrix();cam.updateMatrixWorld();
 const p=cam.position,q=cam.quaternion;
 if(prev){
   const turn=prev.q.angleTo(q)*rad/(s-prev.s),step=p.distanceTo(prev.p)/(s-prev.s);
   if(turn>record.peakTurn[0])record.peakTurn=[turn,s];
   if(step>record.peakStep[0])record.peakStep=[step,s];
   if(s>6.1&&s<=7.05)record.arc+=turn*(s-prev.s);
 }
 let clearance=p.y-ground(p.x,p.z);
 for(const x of [-1,1])for(const y of [-1,1]){
   const corner=v(x,y,-1).unproject(cam);
   clearance=Math.min(clearance,corner.y-ground(corner.x,corner.z));
 }
 record.minClearance=Math.min(record.minClearance,clearance);
 assert.ok(clearance>0,'Surface collision at '+s);
 const onAxis=ndc(bead.center),fishPos=ndc(fish.position);
 const di=p.distanceTo(bead.center),h=bead.radius/Math.sqrt(di*di-bead.radius*bead.radius)/Math.tan(c.fov/(2*rad));
 if(s>=6.10&&s<=7.05){
   assert.ok(bead.visible&&Math.abs(onAxis.x)<.12&&Math.abs(onAxis.y)<.12);
   assert.ok(h>.52&&h<.84);
   record.minHeight=Math.min(record.minHeight,h);record.maxHeight=Math.max(record.maxHeight,h);
 }
 if(s>=7.86&&s<=9.45&&fish.visible)assert.ok(Math.max(Math.abs(fishPos.x),Math.abs(fishPos.y))<.89,'Missed handoff at '+s);
 if(s>=5.62&&s<7.555&&bead.visible){
   ray.set(p,bead.center.clone().sub(p).normalize());
   ray.near=c.near;ray.far=di-bead.radius;
   const hits=ray.intersectObjects([fish,bird.head,...local],true);
   if(hits[0])throw Error('Principal ray occluded at '+s+' by '+hits[0].object.name);
   for(let i=0;i<12;i++){
     const u=i*Math.PI/6;
     const rim=bead.center.clone().add(v(Math.cos(u),Math.sin(u),0).applyQuaternion(q)
           .multiplyScalar(Math.max(bead.radius,bead.axialRadius)*1.05));
     ray.set(p,rim.clone().sub(p).normalize());ray.near=c.near;ray.far=p.distanceTo(rim);
     if(ray.intersectObject(fish,true).length)throw Error('Fish between camera and bead at '+s);
   }
 }
 if(s>=5.25&&s<10&&record.frames%3===0)
   record.samples.push({s,t,y:p.y,height:h,drop:vec(onAxis),fish:vec(fishPos),head:vec(ndc(head)),iris:c.aperture});
 prev={p:p.clone(),q:q.clone(),t,s};record.frames++;
}
console.log(JSON.stringify(record,null,2));
