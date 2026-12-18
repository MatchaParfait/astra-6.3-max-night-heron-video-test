// Standalone: node scripts/check-feature-terrain.mjs
// With the director's route: node scripts/check-feature-terrain.mjs [path-to-feature-checkout]
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {access} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import * as T from 'three';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const dir=resolve(process.argv[2]||'.','src/feature');
const routeAvailable=await access(resolve(dir,'route.ts')).then(()=>true,()=>false);
const src=`
 export {makeFeatureTerrain} from './src/feature/terrain';
 export {footing} from './src/feature/terrain-bank';
 ${routeAvailable?`export * from ${JSON.stringify(resolve(dir,'route.ts'))};
 export * from ${JSON.stringify(resolve(dir,'actor-paths.ts'))};`:''}`;
const code=await build({stdin:{contents:src,resolveDir:process.cwd(),loader:'ts'},
 bundle:true,write:false,format:'esm',platform:'node',minify:true});
const entry=await import('data:text/javascript;base64,'+Buffer.from(code.outputFiles[0].contents).toString('base64'));
const scene=new T.Scene();
const terrain=entry.makeFeatureTerrain(scene),height=terrain.groundY;
terrain.update(0);scene.updateMatrixWorld(true);
const {group,solids}=terrain;
assert.equal(scene.children.filter(c=>c.isReflector).length,1,'More than one pond or water missing');
const down=new T.Raycaster(undefined,new T.Vector3(0,-1,0));
let hitCount=0;
for(const [x,z,y] of entry.footing){
 for(let k=0;k<13;k++){
  const a=k*Math.PI/6,r=k===12?0:.415;
  const xx=x+r*Math.sin(a),zz=z+r*Math.cos(a);
  down.ray.origin.set(xx,4,zz);
  const h=down.intersectObjects(solids,false)[0]?.point.y;
  assert.ok(Math.abs(h-y)<.002,`Off the level surface: ${[x,z,y,xx,zz,h]}`);
  assert.ok(Math.abs(height(xx,zz)-h)<1e-6,'Height field diverged from rendered surfaces');
  hitCount++;
 }
}
const windMeshes=group.children.filter(m=>m.geometry.attributes.position.usage===T.DynamicDrawUsage);
assert.equal(windMeshes.length,3);
const positions=t=>{terrain.update(t);return windMeshes.map(m=>m.geometry.attributes.position.array.slice());};
const before=positions(3.21),different=positions(50.97),again=positions(3.21);
for(let j=0;j<windMeshes.length;j++){
 assert.ok(before[j].some((x,i)=>Math.abs(x-different[j][i])>.001));
 assert.ok(before[j].every((x,i)=>x===again[j][i]));
 assert.ok(before[j].slice(0,6).every((x,i)=>x===different[j][i]),'Moving roots: '+windMeshes[j].name);
}
const pond=scene.children.find(o=>o.isReflector);
const bed=pond.material.uniforms.uBed.value.image.data;
let shadow=0,sun=0,penumbra=0;
for(let i=3;i<bed.length;i+=4){
 if(bed[i]===0)shadow++;
 else if(bed[i]===255)sun++;
 else penumbra++;
}
assert.ok(Math.min(shadow,sun,penumbra)>500,'Missing shore shadow mask');
const result={routeAvailable,hitCount,plantRewind:true};
if(routeAvailable){
 const {cameraAt,FEATURE_RUNTIME,track,YOUNG_PATH,FISH_WALK,FORK_DRIFT}=entry;
 const samples=[];
 let minStep=Infinity,maxDrift=0;
 for(let i=0;i<=Math.round(20*FEATURE_RUNTIME);i++){
  const t=i/20,eye=new T.Vector3(...cameraAt(t).eye);
  samples.push(eye);
  for(const path of [YOUNG_PATH,FISH_WALK]){
   const [x,,z]=track(path,t);
   for(let q=0;q<13;q++){
    const a=q*Math.PI/6,r=q===12?0:.292;
    minStep=Math.min(minStep,terrain.footingY(x+Math.cos(a)*r,z+Math.sin(a)*r));
   }
  }
  const [x,,z]=track(FORK_DRIFT,t);
  maxDrift=Math.max(maxDrift,height(x,z));
 }
 // A one-metre bin around the lens rapidly rejects almost every triangle.
 // Reserve 0.24 extra for blades and branches moving in the wind; check
 // sphere-to-triangle, not vertices, so a lens in a plank face cannot pass.
 const cells=new Map(),key=(x,y,z)=>x+256*y+65536*z;
 for(const eye of samples){
  const k=key(Math.floor(eye.x),Math.floor(eye.y),Math.floor(eye.z));
  if(!cells.has(k))cells.set(k,[]);cells.get(k).push(eye);
 }
 const tri=new T.Triangle(),near=new T.Vector3(),bound=new T.Box3();
 const clearance={};
 for(const m of group.children){
  const p=m.geometry.attributes.position,f=m.geometry.index;
  const extra=windMeshes.includes(m)?.24:0;
  let min=1,where;
  for(let k=0;k<(f?f.count:p.count);k+=3){
   tri.a.fromBufferAttribute(p,f?f.getX(k):k);
   tri.b.fromBufferAttribute(p,f?f.getX(k+1):k+1);
   tri.c.fromBufferAttribute(p,f?f.getX(k+2):k+2);
   bound.setFromPoints([tri.a,tri.b,tri.c]).expandByScalar(min);
   for(let i=Math.floor(bound.min.x);i<=bound.max.x;i++)
    for(let j=Math.floor(bound.min.y);j<=bound.max.y;j++)
     for(let l=Math.floor(bound.min.z);l<=bound.max.z;l++){
      const eyes=cells.get(key(i,j,l));if(!eyes)continue;
      for(const eye of eyes){
       if(!bound.containsPoint(eye))continue;
       tri.closestPointToPoint(eye,near);
       if(near.distanceTo(eye)<min){min=near.distanceTo(eye);where=[...eye.toArray(),...near.toArray()];}
      }
     }
  }
  clearance[m.name]=min;
  assert.ok(min>.12+extra,`Lens too close to ${m.name}: ${min} at ${where}`);
 }
 assert.ok(minStep>-.039,'Missing a support stone along an actor path: '+minStep);
 assert.equal(maxDrift,0,'Floating twig intercepted by a bank: '+maxDrift);
 Object.assign(result,{samples:samples.length,minStep,maxDrift,clearanceCappedAtOne:clearance});
}
console.log(JSON.stringify(result,null,2));
