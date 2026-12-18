import {build} from 'esbuild';
import assert from 'node:assert/strict';
const {outputFiles:[bundle]}=await build({entryPoints:['src/feature/route.ts'],bundle:true,write:false,format:'esm'});
const {cameraAt,FEATURE_RUNTIME,PIER_END_X,pierPhysical,cameraRecoil}=await import('data:text/javascript;base64,'+Buffer.from(bundle.contents).toString('base64'));
let last=cameraAt(0).eye, maxStep=0, minY=100, maxY=-100, crossingX=0, crossing=0;
const h=.025;
for(let i=1;i<=Math.round(FEATURE_RUNTIME/h);i++){
 const t=i*h,c=cameraAt(t),p=c.eye;
 assert.ok([...p,...c.aim,c.fov].every(Number.isFinite));
 maxStep=Math.max(maxStep,Math.hypot(...p.map((v,j)=>v-last[j])));
 minY=Math.min(minY,p[1]);maxY=Math.max(maxY,p[1]);
 if(last[2]>0 && p[2]<=0){crossing++;crossingX=p[0];}
 last=p;
}
assert.ok(maxStep<.055,'A single 25ms sample moved too far: '+maxStep);
assert.equal(crossing,1,'The camera should only cross the bank axis once');
assert.ok(crossingX>PIER_END_X+1,'Camera crossed inside the edge of the pier');
assert.ok(maxY>7&&minY<1.05,'Missing the contrast between canopy and wet ground');
assert.ok(cameraAt(238).eye[2]<-5&&cameraAt(238).eye[0]>-5,'End on the new cove side');
for(const [t,e] of [[116.6,0],[117,.24],[119.4,.72],[120,1.08],[124,5.08]])assert.ok(Math.abs(pierPhysical(t)-e)<1e-8);
assert.ok(Math.abs((pierPhysical(118.01)-pierPhysical(118.0))/.01-.2)<1e-8);
assert.ok(cameraRecoil(42.15).pitch<0&&cameraRecoil(116.88).pitch>0);
assert.deepEqual(cameraRecoil(113.2),{pitch:0,roll:0});
assert.deepEqual(cameraRecoil(122),{pitch:0,roll:0});
console.log(JSON.stringify({pass:true,sampleCount:Math.round(FEATURE_RUNTIME/h),minY,maxY,maxStep,crossingX,uniqueSlowClock:[.24,.72,1.08]}));
