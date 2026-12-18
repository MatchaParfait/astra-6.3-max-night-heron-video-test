/** Sample the exact A3 assets for the later airborne sequence. */
import * as T from 'three';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
globalThis.document={createElement(){
 const canvas={width:1,height:1},noop=()=>{};
 const pixels=(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4).fill(128)});
 canvas.getContext=()=>new Proxy({canvas,createImageData:pixels,getImageData:(_x,_y,w,h)=>pixels(w,h),
  createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop});
 return canvas;
}};
const contents=`export * from './src/reach/shoal-lift-spray';
 export * from './src/reach/shoal-long-camera';
 export * from './src/reach/shoal-eye-camera';
 export * from './src/reach/shoal-handoff-camera';
 export * from './src/reach/terrain-geo';
 export * from './src/reach/sequence-cast';
 export * from './src/reach/shoal-catch-a';`;
const {outputFiles:[o]}=await build({stdin:{contents,resolveDir:process.cwd(),loader:'ts'},write:false,minify:true,bundle:true,format:'esm'});
const m=await import('data:text/javascript;base64,'+Buffer.from(o.contents).toString('base64'));
const {landforms,survey,makeShoalCatch,frameReachCast,makeLiftSpray,longSource,longScreen,eyeCamera,handoffCamera,LONG_DURATION,LONG_MATCH,HANDOFF_START,HANDOFF_END}=m;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),q=(a)=>+a.toFixed(5),vv=(p)=>p.toArray().map(q);
const stage=new T.Group(),scene=new T.Scene(),floor=survey(landforms(stage,'art'));
const dirt=(x,z)=>floor(x,z).y,ground=(x,z)=>Math.max(0,dirt(x,z));
const catchA=makeShoalCatch('a3');catchA.mouthSafe=true;
const cast=frameReachCast(scene,ground,dirt,true,undefined,{waiting:true,shoal:true,hook:true,heart:true,juvenile:true,catchA});
const fry=cast.fry,hero=cast.sites.at(-1),spray=makeLiftSpray(fry,cast.pose);
const cam=new T.PerspectiveCamera(43,16/9,.06,250),ray=new T.Raycaster();
const lead=process.argv.includes('--lead');
const brief=[52.416,52.435,52.460,52.474,52.499,52.53,52.55,52.565,52.59,52.611,52.635,52.657,52.68,52.704,52.85,53.02,53.49,54.13,55.04];
const targets=[...brief.map(longScreen),5.659,6.52,8.84,8.96,9.18,9.35,9.45,9.48,9.53,9.66,9.78,9.90,10.03,10.095,10.72,11.98,12.98,14.20];
const optical=spray.root.children.filter(o=>o.name.startsWith('Capillary · '));
const stamps = new Set([0,LONG_DURATION,LONG_MATCH-.00001,LONG_MATCH,...targets]);
if(!lead)for(let n=0;n<=Math.floor(LONG_DURATION*120);n++)stamps.add(n/120);
const dense=new Set(Array.from({length:Math.ceil((10.103-8.86)*240)+1},(_,k)=>8.86+k/240));
dense.forEach(s=>stamps.add(s));
const review={old:[],new:[]};
const result={n:0,timeSlope:[1,0],minWater:99,minToDrop:99,centerFishMargin:99,lowView:99,
 timeAboveWater:null,maxActive:0,minHeroActive:99,maxMainHeight:0,maxFrameHeight:0,peak:null,cameraZoom:[1,0],earlyReadable:1,lateReadable:1,turnRate:0,azDrift:0,match:[],frames:[],warnings:[],
 eyeSharpSamples:0,eyeVisible:0,eyeDim:[1,0],eyeToCamHeight:[99,0],eyeLensError:0,lowEyePitch:[99,0],
 portraitMaxDropletHeight:0,collisions:[],headTravel:0,headBend:0};
