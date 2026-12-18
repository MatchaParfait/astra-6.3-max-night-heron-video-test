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
 a.enabled=true;a.trial='a3';a.mouthSafe=mode==='new';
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


const meshes=fx.holder.children[0].children,highBill=bird.head.children[0],lowBill=bird.head.children[1].children[0];
const inv=new T.Matrix4(),tmp=v(),ray=new T.Ray(),zero=v(),back=v();
const cell=.025,key=(x,y,z)=>x+256*y+65536*z;
function verts(m){
 const attr=m.geometry.attributes.position,mat=inv.clone().multiply(m.matrixWorld);
 return Array.from({length:attr.count},(_,i)=>v().fromBufferAttribute(attr,i).applyMatrix4(mat));
}
function faces(m){
 const p=verts(m),index=m.geometry.index,n=index?.count??p.length,out=[];
 for(let j=0;j<n;j+=3){
  const a=p[index?index.getX(j):j],b=p[index?index.getX(j+1):j+1],c=p[index?index.getX(j+2):j+2];
  const lo=[Math.min(a.x,b.x,c.x),Math.min(a.y,b.y,c.y),Math.min(a.z,b.z,c.z)],
        hi=[Math.max(a.x,b.x,c.x),Math.max(a.y,b.y,c.y),Math.max(a.z,b.z,c.z)];
  if(hi[2]<.232)continue;
  const u=b.clone().sub(a),w=c.clone().sub(a),det=u.x*w.z-u.z*w.x;
  out.push({a,b,c,lo,hi,u,w,invDet:Math.abs(det)>1e-13?1/det:0,index:j/3});
 }
 return out;
}
function buckets(tris,flat=false){
 const out=new Map();
 for(const tri of tris){
  const {lo,hi}=tri;
  for(let x=Math.floor(lo[0]/cell);x<=Math.floor(hi[0]/cell);x++)
   for(let y=flat?0:Math.floor(lo[1]/cell);y<=(flat?0:Math.floor(hi[1]/cell));y++)
    for(let z=Math.floor(lo[2]/cell);z<=Math.floor(hi[2]/cell);z++){
     const k=key(x,y,z),ls=out.get(k);
     if(ls)ls.push(tri);else out.set(k,[tri]);
    }
 }
 return out;
}
function cross(a,b){
 for(const [p,q] of [[a.a,a.b],[a.b,a.c],[a.c,a.a]]){
  back.copy(q).sub(p);const len=back.length();
  if(len<1e-8)continue;
  ray.set(p,back.multiplyScalar(1/len));
  const spot=ray.intersectTriangle(b.a,b.b,b.c,false,tmp);
  if(spot&&spot.distanceTo(p)<=len+1e-7&&spot.z>.232)return [spot.x,spot.y,spot.z];
 }
 return null;
}
function overlap(ma,fishFaces,fishVerts,top) {
 const cells=buckets(ma),plane=buckets(ma,true);
 let n=0,through=0,inside=0,limit=0,deep,mark,worldY,code;
 for(const {pts,part} of fishVerts)for(const p of pts){
  if(p.z<.232)continue;
  let low=Infinity,high=-Infinity;
  for(const {a,u,w,invDet} of plane.get(key(Math.floor(p.x/cell),0,Math.floor(p.z/cell)))??[]){
   const dx=p.x-a.x,dz=p.z-a.z,s=(dx*w.z-dz*w.x)*invDet,t=(u.x*dz-u.z*dx)*invDet;
   if(!invDet||s<-1e-8||t<-1e-8||s+t>1+1e-8)continue;
   const yy=a.y+s*u.y+t*w.y;low=Math.min(low,yy);high=Math.max(high,yy);
  }
  if(low>high)continue;
  const diff=top?p.y-low:high-p.y;
  if(diff>0){inside+=p.y>low&&p.y<high?1:0;
   through+=top?(p.y>high?1:0):(p.y<low?1:0);}
  const thick=high-low;
  if(diff>limit&&thick>.002){limit=diff;deep=[p.x,p.y,p.z,low,high,part];}
 }
 const seen=new Set();
 for(const a of fishFaces){
  if(a.hi[2]<.232)continue;
  seen.clear();
  for(let x=Math.floor(a.lo[0]/cell);x<=Math.floor(a.hi[0]/cell);x++)
   for(let y=Math.floor(a.lo[1]/cell);y<=Math.floor(a.hi[1]/cell);y++)
    for(let z=Math.floor(a.lo[2]/cell);z<=Math.floor(a.hi[2]/cell);z++)
     for(const b of cells.get(key(x,y,z))??[]){
      if(seen.has(b.index))continue;
      seen.add(b.index);
      if(a.lo.some((p,i)=>p>b.hi[i]||a.hi[i]<b.lo[i]))continue;
      const c=cross(a,b)??cross(b,a);
      if(!c)continue;
      n++;if(!mark){mark=c;code=a.part;}
     }
 }
 return {n,through,inside,limit,deep,mark,code};
}
function measure(t,mode='new'){
 const q=sample(t,mode);
 if(!q.held)return {t,held:false};
 inv.copy(bird.head.matrixWorld).invert();
 const fishVerts=meshes.map((m,part)=>({pts:verts(m),part}));
 const fishFaces=meshes.flatMap((m,part)=>faces(m).map(f=>(f.part=part,f)));
 return {t,head:bird.head.worldToLocal(q.fish.clone()).toArray(),gape:bird.head.children[1].rotation.x/.38,
  upper:overlap(faces(highBill),fishFaces,fishVerts,true),lower:overlap(faces(lowBill),fishFaces,fishVerts,false)};
}

