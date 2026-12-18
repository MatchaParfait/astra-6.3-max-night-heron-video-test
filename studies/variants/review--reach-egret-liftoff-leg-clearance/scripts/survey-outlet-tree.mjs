/** Spatial audit: project the actual gravel-eyot tree geometry and the
 * perspective it is seen under. No DOM/WebGL required. */
import {buildSync} from 'esbuild';
import {writeFileSync,unlinkSync} from 'node:fs';
const ts=`
import * as T from 'three';
import {landforms,survey} from './src/reach/terrain-geo';
import {reachCameraAt,reachRecoil} from './src/reach/route';
import {makeRiversideCrowns,type ReachTreeForm} from './src/reach/terrain-crowns';
import {OUTLET_TREES,OUTLET_STAND_GATE} from './src/reach/terrain-plants';
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const geom=landforms(new T.Group(),'art'),floor=survey(geom);
const y=(x:number,z:number)=>Math.max(0,floor(x,z).y);
const cam=new T.PerspectiveCamera(44,16/9,.06,250);
const px=(x:number,y:number,z:number)=>[(1+x)*1280,(1-y)*720,z];
function camera(t:number){
 const c=reachCameraAt(t),shake=reachRecoil(t);
 cam.position.set(...c.eye);cam.lookAt(v(...c.aim));cam.rotateX(shake.pitch);cam.rotateZ(shake.roll);
 cam.fov=c.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
}
function trees(stems){
 const verts:number[]=[],faces:number[]=[];
 const k=makeRiversideCrowns((p)=>{const i=verts.length/3;verts.push(...p.toArray());return i},faces);
 for(const [x,z,height,exposure,form] of stems)k.addTree({x,z,height,ground:y,wet:true,tier:'islet',exposure,form:form as ReachTreeForm});
 const a=k.finish()!.geometry.getAttribute('position').array;
 return [...verts,...a];
}
const historic=[[55.23,.28,3.31,1.84,'fan'],[57.90,-.05,2.72,.16,'upright'],[59.44,.35,1.56,.82,'scrub']];
const comps=historic.map(row=>({row,data:trees([row])}));
function proj(points,mirror=false){
 const p=v();let l=Infinity,h=Infinity,r=-Infinity,b=-Infinity,d=0;
 for(let i=0;i<points.length;i+=3){
  p.set(points[i],points[i+1]*(mirror?-1:1),points[i+2]);
  p.applyMatrix4(cam.matrixWorldInverse);
  if(p.z>=-.05)continue;
  d--;
  p.applyMatrix4(cam.projectionMatrix);
  const [x,y]=px(p.x,p.y,p.z);
  l=Math.min(l,x);r=Math.max(r,x);h=Math.min(h,y);b=Math.max(b,y);
 }
 return !d?null:[l,h,r,b].map(Math.round);
}
const stamps=[82,103.8,119.9,125.3,198.64,256.24,269,271.98,272,272.02,274.5,275.15,275.56,277.36,278.4,279.52,281];
const sample=({row,data})=>{
 let top=Math.max(...Array.from({length:data.length/3},(_,i)=>data[i*3+1]));
 const [x,z,h]=row;const base=y(x,z);
 const all={};
 for(const t of stamps){camera(t);const q=v(x,base,z).applyMatrix4(cam.matrixWorldInverse);
  all[t]={box:proj(data),mirror:proj(data,true),foot:proj([x,base,z]),cy:Math.round(-100*q.z)/100};
 }
 return {x,z,h,base,top,actual:top-base,all};
};
const locks=comps.map(sample),revised=OUTLET_TREES.map(row=>sample({row,data:trees([row])}));
function arrival(rows,mirror){
 const data=trees(rows);
 for(let i=OUTLET_STAND_GATE*60;i<=281*60;i++){
   camera(i/60);
   const a=proj(data,mirror);
   if(a&&a[0]<2560&&a[2]>0&&a[1]<1440&&a[3]>0)return {t:i/60,box:a};
 }
}
const entrance={revised:[arrival(OUTLET_TREES,false),arrival(OUTLET_TREES,true)],legacy:[arrival(historic,false),arrival(historic,true)]};
for(const r of [...locks,...revised]){
  for(const t of [271.98,272,272.02]){
    const {box,mirror}=r.all[t];
    if((box&&box[0]<2700)||(mirror&&mirror[0]<2700))throw Error('Offscreen gate has insufficient separation.');
  }
}
camera(281);
const bird=v(61.8,-.24,-1.98),depth=-bird.clone().applyMatrix4(cam.matrixWorldInverse).z;
console.log(JSON.stringify({locks,revised,entrance,depth,bird:proj([61.8,-.24,-1.98,61.8,4.43,-1.98]),cam:reachCameraAt(281)}));
`;
const {outputFiles:[code]}=buildSync({stdin:{contents:ts,resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'esm',platform:'node',write:false});
const temp='artifacts/.survey-outlet-tree.mjs';
writeFileSync(temp,code.text);
await import('../'+temp);
unlinkSync(temp);
