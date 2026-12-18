/** Audit emitted, visible triangles, with the same transforms as rendering.
 * Each wing section has its own rigid transform. Limb meshes deform CPU-side.
 * BVH bounds are refit at each step; partitioning never drops touching faces. */
import * as T from 'three';
import {makeGreatEgret} from '../src/great-egret';
import {bindEgretLiftoff} from '../src/reach/egret-liftoff';
import {reachCameraAt,reachRecoil} from '../src/reach/route';
const nop=()=>{};
(globalThis as any).document={createElement:()=>({getContext:()=>new Proxy({
 getImageData:(_x:number,_y:number,w:number,h:number)=>({data:new Uint8Array(w*h*4).fill(128)})
},{get:(o,k)=>o[k as keyof typeof o]??nop,set:(o,k,v)=>(o[k as keyof typeof o]=v,true)})})};

type Node={at:number,end:number,lo:Float64Array,hi:Float64Array,a:Node|null,b:Node|null};
const min=Math.min,max=Math.max;
const v=new T.Vector3(),inverse=new T.Matrix4(),transform=new T.Matrix4();
function moving(mesh:T.Mesh,first=0,last=mesh.geometry.getIndex()!.count/3){
 const pos=mesh.geometry.getAttribute('position'),idx=mesh.geometry.getIndex()!;
 const verts=new Float64Array(pos.count*3),order=Array.from({length:last-first},(_,i)=>first+i);
 const face=(f:number,c:number)=>idx.getX(f*3+c)*3;
 const centers=new Float64Array((last-first)*3);
 for(let f=first;f<last;f++)for(let j=0;j<3;j++)
  centers[3*(f-first)+j]=(pos.getComponent(face(f,0)/3,j)+pos.getComponent(face(f,1)/3,j)+pos.getComponent(face(f,2)/3,j))/3;
 function make(at:number,end:number):Node{
  const n:Node={at,end,lo:new Float64Array(3),hi:new Float64Array(3),a:null,b:null};
  if(end-at<=8)return n;
  const d=[0,1,2].map(k=>{
   let low=Infinity,hi=-Infinity;for(let i=at;i<end;i++){const x=centers[3*(order[i]-first)+k];low=min(low,x);hi=max(hi,x);}
   return hi-low;
  });const k=d.indexOf(max(...d));
  const sorted=order.slice(at,end).sort((a,b)=>centers[3*(a-first)+k]-centers[3*(b-first)+k]);
  for(let i=at;i<end;i++)order[i]=sorted[i-at];
  const middle=(at+end)>>1;n.a=make(at,middle);n.b=make(middle,end);return n;
 }
 const tree=make(0,order.length);
 function refit(n:Node){
  const {lo,hi,a,b}=n;
  if(a&&b){refit(a);refit(b);for(let k=0;k<3;k++){lo[k]=min(a.lo[k],b.lo[k]);hi[k]=max(a.hi[k],b.hi[k]);}return;}
  lo.fill(Infinity);hi.fill(-Infinity);
  for(let i=n.at;i<n.end;i++){
   const f=order[i];
   for(let c=0;c<3;c++){
    const p=face(f,c);
    for(let k=0;k<3;k++){const x=verts[p+k];lo[k]=min(lo[k],x);hi[k]=max(hi[k],x);}
   }
  }
 }
 const firstVert=face(first,0)/3;
 // Batch parts are contiguous, but the highest index isn't necessarily the final corner.
 let lastVert=firstVert;for(let i=first*3;i<last*3;i++)lastVert=max(lastVert,idx.getX(i));
 function update(){
  transform.multiplyMatrices(inverse,mesh.matrixWorld);
  for(let i=firstVert;i<=lastVert;i++){v.fromBufferAttribute(pos,i).applyMatrix4(transform);v.toArray(verts,i*3);}
  refit(tree);
 }
 return {mesh,verts,order,face,tree,update,label:mesh.name};
}