const checked=[],baseline=[],failure=[];
const status=(t,mode)=>{
 const q=sample(t,mode);
 return {
  tip:q.tip.toArray(),jaw:q.jaw.toArray(),fish:q.fish.toArray(),held:q.held,head:q.head.toArray(),
  fishMatrix:fx.holder.matrixWorld.elements.slice(),face:bird.head.matrixWorld.elements.slice(),
  mandible:lowBill.matrixWorld.elements.slice(),scale:q.scale,foot:q.foot,
  root:q.root,others:q.others,projection:q.projection,drop:q.drop,
 };
};
for(const t of [46.8,49.94,51.88,52.10,52.21,52.43,52.79,53.23,54.24,54.36,55,56.8]){
 assert.deepEqual(status(t,'new'),status(t,'old'),`unchanged surroundings/outside-mouth frame at ${t}`);
}
for(const t of [53.49,53.60,53.72,53.82,54.08,54.23]){
 const a=status(t,'new'),old=status(t,'old');
 for(const k of ['face','scale','foot','root','others','projection','drop'])assert.deepEqual(a[k],old[k],k+' at '+t);
 status(56.8,'new');status(52.10,'old');assert.deepEqual(a,status(t,'new'),'same pose after backwards drag '+t);
 baseline.push(measure(t,'old'));
}
assert.ok(baseline.some(m=>m.lower.through>100&&m.lower.n>300),'positive control reproduces the reported A3b fault');
let maxGap=0,sumHits=0,backward=0,lastNose=Infinity,minFish=Infinity,topChange=0;
for(let i=0;i<=200;i++){
 const t=53.35+i*.0045;
 const m=measure(t);checked.push(m);
 if(m.upper.through||m.lower.through||m.upper.limit>.003||m.lower.limit>.003)
  failure.push({t,upper:m.upper,lower:m.lower});
 const low=lowBill.parent.rotation.x;
 topChange=Math.max(topChange,low);
 sumHits+=m.upper.n+m.lower.n;
 maxGap=Math.max(maxGap,m.upper.limit,m.lower.limit);
 if(t>=54.0&&t<=54.2){
   const nose=bird.head.worldToLocal(fx.holder.localToWorld(v(.202,-.009,0))).z;
   backward=Math.max(backward,nose-lastNose);lastNose=nose;
 }
}
console.log(JSON.stringify({samples:checked.length,tSpan:[checked[0].t,checked.at(-1).t],maxGap,sumHits,
 through:checked.reduce((n,m)=>n+m.upper.through+m.lower.through,0),maxJawDegrees:topChange*180/Math.PI,backward,
 failure,baseline,representative:checked.filter((_m,i)=>i%22===0)}));
assert.equal(failure.length,0,'no fish surface comes out of the other side of the outer jaw skins');
assert.ok(backward<.001,'during the final feed the nose remains inward');
