import assert from 'node:assert/strict';
import {build} from 'esbuild';
const program=await build({entryPoints:['src/reach/route.ts'],bundle:true,write:false,format:'esm'});
const {REACH_RUNTIME,HARD_LIMIT,REACH_MARK,reachCameraAt,reachRecoil,REACH_YOUNG,REACH_DARK}=await import('data:text/javascript;base64,'+Buffer.from(program.outputFiles[0].contents).toString('base64'));
const previous=await build({entryPoints:['src/feature/route.ts'],bundle:true,write:false,format:'esm'});
const old=await import('data:text/javascript;base64,'+Buffer.from(previous.outputFiles[0].contents).toString('base64'));
const stat=(T,at)=>{
 let len=0,max=0,last=at(0).eye;
 const range=[[last[0],last[0]],[last[1],last[1]],[last[2],last[2]]];
 for(let i=1;i<=T*40;i++){
  const p=at(i/40).eye;
  for(let n=0;n<3;n++){range[n][0]=Math.min(range[n][0],p[n]);range[n][1]=Math.max(range[n][1],p[n]);}
  const d=Math.hypot(...p.map((v,k)=>v-last[k]));len+=d;max=Math.max(max,d);last=p;
 }
 return {range,len,max};
};
const now=stat(REACH_RUNTIME,reachCameraAt),before=stat(old.FEATURE_RUNTIME,old.cameraAt);
assert.ok(REACH_RUNTIME<=HARD_LIMIT);
assert.ok(now.range[0][1]-now.range[0][0]>=80);
assert.ok(now.len>before.len*2,'Camera did not travel through a materially larger reach');
assert.ok(now.max<.073,'Camera moved too far in 25ms: '+now.max);
const fixed=[REACH_MARK.willow,REACH_MARK.shallows,REACH_MARK.bridgeWing,REACH_MARK.coveFish,REACH_MARK.adultStart];
const first4=fixed.slice(0,4);
const closest=Math.min(...first4.flatMap((a,i)=>first4.slice(i+1).map(b=>Math.hypot(a[0]-b[0],a[2]-b[2]))));
assert.ok(closest>12);
const loc=(t)=>reachCameraAt(t).eye;
for(const [a,b] of [[79,99],[278,REACH_RUNTIME]]){
 for(let t=a;t<=b;t++){
  assert.ok(fixed.every(k=>Math.hypot(k[0]-loc(t)[0],k[2]-loc(t)[2])>8),
    'A marker sits too close to the environmental shot: '+t);
 }
}
assert.ok(REACH_YOUNG.length>12&&REACH_DARK.length>10);
assert.deepEqual(reachRecoil(97),{pitch:0,roll:0});
console.log(JSON.stringify({runtime:REACH_RUNTIME,before,wide:now,nearestEarlyActingSites:closest,explicitEmptySceneChecks:[79,99,278,REACH_RUNTIME]}));
