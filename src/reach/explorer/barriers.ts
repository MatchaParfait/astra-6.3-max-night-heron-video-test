import * as T from 'three';

/** The visible static trunk/stone/bridge triangles, not additional collision
 * geometry in the scene. The camera tests at most the cells its short ray
 * can touch; the old mesh Raycaster is retained for the diagnostic A/B. */
export function makeBarriers(meshes:readonly T.Mesh[]){
 const cell=1.55, key=(x:number,z:number)=>x+8192*z;
 type Source={mesh:T.Mesh;points:Float64Array};
 type Tri={source:Source;a:number;b:number;c:number;side:number;low:number;high:number};
 const grid=new Map<number,Tri[]>();
 const point=new T.Vector3(),starting=performance.now();
 let triangles=0;
 for(const mesh of meshes){
  mesh.updateWorldMatrix(true,false);
  const geom=mesh.geometry,pos=geom.getAttribute('position'),index=geom.index;
  if(!pos)continue;
  const data=new Float64Array(pos.count*3);
  for(let i=0;i<pos.count;i++)point.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld).toArray(data,i*3);
  const source:Source={mesh,points:data};
  const n=index?.count??pos.count;
  const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
  const groups=Array.isArray(mesh.material)?geom.groups:[{materialIndex:0,start:0,count:n}];
  const idx=(i:number)=>(index?index.getX(i):i)*3;
  for(const group of groups){
   const mat=materials[group.materialIndex??0];if(!mat)continue;
   for(let i=Math.max(group.start,geom.drawRange.start);i+2<Math.min(n,group.start+group.count,geom.drawRange.start+geom.drawRange.count);i+=3){
    const a=idx(i),b=idx(i+1),c=idx(i+2),x=data[a],y=data[a+1],z=data[a+2];
    const x0=Math.floor(Math.min(x,data[b],data[c])/cell),x1=Math.floor(Math.max(x,data[b],data[c])/cell);
    const z0=Math.floor(Math.min(z,data[b+2],data[c+2])/cell),z1=Math.floor(Math.max(z,data[b+2],data[c+2])/cell);
    const q={source,a,b,c,side:mat.side,low:Math.min(y,data[b+1],data[c+1]),high:Math.max(y,data[b+1],data[c+1])};
    triangles++;
    for(let ix=x0;ix<=x1;ix++)for(let iz=z0;iz<=z1;iz++){
     const k=key(ix,iz),array=grid.get(k);
     if(array)array.push(q);else grid.set(k,[q]);
    }
   }
  }
 }
 const elapsed=performance.now()-starting;
 const ray=new T.Ray(),end=new T.Vector3(),hit=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
 const delta=new T.Vector3(),seen=new Set<Tri>();
 const visible=(o:T.Object3D)=>{for(let p:T.Object3D|null=o;p;p=p.parent)if(!p.visible)return false;return true;};
 let tested=0;
 function blocked(from:T.Vector3,to:T.Vector3){
  const length=delta.copy(to).sub(from).length();
  tested=0;
  if(length<1e-5)return false;
  const near=.006,far=length+.17;
  ray.set(from,delta.multiplyScalar(1/length));
  ray.at(far,end);
  // A conservative rectangular cell cover also includes the exact cell
  // boundaries and all signs of motion.
  const loX=Math.floor((Math.min(from.x,end.x)-1e-8)/cell),hiX=Math.floor((Math.max(from.x,end.x)+1e-8)/cell);
  const loZ=Math.floor((Math.min(from.z,end.z)-1e-8)/cell),hiZ=Math.floor((Math.max(from.z,end.z)+1e-8)/cell);
  const loY=Math.min(from.y,end.y)-1e-8,hiY=Math.max(from.y,end.y)+1e-8;
  seen.clear();
  for(let x=loX;x<=hiX;x++)for(let z=loZ;z<=hiZ;z++){
   const nearby=grid.get(key(x,z));if(!nearby)continue;
   for(const t of nearby){
    if(t.high<loY||t.low>hiY||seen.has(t)||!visible(t.source.mesh))continue;
    seen.add(t);tested++;
    a.fromArray(t.source.points,t.a);b.fromArray(t.source.points,t.b);c.fromArray(t.source.points,t.c);
    const res=t.side===T.BackSide?ray.intersectTriangle(c,b,a,true,hit):
      ray.intersectTriangle(a,b,c,t.side===T.FrontSide,hit);
    if(res){const d=from.distanceToSquared(hit);if(d>=near*near&&d<=far*far)return true;}
   }
  }
  return false;
 }
 type Pair=readonly [number[],number[]];
 // Direct crossings use triangles from each current visible mesh. This
 // supplements typical near-camera rays, which can correctly miss all
 // solid timber even if a broken collider would also report false.
 function witnesses(){
  const tests:Pair[]=[],pa=new T.Vector3(),pb=new T.Vector3(),pc=new T.Vector3(),normal=new T.Vector3(),mid=new T.Vector3();
  for(const mesh of meshes){
   if(!visible(mesh))continue;
   const f=mesh.geometry.index,p=mesh.geometry.getAttribute('position'),n=Math.floor((f?.count??p.count)/3);
   for(const q of [.091,.374,.623,.857]){
    const j=Math.min(n-1,Math.floor(q*n))*3;
    const point=(o:T.Vector3,k:number)=>o.fromBufferAttribute(p,f?f.getX(j+k):j+k).applyMatrix4(mesh.matrixWorld);
    point(pa,0);point(pb,1);point(pc,2);
    mid.copy(pa).add(pb).add(pc).multiplyScalar(1/3);
    normal.subVectors(pb,pa).cross(pc.sub(pa));if(normal.lengthSq()<1e-12)continue;normal.normalize();
    const high=mid.clone().addScaledVector(normal,.115).toArray(),low=mid.clone().addScaledVector(normal,-.09).toArray();
    tests.push([high,low],[low,high]);
   }
  }
  return tests;
 }
 function diagnose(pairs:readonly Pair[]){
  const previous=new T.Raycaster(),end0=new T.Vector3(),start0=new T.Vector3(),reference=meshes.slice();
  let oldMs=0,newMs=0,slowest=0,peakQueries=0,nOld=0,nNew=0;const mismatches:number[]=[];
  const targets=witnesses(),vectors=[...pairs,...targets];
  for(const [index,[u,v]] of vectors.entries()){
   start0.fromArray(u);end0.fromArray(v);const l=end0.distanceTo(start0);
   if(l<1e-5)continue;
   previous.set(start0,end0.clone().sub(start0).normalize());previous.near=.006;previous.far=l+.17;
   const time=performance.now();
   const x=previous.intersectObjects(reference,false).some(k=>visible(k.object));
   oldMs+=performance.now()-time;
   const now=performance.now(),y=blocked(start0,end0),ms=performance.now()-now;
   newMs+=ms;slowest=Math.max(slowest,ms);peakQueries=Math.max(peakQueries,tested);
   if(x)nOld++;if(y)nNew++;
   if(x!==y)mismatches.push(index);
  }
  return {samples:vectors.length,witnesses:targets.length,triangles,cells:grid.size,buildMs:elapsed,oldMs,newMs,slowest,peakQueries,nOld,nNew,mismatches,meshes:meshes.map(m=>m.name)};
 }
 return {blocked,diagnose};
}