const inc=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
let prev,eyeP,eyeQ;
for(const s of [...stamps].sort((a,b)=>a-b)){
 const t=longSource(s);
 assert.ok(Math.abs(longScreen(t)-s)<1e-8);
 if(prev&&s-prev.s>.000001){
  const dt=(t-prev.t)/(s-prev.s);
  result.timeSlope[0]=Math.min(dt,result.timeSlope[0]);result.timeSlope[1]=Math.max(dt,result.timeSlope[1]);
  assert.ok(dt>=.016499&&dt<=1.00001);
 }
 if(!lead&&(s>0&&s<4.65||s>LONG_MATCH+.015&&s<LONG_DURATION)){prev={s,t};continue;}
 cast.pose(t);scene.updateMatrixWorld(true);
 const eye=hero.head.children[3].getWorldPosition(V()),head=hero.head.getWorldPosition(V()),cluster=spray.focusAt(t);
 const same={water:fry.lift,eye,head,fish:fry.holder.position,fishVisible:fry.holder.visible,cluster};
 const droplets=spray.audit(t),grip=fry.jawPoint(t);
 const c=handoffCamera(s,{...same,grip},droplets);
 const v5=eyeCamera(s,same,droplets);
 const chosen=droplets.find(d=>d.id==='bill-blade');
 function measure(z,tag){
   const p=V(...z.eye),dir=V(...z.aim).sub(p).normalize();
   const coc=point=>{
    const d=point.clone().sub(p).dot(dir);
    return .040*z.aperture*T.MathUtils.smoothstep(Math.abs(d-z.focus)/Math.max(.075,d),.06,.83);
   };
   let top=null,bottom=null;
   if(chosen){
    const opticsCam=new T.PerspectiveCamera(z.fov,16/9,z.near,250);
    opticsCam.position.copy(p);opticsCam.lookAt(V(...z.aim));opticsCam.updateMatrixWorld(true);
    const obj=optical.find(d=>d.name==='Capillary · bill-blade');
    if(obj?.visible){
     const data=obj.geometry.getAttribute('position'),shell=obj.material.uniforms.shell.value,p0=V();
     let hi=-Infinity,lo=Infinity;
     for(let j=0;j<data.count;j+=8){
      p0.fromBufferAttribute(data,j);
      const yy=p0.y,shape=1-shell.x*yy+shell.y*(yy*yy-.2);
      p0.x=p0.x*shape+shell.z*yy;p0.z=p0.z*shape+shell.w*yy;
      p0.applyMatrix4(obj.matrixWorld).project(opticsCam);
      if(Math.abs(p0.x)>1.02||Math.abs(p0.z)>1)continue;
      hi=Math.max(hi,p0.y);lo=Math.min(lo,p0.y);
     }
     if(Number.isFinite(hi)&&hi>=-1){top=(1-hi)*153;bottom=(1-lo)*153;}
    }
   }
   review[tag].push({s,p:z.eye,focus:z.focus,eyes:coc(eye)*306,grip:coc(grip)*306,
     drop:chosen?coc(V(...chosen.point))*306:null,top,bottom,look:z.look,rail:z.rail});
 }
 if(dense.has(s)||targets.includes(s)){
   if(chosen){spray.apply(t,1);spray.root.updateMatrixWorld(true);}
   measure(v5,'old');measure(c,'new');
 }
 cam.position.set(...c.eye);cam.lookAt(V(...c.aim));cam.rotateX(c.recoil.pitch);cam.rotateZ(c.recoil.roll);
 cam.near=c.near;cam.fov=c.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();
 const p=cam.position,clearance=(v)=>v.y-ground(v.x,v.z);
 let y=clearance(p);
 for(const x of [-1,1])for(const y0 of [-1,1])y=Math.min(y,clearance(V(x,y0,-1).unproject(cam)));
 result.minWater=Math.min(result.minWater,y);
 const aim=V(...c.aim),forward=aim.clone().sub(p).normalize(),eyeNdc=eye.clone().project(cam);
 const inside=(w,h=.995)=>Math.abs(w.x)<h&&Math.abs(w.y)<h&&Math.abs(w.z)<=1;
 if(s>=5.50&&s<LONG_MATCH){
  result.azDrift=Math.max(result.azDrift,Math.abs(inc(.437,c.viewAz)));
  assert.ok(forward.dot(head.clone().sub(p))>0);
  if(s<13.42)result.lowView=Math.min(result.lowView,forward.y);
  if(prev?.c&&prev.s>5.50&&s-prev.s>1e-6&&!lead)
   result.turnRate=Math.max(result.turnRate,Math.abs(inc(prev.c.viewAz,c.viewAz))/(s-prev.s));
 }
 let above=0,all=0,seen=0,minY=99;
 const fishBox=new T.Box3();
 if(fry.holder.visible)fry.holder.traverse(o=>{
  if(!o.isMesh)return;
  const mesh=o.geometry.getAttribute('position');
  for(let i=0;i<mesh.count;i++){
   const wp=V().fromBufferAttribute(mesh,i).applyMatrix4(o.matrixWorld);
   fishBox.expandByPoint(wp);minY=Math.min(minY,wp.y);all++;
   if(wp.y<0)continue;
   above++;
   if(inside(wp.project(cam)))seen++;
  }
 });
 if(above>0&&above===all&&result.timeAboveWater==null)result.timeAboveWater=t;
 if(fry.holder.visible&&s>=5.495&&s<=13.95)result.centerFishMargin=Math.min(result.centerFishMargin,fishBox.distanceToPoint(p));
 if(t>=52.427&&t<=52.47&&all>0)result.earlyReadable=Math.min(result.earlyReadable,seen/all);
 if(t>=52.945&&t<=53.19&&all>0)result.lateReadable=Math.min(result.lateReadable,seen/all);
 const sharp=s>=10.045&&s<=12.50&&c.eyeWeight>.96;
 if(sharp){
  result.eyeSharpSamples++;
  const part=hero.head.children[3];
  const iris=part.children[1].children[1];
  const pup=part.localToWorld(V(iris.position.x,0,.0151));
  const v=pup.clone().sub(p),grounded=eye.clone().sub(p);
  const normal=V(0,0,1).applyQuaternion(part.getWorldQuaternion(new T.Quaternion()));
  ray.set(p,v.clone().normalize());ray.near=c.near;ray.far=v.length()-.004;
  const blocks=ray.intersectObjects([fry.holder,hero.head.children[0],hero.head.children[1]],true);
  const pupilNdc=pup.clone().project(cam);
  if(inside(pupilNdc,.98)&&normal.dot(v.clone().normalize())<-.32&&!blocks.length)result.eyeVisible++;
  else result.collisions.push({s,blocks:blocks.length});
  const pupilWide=V(.021,0,.014).add(V(iris.position.x,0,0));
  const dia=Math.abs(part.localToWorld(pupilWide).project(cam).x-pupilNdc.x);
  result.eyeDim[0]=Math.min(result.eyeDim[0],dia);result.eyeDim[1]=Math.max(result.eyeDim[1],dia);
  const above=(fry.holder.position.y-p.y);
  result.eyeToCamHeight=[Math.min(result.eyeToCamHeight[0],above),Math.max(result.eyeToCamHeight[1],above)];
  result.eyeLensError=Math.max(result.eyeLensError,Math.abs(grounded.dot(forward)-c.focus));
  const degrees=T.MathUtils.radToDeg(Math.asin(forward.y));
  result.lowEyePitch=[Math.min(result.lowEyePitch[0],degrees),Math.max(result.lowEyePitch[1],degrees)];
  eyeP??=eye.clone();eyeQ??=hero.head.getWorldQuaternion(new T.Quaternion());
  result.headBend=Math.max(result.headBend,T.MathUtils.radToDeg(eyeQ.angleTo(hero.head.getWorldQuaternion(new T.Quaternion()))));
  result.headTravel=Math.max(result.headTravel,eyeP.distanceTo(eye));
 }
 const drops=spray.audit(t),view=[];
 if(drops.length){spray.apply(t,1);spray.root.updateMatrixWorld(true);}
 for(const d of drops){
  const dp=V(...d.point),form=Math.max(d.radius,d.y??d.radius);
  const z=dp.clone().sub(p).dot(forward),dist=dp.distanceTo(p),margin=dist-1.13*form;
  if(s>=5.74&&s<=13.72)result.minToDrop=Math.min(result.minToDrop,margin);
  const ndc=dp.clone().project(cam);
  let h=form/(Math.max(.0001,z-form)*Math.tan(T.MathUtils.degToRad(c.fov)/2));
  if(z<c.near||!inside(ndc,1.055))continue;
  ray.set(p,dp.clone().sub(p).normalize());ray.near=c.near;ray.far=dist-form;
  const foreground=fry.holder.visible&&ray.intersectObject(fry.holder,true).length>0;
  if(!foreground){
   // Same off-axis pear warp as the production vertex shader. The camera
   // can graze an edge-on ellipsoid; a circumscribed sphere overstates it.
   const geometry=optical.find(o=>o.name==='Capillary · '+d.id);
   const data=geometry?.geometry.getAttribute('position'),shell=geometry?.material.uniforms.shell.value;
   let lo=1,hi=-1,shapeLo=1,shapeHi=-1;
   if(geometry?.visible&&data&&shell&&geometry.material.uniforms.amount.value>.07){
    const vertex=V();
    for(let i=0;i<data.count;i+=5){
     vertex.fromBufferAttribute(data,i);
     const yy=vertex.y,f=1-shell.x*yy+shell.y*(yy*yy-.2);
     vertex.x=vertex.x*f+shell.z*yy;vertex.z=vertex.z*f+shell.w*yy;
     vertex.applyMatrix4(geometry.matrixWorld).project(cam);
     if(Math.abs(vertex.z)>1)continue;
     shapeLo=Math.min(shapeLo,vertex.y);shapeHi=Math.max(shapeHi,vertex.y);
     if(Math.abs(vertex.x)<1.012){
      const cy=T.MathUtils.clamp(vertex.y,-1,1);
      lo=Math.min(lo,cy);hi=Math.max(hi,cy);
     }
    }
   }
   const visible=Math.max(0,(hi-lo)*.5),height=Math.max(0,(shapeHi-shapeLo)*.5);
   if(Math.abs(ndc.x)<.78&&Math.abs(ndc.y)<.78)result.maxMainHeight=Math.max(height,result.maxMainHeight);
   if(sharp)result.portraitMaxDropletHeight=Math.max(result.portraitMaxDropletHeight,visible);
   if(visible>result.maxFrameHeight){
    result.maxFrameHeight=visible;result.peak={s,t,ndc:vv(ndc),h:visible,id:d.id};
   }
   result.cameraZoom[0]=Math.min(z,result.cameraZoom[0]);result.cameraZoom[1]=Math.max(z,result.cameraZoom[1]);
  }
  view.push({id:d.id,xy:vv(ndc),depth:q(z),h:q(h),fishInFront:foreground});
 }
 const count=view.filter(o=>!o.fishInFront&&o.h>.018).length;
 result.maxActive=Math.max(result.maxActive,count);
 if(s>=6.52&&s<=9.24)result.minHeroActive=Math.min(result.minHeroActive,count);
 if(s===LONG_MATCH-.00001||s===LONG_MATCH)result.match.push(vv(eyeNdc));
 if(targets.includes(s))result.frames.push({s:q(s),t:q(t),pos:vv(p.clone().sub(fry.lift)),lookY:q(forward.y),
  eyes:vv(eyeNdc),gap:q(minY),visible:all?q(seen/all):null,scaleDist:q(p.distanceTo(aim)),
  focus:q(c.focus),flight:c.flight,rank:c.rack,clock:c.cue,slide:c.slide,focusEye:c.eyeWeight,eyeBlend:c.eyeBlend,rail:c.rail,look:c.look,view});
 if(s>=5.74&&s<=13.72&&y<.01)result.warnings.push([s,'water']);
 prev={s,t,c};result.n++;
}
const summary=r=>{
 const within=r.filter(k=>dense.has(k.s)),dt=1/240;
 let speed={v:0,s:0},acc={v:0,s:0},focal={v:0,s:0},lastV=null;
 for(let j=1;j<within.length;j++){
  const a=within[j-1],b=within[j],v=V(...b.p).sub(V(...a.p)).divideScalar(dt);
  if(v.length()>speed.v)speed={v:v.length(),s:b.s};
  if(lastV){
   const g=v.distanceTo(lastV)/dt;
   if(g>acc.v)acc={v:g,s:a.s};
  }
  const f=Math.abs(1/b.focus-1/a.focus)/dt;
  if(f>focal.v)focal={v:f,s:b.s};
  lastV=v;
 }
 const enter=within.find(k=>k.s>9.10&&k.top!==null&&k.top>=172&&k.top<306);
 const exit=enter&&within.find(k=>k.s>enter.s&&k.top===null);
 return {speed,acc,focal,dropPass:enter&&exit?[enter.s,exit.s,exit.s-enter.s]:null,selected:r.filter(k=>targets.includes(k.s))};
};
result.handoff={old:summary(review.old),new:summary(review.new)};
console.log(JSON.stringify(result,null,2));
if(!lead){
 assert.ok(result.minWater>0&&result.minToDrop>0&&result.centerFishMargin>0);
 assert.ok(result.earlyReadable>.96&&result.lateReadable>.93);
 assert.ok(result.maxActive>=5&&result.minHeroActive>=3&&result.maxMainHeight<.59&&result.maxFrameHeight<.66);
 assert.ok(result.azDrift<.187&&result.turnRate<.36&&result.lowView>0);
 assert.ok(result.eyeSharpSamples>200&&result.eyeVisible===result.eyeSharpSamples);
 assert.ok(result.eyeLensError<.02&&result.eyeToCamHeight[0]>.15&&result.lowEyePitch[0]>12);
 assert.ok(result.portraitMaxDropletHeight<.10);
 assert.ok(result.headTravel>.025&&result.headBend>.5);
 assert.ok(result.handoff.new.speed.v<result.handoff.old.speed.v);
 assert.ok(result.handoff.new.acc.v<result.handoff.old.acc.v);
 assert.ok(Math.hypot(result.match[0][0]-result.match[1][0],result.match[0][1]-result.match[1][1])<.001);
}
