/** CPU-only: actual authored egret geometry, terrain bed, unit-length legs,
 * projected flight path and render-independent rewind/forward handoffs. */
import {buildSync} from 'esbuild';
import {mkdirSync,writeFileSync,unlinkSync} from 'node:fs';
const ts=`
import * as T from 'three';
import {makeGreatEgret} from './src/great-egret';
import {bindEgretLiftoff} from './src/reach/egret-liftoff';
import {makeEgretSplash} from './src/reach/egret-splash';
import {reachCameraAt,reachRecoil} from './src/reach/route';
import {EGRET_TOUCH} from './src/reach/egret-liftoff-motion';
const nop=()=>{};
globalThis.document={createElement:()=>({getContext:()=>new Proxy({
 getImageData:(x,y,w,h)=>({data:new Uint8Array(w*h*4).fill(128)})
},{get:(o,k)=>o[k]??nop,set:(o,k,v)=>(o[k]=v,true)})})} as any;
const e=makeGreatEgret(),scene=new T.Scene(),root=e.root;scene.add(root);
root.position.set(61.80,-.2436119983486332,-1.98);root.rotation.y=2.57;root.updateMatrixWorld(true);
const f=bindEgretLiftoff(e),s=makeEgretSplash();s.mount(scene,f.touches);
const cam=new T.PerspectiveCamera(44,16/9,.06,250);
const V=(a:number[])=>new T.Vector3(...a);
const ventral=process.env.VENTRAL==='1',settle=process.env.SETTLE==='1';
const audit=(t:number,show=true,screen=false)=>{
 f.pose(t,show,true,ventral,settle);s.pose(t,show);const a=f.audits();
 if(a.scale!==.00855)throw Error('Egret has been rescaled');
 if(!a.active)return {t,bird:a,spray:s.read()};
 const c=reachCameraAt(t),r=reachRecoil(t);
 cam.position.set(...c.eye);cam.lookAt(new T.Vector3(...c.aim));cam.rotateX(r.pitch);cam.rotateZ(r.roll);cam.fov=c.fov;
 cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
 const bill=root.getObjectByName('Closed bill · non-breeding plumage')!.localToWorld(new T.Vector3(0,515,204));
 const spot=(p:T.Vector3)=>{const q=p.clone().project(cam);return [(q.x+1)*1280,(1-q.y)*720,q.z]};
 for(const [i,l] of a.legs.entries()){
  const L=V(l.hip).distanceTo(V(l.hock))/.00855,S=V(l.hock).distanceTo(V(l.ankle))/.00855;
  if(Math.abs(L-l.range[0])>.0001||Math.abs(S-l.range[1])>.0001)throw Error('Shrank a shank.');
 }
 const box=new T.Box2();const q=new T.Vector3();
 if(screen)root.traverseVisible(o=>{
  if(!(o instanceof T.Mesh))return;
  const g=o.geometry.getAttribute('position');
  for(let i=0;i<g.count;i++){
   q.fromBufferAttribute(g,i).applyMatrix4(o.matrixWorld);
   if(q.y<0)continue;
   const [x,y]=spot(q);
   box.expandByPoint(new T.Vector2(x,y));
  }
 });
 return {t,bird:a,spray:s.read(),bill:spot(bill),box:screen?[box.min.toArray(),box.max.toArray()]:null};
};
const regular=Array.from({length:175},(_,i)=>278.10+i/60);
const stamps=[278.10,278.35,278.7,278.88,279,279.08,279.13,279.16,279.21,279.26,279.44,279.54,279.72,280,280.33,280.66,281];
const samples=regular.map(t=>audit(t));
const marked=stamps.map(t=>audit(t,true,true));
for(const entry of [...marked].reverse()){
 const both=audit(entry.t,true,true);
 if(JSON.stringify(entry)!==JSON.stringify(both))throw Error('Non-deterministic after rewind '+entry.t);
}
const active=samples.filter(p=>p.bird.active);
const arrays=['White mantle · tail to crown','Throat, nape & breast · silk tips'].map(name=>{
 const g=(root.getObjectByName(name) as T.Mesh).geometry;
 return [g.getAttribute('position').array,g.getAttribute('normal').array];
});
f.pose(279.53,true,true,ventral,settle);
const before=arrays.map(row=>row.map(x=>x.slice()));
f.pose(277.52,false);
// Emulate the standing gaze's last horizontal vertex displacement. The
// flight neck owns every component, not just its own sagittal increments.
for(const row of arrays)for(const a of row)for(let i=0;i<a.length;i+=3)a[i]+=.033;
f.pose(279.53,true,true,ventral,settle);
if(arrays.some((row,i)=>row.some((a,j)=>a.some((x,k)=>x!==before[i][j][k]))))throw Error('Previous gaze leaked into flying feather geometry');
const toeCross=[0,1].map(i=>active.find(q=>q.t>EGRET_TOUCH[i]&&q.bird.legs[i].tip[1]>0)?.t);
const drift=Math.max(...active.flatMap(p=>p.bird.legs.filter(l=>l.grounded).map(l=>V(l.ankle).distanceTo(V(l.pin)))));
const forcing=Math.max(...active.flatMap(p=>p.bird.legs.map(l=>l.forced)));
const wingMin=Math.min(...active.map(p=>p.bird.wing.min??100));
const neckMin=Math.min(...active.map(p=>p.bird.neck.inner));
const neckGap=Math.min(...active.map(p=>p.bird.neck.clearance));
const jawGap=Math.min(...active.map(p=>p.bird.neck.jawGap));
const bound=[...marked.filter(p=>!!p.box)].map(({t,box})=>({t,box}));
f.pose(280,true,true,ventral,settle);f.pose(281,false);
const reset={active:f.audits().active,position:root.position.toArray(),fold:root.getObjectByName('Folded wings · scapulars / coverts / primaries')!.visible};
if(drift>.0001||forcing>.20||wingMin<.04||neckGap<5||jawGap<7||neckMin<.17)throw Error('Egret mechanics outside the review guards');
if(reset.active||!reset.fold||bound.slice(-1).flatMap(x=>x.box)[0][0]<0)throw Error('Ending / reset must be visible');
const neckLength=active[0].bird.neck.length;
if(active.some(q=>Math.abs(q.bird.neck.length-neckLength)>1e-7))throw Error('Changed the neck arc length');
console.log(JSON.stringify({neckLength,toeCross,touches:f.touches,drift,forcing,wingMin,neckMin,neckGap,jawGap,bound,reset,marked,full:samples.length}));
`;
mkdirSync('artifacts',{recursive:true});
const out='artifacts/.egret-takeoff-rig.mjs';
writeFileSync(out,buildSync({stdin:{contents:ts,resolveDir:process.cwd(),loader:'ts'},platform:'node',format:'esm',bundle:true,write:false}).outputFiles[0].text);
await import('../'+out);unlinkSync(out);
