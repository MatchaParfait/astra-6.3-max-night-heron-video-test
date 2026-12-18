import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
import assert from 'node:assert/strict';
import * as T from 'three';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const route=process.argv[2]?resolve(process.argv[2],'src/reach/route.ts'):undefined;
const input=`export * from './src/reach/terrain';
${route?`export * from ${JSON.stringify(route)};export {track} from ${JSON.stringify(resolve(dirname(route),'../feature/route.ts'))};`:''}`;
const js=(await build({stdin:{contents:input,resolveDir:process.cwd(),loader:'ts'},write:false,
  bundle:true,platform:'node',format:'esm',minify:true})).outputFiles[0].contents;
const entry=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const modes=process.env.REACH_DETAIL?[process.env.REACH_DETAIL]:['block','art'];
const findings=[];
const tolerance=.004;
for(const detail of modes){
  const scene=new T.Scene(),stage=entry.makeExpandedTerrain(scene,{detail});
  stage.update(1.6);scene.updateMatrixWorld(true);
  const {group,solids,bridge,footingY,probeSurface}=stage;
  const pond=scene.children.filter(c=>c.isReflector);
  assert.equal(pond.length,1);
  assert.equal(pond[0].geometry.parameters.width,220);
  assert.equal(pond[0].position.y,0);
  const ray=new T.Raycaster(undefined,new T.Vector3(0,-1,0));let hitCount=0;
  const trace=(m,x,z)=>{ray.ray.origin.set(x,30,z);return ray.intersectObjects(m,false)[0]?.point.y??-Infinity;};
  for(const [x,z,y] of Object.values(entry.REACH_STAGE)){
    for(let i=0;i<=12;i++){
      const a=i*Math.PI/6,r=i===12?0:.415,xx=x+r*Math.sin(a),zz=z+r*Math.cos(a);
      const got=trace(solids,xx,zz);
      assert.ok(Math.abs(got-y)<tolerance,`[${detail}] stage ${[xx,zz]} y=${got}; expected ${y}`);
      assert.ok(Math.abs(got-footingY(xx,zz))<1e-6,'Probe diverged from visible stage');hitCount++;
    }
  }
  const widths=[];
  for(const x of [-12,-9,-6,-3,0,3,5]){
    let a=0,b=0;
    while(a<35&&footingY(x,a)<=0)a+=.10;
    while(b>-30&&footingY(x,b)<=0)b-=.10;
    assert.ok(a-b>=24&&a-b<=34,[x,a,b].join(','));
    assert.equal(probeSurface(x,0).type,'water');
    widths.push([x,+(a-b).toFixed(1)]);
  }
  for(const [x,z] of [[-21.5,18.46],[-21.0,16.86],[10.20,6.55],[10.38,8.91],
      [15.45,-6.35],[30.05,-11.93],[40.77,-11.95]]){
    assert.ok(footingY(x,z)<=0,`Expected a physical channel [${x},${z}] not a hidden shelf: ${footingY(x,z)}`);
  }
  assert.ok(trace([bridge],10.40,8.85)>.42,'Bridge missing dry decking above water');
  let masked=0,lit=0;const data=pond[0].material.uniforms.uBed.value.image.data;
  for(let i=3;i<data.length;i+=4){if(data[i]<=16)masked++;if(data[i]>=248)lit++;}
  if(detail==='art')assert.ok(masked>1000&&lit>1000,'Shadow mask contains no verified shore silhouette');
  const winds=group.children.filter(m=>m.geometry.attributes.position.usage===T.DynamicDrawUsage);
  const snapshot=()=>winds.map(m=>m.geometry.attributes.position.array.slice());
  const base=snapshot();stage.update(4.71);const different=snapshot();stage.update(1.6);const rewound=snapshot();
  assert.equal(base.length,2);
  for(let j=0;j<base.length;j++){
    assert.ok(base[j].some((x,i)=>Math.abs(x-different[j][i])>.004),'Wind has no embouchure');
    assert.ok(base[j].every((x,i)=>x===rewound[j][i]),'Scrub is not deterministic');
  }
  const out={mode:detail,hitCount,widths,masked,lit,windRewinds:winds.length};
  if(route){
    const samples=[],bins=new Map(),tri=new T.Triangle(),pt=new T.Vector3(),box=new T.Box3();
    const key=(x,y,z)=>x+512*y+262144*z;
    const foot=[];
    for(let i=0;i<=entry.REACH_RUNTIME*20;i++){
      const t=i/20,eye=new T.Vector3(...entry.reachCameraAt(t).eye);
      samples.push(t);
      const k=key(Math.floor(eye.x),Math.floor(eye.y),Math.floor(eye.z));
      if(!bins.has(k))bins.set(k,[]);
      bins.get(k).push({eye,t});
      for(const [kind,path] of [['young',entry.REACH_YOUNG],['adult',entry.REACH_DARK]]){
        const [x,,z]=entry.track(path,t);let low=Infinity,high=-Infinity;
        for(let j=0;j<=6;j++){
          const r=j===6?0:.28,ang=j*Math.PI/3,hit=footingY(x+r*Math.sin(ang),z+r*Math.cos(ang));
          low=Math.min(low,hit);high=Math.max(high,hit);
        }
        if(low<-.049||high-low>.135)foot.push({kind,t,at:[x,z],low,high});
      }
    }
    const limits=[];
    for(const m of group.children){
      const p=m.geometry.attributes.position,f=m.geometry.index,motion=winds.includes(m);
      let d=1,where=null;
      for(let k=0;k<(f?f.count:p.count);k+=3){
        tri.a.fromBufferAttribute(p,f?f.getX(k):k);
        tri.b.fromBufferAttribute(p,f?f.getX(k+1):k+1);
        tri.c.fromBufferAttribute(p,f?f.getX(k+2):k+2);
        box.setFromPoints([tri.a,tri.b,tri.c]).expandByScalar(d);
        for(let x=Math.floor(box.min.x);x<=Math.floor(box.max.x);x++)
          for(let y=Math.floor(box.min.y);y<=Math.floor(box.max.y);y++)
            for(let z=Math.floor(box.min.z);z<=Math.floor(box.max.z);z++){
              for(const {eye,t} of bins.get(key(x,y,z))??[]){
                if(!box.containsPoint(eye))continue;
                const dist=tri.closestPointToPoint(eye,pt).distanceTo(eye);
                if(dist<d){d=dist;where={t,eye:eye.toArray(),nearest:pt.toArray()};}
              }
            }
      }
      limits.push({mesh:m.name,d,threshold:motion?.36:.12,where});
    }
    const sections=[];
    for(const failure of foot){
      const previous=sections.at(-1);
      if(previous?.kind===failure.kind&&failure.t-previous.end<.051)previous.end=failure.t;
      else sections.push({kind:failure.kind,start:failure.t,end:failure.t,first:failure.at,low:failure.low,high:failure.high});
    }
    out.samples=samples.length;
    out.nearLens=limits.filter(l=>l.d<1);
    out.failedClearance=limits.filter(l=>l.d<=l.threshold);
    out.failedFootSamples=foot.length;
    out.failedFootRanges=sections.slice(0,48);
  }
  findings.push(out);
}
console.log(JSON.stringify(findings,null,2));
if(findings.some(f=>f.failedClearance?.length||f.failedFootSamples))process.exitCode=1;