type Moving=ReturnType<typeof moving>;
const p=[new T.Vector3(),new T.Vector3(),new T.Vector3()],q=p.map(()=>new T.Vector3()),e=p.map(()=>new T.Vector3()),f=p.map(()=>new T.Vector3());
const nP=new T.Vector3(),nQ=new T.Vector3(),cross=new T.Vector3();
function sat(a:Moving,i:number,b:Moving,j:number,pad:number){
 for(let k=0;k<3;k++){p[k].fromArray(a.verts,a.face(i,k));q[k].fromArray(b.verts,b.face(j,k));}
 for(let k=0;k<3;k++){e[k].subVectors(p[(k+1)%3],p[k]);f[k].subVectors(q[(k+1)%3],q[k]);}
 nP.crossVectors(e[0],e[1]);nQ.crossVectors(f[0],f[1]);
 function separate(n:T.Vector3){
  const l=n.lengthSq();if(l<1e-18)return false;
  const a0=n.dot(p[0]),a1=n.dot(p[1]),a2=n.dot(p[2]),b0=n.dot(q[0]),b1=n.dot(q[1]),b2=n.dot(q[2]);
  return max(min(a0,a1,a2)-max(b0,b1,b2),min(b0,b1,b2)-max(a0,a1,a2))>pad*Math.sqrt(l)+1e-10;
 }
 if(separate(nP)||separate(nQ))return false;
 for(let x=0;x<3;x++)for(let y=0;y<3;y++)if(separate(cross.crossVectors(e[x],f[y])))return false;
 // Coplanar/tiny faces still need the in-plane edge normals.
 for(let x=0;x<3;x++)if(separate(cross.crossVectors(e[x],nP))||separate(cross.crossVectors(f[x],nQ)))return false;
 return true;
}
function find(a:Moving,b:Moving,pad:number,ignore?:(f:number,g:number)=>boolean){
 const stack:[Node,Node][]=[[a.tree,b.tree]];
 while(stack.length){
  const [ma,mb]=stack.pop()!;
  if([0,1,2].some(k=>ma.hi[k]+pad<mb.lo[k]||mb.hi[k]+pad<ma.lo[k]))continue;
  if(ma.a&&(!mb.a||ma.end-ma.at>=mb.end-mb.at)){
   stack.push([ma.a,mb],[ma.b!,mb]);continue;
  }
  if(mb.a){stack.push([ma,mb.a],[ma,mb.b!]);continue;}
  for(let i=ma.at;i<ma.end;i++)for(let j=mb.at;j<mb.end;j++){
   const f=a.order[i],g=b.order[j];
   if(sat(a,f,b,g,pad)&&!ignore?.(f,g))return {f,g,p:p[0].clone().add(p[1]).add(p[2]).multiplyScalar(1/3).toArray(),q:q[0].clone().add(q[1]).add(q[2]).multiplyScalar(1/3).toArray()};
  }
 }
 return null;
}
const egt=makeGreatEgret(),{root}=egt,scene=new T.Scene();scene.add(root);
root.position.set(61.80,-.2436119983486332,-1.98);root.rotation.y=2.57;root.updateMatrixWorld(true);
const takeoff=bindEgretLiftoff(egt);
const mesh=(n:string)=>root.getObjectByName(n) as T.Mesh;
// Wing and thigh are mounted inside the same opaque chest; hidden socket
// intersections are not a screen-space exception. For those only, require
// the full two triangles to sit safely inside both sides of the actual
// mantle cross section. Outside this buried interface run unmasked SAT.
const mantle=mesh('White mantle · tail to crown').geometry;
const pBody=mantle.getAttribute('position'),idBody=mantle.getIndex()!,bodyCells=new Map<string,number[]>();
const cell=(x:number)=>Math.floor(x/6);
for(let f=0;f<idBody.count;f+=3){
 const ends=[0,1,2].map(x=>idBody.getX(f+x)),ys=ends.map(x=>pBody.getY(x)),zs=ends.map(x=>pBody.getZ(x));
 if(max(...ys)>370)continue;
 for(let y=cell(min(...ys));y<=cell(max(...ys));y++)for(let z=cell(min(...zs));z<=cell(max(...zs));z++){
  const key=y+':'+z,list=bodyCells.get(key)??[];list.push(f);bodyCells.set(key,list);
 }
}
const bodyMargin=({x,y,z}:T.Vector3)=>{
 const list=bodyCells.get(cell(y)+':'+cell(z))??[];
 let lo=Infinity,hi=-Infinity;
 for(const f of list){
  const a=idBody.getX(f),b=idBody.getX(f+1),c=idBody.getX(f+2),
   u=pBody.getY(b)-pBody.getY(a),v=pBody.getZ(b)-pBody.getZ(a),
   w=pBody.getY(c)-pBody.getY(a),r=pBody.getZ(c)-pBody.getZ(a),
   dy=y-pBody.getY(a),dz=z-pBody.getZ(a),area=u*r-v*w;
  if(Math.abs(area)<1e-10)continue;
  const j=(dy*r-dz*w)/area,k=(u*dz-v*dy)/area;
  if(min(j,k,1-j-k)<-1e-8)continue;
  const hit=pBody.getX(a)*(1-j-k)+pBody.getX(b)*j+pBody.getX(c)*k;
  lo=min(lo,hit);hi=max(hi,hit);
 }
 return min(x-lo,hi-x);
};
const named=(n:string)=>root.children.filter(o=>o.name===n) as T.Mesh[];
const legs=[0,1].map(i=>{
 const s=i===0?'left':'right',part=(n:string)=>moving(named(n)[i]);
 const shank=174*32*2,toes=96*20*2*4,per=2*shank+toes,claws=18*16*2*4;
 return [
  {...part('Feathered tibia'),label:s+' feathered tibia'}, {...part('Hock'),label:s+' hock'},
  {...part('Toe base'),label:s+' ankle'},
  {...moving(mesh('Tarsus and four articulated toes on each foot'),i*per,i*per+shank),label:s+' upper shank'},
  {...moving(mesh('Tarsus and four articulated toes on each foot'),i*per+shank,i*per+shank*2),label:s+' tarsus'},
  {...moving(mesh('Tarsus and four articulated toes on each foot'),i*per+shank*2,(i+1)*per),label:s+' toes'},
  {...moving(mesh('Eight curved claw tips'),i*claws,(i+1)*claws),label:s+' claws'},
 ];
});
const outerBody=moving(mesh('White mantle · tail to crown'),0,8*16*136*2);
const folded=moving(mesh('Folded wings · scapulars / coverts / primaries'));
const wings:Moving[]=[];
for(const side of ['near','far']){
 const group=root.getObjectByName('Egret · '+side+' wing')!;
 group.traverse(o=>{if(o instanceof T.Mesh)wings.push({...moving(o),label:side+' '+o.name});});
}
const corrected=process.env.LEGS!=='original',ventral=process.env.VENTRAL==='1',settle=process.env.SETTLE==='1';
const cam=new T.PerspectiveCamera(44,16/9,.06,250),project=new T.Vector3(),jj=new T.Vector3();
const raster=(w:T.Vector3)=>{project.copy(w).project(cam);return [(project.x+1)*1280,(1-project.y)*720];};
const local=(world:number[])=>new T.Vector3().fromArray(world).applyMatrix4(inverse);
const bodyFailures=[] as any[],readability=[] as any[];
function legBodyRead(t:number,a:ReturnType<typeof takeoff.audits>){
 const c=reachCameraAt(t),r=reachRecoil(t);
 cam.position.set(...c.eye);cam.lookAt(...c.aim);cam.rotateX(r.pitch);cam.rotateZ(r.roll);cam.fov=c.fov;
 cam.updateMatrixWorld(true);cam.updateProjectionMatrix();
 const loaded=a.legs?.map(l=>{
  const hip=local(l.hip),hock=local(l.hock),ankle=local(l.ankle),tip=local(l.tip);
  const stops=[hip,hock,ankle,tip];
  const upper=hock.clone().sub(hip),lower=ankle.clone().sub(hock);
  const flex=upper.angleTo(lower)*180/Math.PI;
  const trailInclination=Math.atan2(hip.y-tip.y,hip.z-tip.z)*180/Math.PI;
  let exit:T.Vector3|undefined,left=0,entered=0,wasIn=bodyMargin(hip)>0,since=0;
  for(let i=1;i<stops.length;i++)for(let u=1;u<=96;u++){
   const q=jj.copy(stops[i-1]).lerp(stops[i],u/96);
   const isInside=bodyMargin(q)>0;
   if(wasIn&&!isInside){exit??=q.clone();since=i-1+u/96;left++;}
   if(!wasIn&&isInside)entered++;
   wasIn=isInside;
  }
  const ex=exit?raster(root.localToWorld(exit.clone())):null, h=raster(root.localToWorld(hock.clone())),to=raster(root.localToWorld(tip.clone()));
  const angle=ex?Math.atan2(to[1]-ex[1],to[0]-ex[0])*180/Math.PI:null;
  const thigh=ex?Math.atan2(h[1]-ex[1],h[0]-ex[0])*180/Math.PI:null;
  return {ex,h,to,angle,thigh,flex,trailInclination,left,entered,since,exit:exit?.toArray()};
 });
 return {t,legs:loaded};
}
const pad=+(process.env.PAD??'0'),bodyGap=+(process.env.BODY_GAP??'0'),fps=+(process.env.FPS??'60'),start=+(process.env.START??'278.68'),end=+(process.env.END??'281');
const key=[start,278.84,278.98,...takeoff.touches.map(q=>q.t),279.12,279.14,279.24,279.33,279.44,279.53,279.68,279.86,280.08,280.25,280.42,280.45,280.50,280.68,280.78,280.96,281].filter(x=>x>=start&&x<=end);
const frames=[...new Set([...Array.from({length:Math.floor((end-start)*fps)+1},(_,i)=>start+i/fps),...key,end])].sort((a,b)=>a-b);
const hits=[] as any[],loaded=[] as any[];
const tucked={trianglePairs:0,margin:Infinity};
const after=takeoff.touches.reduce((m,v)=>max(m,v.t),0);let minToe=Infinity;
const names=new Set<string>();
for(const t of frames){
 takeoff.pose(t,true,corrected,ventral,settle);inverse.copy(root.matrixWorld).invert();
 for(const l of legs.flat())l.update();
 const visible=wings.filter(({mesh})=>{let x:T.Object3D|null=mesh;while(x&&x!==root){if(!x.visible)return false;x=x.parent;}return true;});
 if(folded.mesh.visible)visible.push(folded);
 for(const w of visible){w.update();names.add(w.label);}
 for(const l of legs.flat())for(const w of visible){
  const socket=l.label.endsWith('feathered tibia')&&w.label.includes('Wing shoulder');
  const h=find(l,w,pad,socket?()=>{
   const inside=min(...p.map(bodyMargin),...q.map(bodyMargin));
   if(inside<.8+pad)return false;
   tucked.trianglePairs++;tucked.margin=min(tucked.margin,inside);return true;
  }:undefined);
  if(h)hits.push({t,a:l.label,b:w.label,...h});
 }
 for(const l of legs[0])for(const r of legs[1]){const h=find(l,r,pad);if(h)hits.push({t,a:l.label,b:r.label,...h});}
 if(t>=after){
  outerBody.update();
  for(const l of legs.flat()){
   // The upper feathered sleeve really joins the belly. A proximal
   // intersection there is a joint, not an independent leg through tail.
   const feather=l.label.endsWith('feathered tibia'),upper=l.label.endsWith('upper shank');
   // Test a real positive 3D distance for the distal leg (not its screen
   // gap). The mouth of the proximal feather socket must still join.
   const gap=t>=279.47&&!feather&&!upper?bodyGap:0;
   const h=find(l,outerBody,gap,feather||upper?(f,g)=>{
    const side=l.label.startsWith('left')?0:1;
    const u=feather?Math.floor(f/64)/42*.544:
     .39+Math.floor((f-side*(2*174*32*2+96*20*2*4))/64)/174*.61;
    const belly=1-Math.cos(((Math.floor((g%272)/2)+.5)/136-.5)*2*Math.PI);
    return u<.66&&(t<279.48||belly>1.15);
   }:undefined);
   if(h)bodyFailures.push({t,a:l.label,b:outerBody.label,...h});
  }
  const lines=legBodyRead(t,takeoff.audits());
  if(key.includes(t))readability.push(lines);
  if(lines.legs?.some(l=>l.entered||l.left!==1))bodyFailures.push({t,a:'midline reentry',...lines});
 }
 if(t>=after+.010){
  for(const l of legs.flat().filter(x=>/toes|claws/.test(x.label))){
   // Use every emitted toe vertex rather than only the middle tip or ankle.
   for(let k=0;k<l.verts.length;k+=3){
    v.fromArray(l.verts,k);
    if(v.y===0&&v.x===0&&v.z===0)continue; // unused vertex from other batch partition
    minToe=min(minToe,v.applyMatrix4(root.matrixWorld).y);
   }
  }
 }
 if(key.includes(t)){
  const m=takeoff.audits(),local=(a:number[])=>new T.Vector3().fromArray(a).applyMatrix4(inverse).toArray().map(x=>+x.toFixed(2));
  loaded.push({t,legs:m.legs?.map(l=>({hip:local(l.hip),hock:local(l.hock),ankle:local(l.ankle),tip:local(l.tip)}))});
 }
}
const groups=hits.reduce((o,h)=>{
 const key=h.a+' :: '+h.b;const x=o[key]??{hits:0,start:h.t,end:h.t};
 x.end=h.t;x.hits++;o[key]=x;return o;
},{} as Record<string,{hits:number,start:number,end:number}>);
const airborne=hits.filter(h=>h.t>=after),prep=hits.filter(h=>h.t<after);
console.log(JSON.stringify({corrected,ventral,settle,bodyGap,bodyFailures,readability,pad,fps,n:frames.length,minToe,tucked,prep:prep.length,airborne:airborne.length,triangles:{wing:wings.reduce((x,w)=>x+w.order.length,0),folded:folded.order.length,legs:legs.flat().reduce((x,l)=>x+l.order.length,0)},wingPatchesSeen:[...names], groups,hits,loaded,touches:takeoff.touches}));
if((airborne.length||(ventral&&bodyFailures.length))&&!process.env.OBSERVE)process.exitCode=1;
