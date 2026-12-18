"""Exact 60 Hz comparison of the marked shot with A eye/contact/scale locks."""
import json,os,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
program="""
import * as T from 'three';
import {makeExpandedTerrain} from './src/reach/terrain';
import {frameReachCast} from './src/reach/sequence-cast';
import {adultLegSolver} from './src/feature/adult-foot-contact';
import {reachCameraAt,reachRecoil} from './src/reach/route';
import {JUVENILE_SHOULDER as S} from './src/reach/juvenile-reference-walk';
const scene=new T.Scene(),land=makeExpandedTerrain(scene,{detail:'art'});
let B=false;
const cast=frameReachCast(scene,land.groundY,land.footingY,true,undefined,
 {waiting:true,shoal:true,heart:true,hook:true,juvenile:true,juvenileReference:true,juvenileLegCoupling:true,juvenileSteadyHead:true,
  get juvenileShoulder(){return B;}});
const young=cast.sites[4],legs=adultLegSolver(young).legs,ground=young.head.parent;
const posture=ground.children[0],coat=ground.children.find(o=>o.name==='Continuous folded throat, crown, back & wedge');
const cam=new T.PerspectiveCamera(38,16/9,.05,120),v=()=>new T.Vector3(),tmp=v();
function project(p){
 const u=p.clone().project(cam);
 return [(u.x+1)*1280,(1-u.y)*720];
}
function draw(t,b){
 B=b;
 const c=reachCameraAt(t),motion=reachRecoil(t);
 cam.position.set(...c.eye);cam.lookAt(v().set(...c.aim));cam.rotateX(motion.pitch);cam.rotateZ(motion.roll);
 cam.fov=c.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();
 cast.pose(t);
 young.root.updateMatrixWorld(true);
 const h=young.head.getWorldPosition(v()),q=young.billWorld();
 const pos=coat.geometry.attributes.position;
 const dorsal=k=>v().fromBufferAttribute(pos,k*5*89+44).applyMatrix4(coat.matrixWorld);
 // Read actual mantle vertex positions, not the spine input pitch.
 const tail=dorsal(2),shoulder=dorsal(10),front=project(shoulder),back=project(tail);
 const degree=Math.atan2(back[1]-front[1],Math.abs(front[0]-back[0]))*(180/Math.PI);
 const feet=[],toe=[];
 let hock=0,bone=0;
 for(const l of legs){
  const {upper,shin,ankle,foot}=l;
  feet.push(...[foot,...foot.children].flatMap(o=>o.matrixWorld.elements));
  toe.push([...foot.matrixWorld.elements,...foot.children.flatMap(o=>o.matrixWorld.elements)]);
  hock=Math.max(hock,tmp.set(0,1,0).applyMatrix4(shin.matrix).distanceTo(ankle.position));
  bone=Math.max(bone,Math.abs(upper.scale.y-.339),Math.abs(shin.scale.y-.329));
 }
 let bellyMin=1e9,napeAdvance=1e9;
 if(t>=S.lead&&t<=S.release){
  // The bad fold was a U-turn in the dorsal rail at the first bridge
  // rib. Measure the continuous five substeps per rib, not just nodes.
  for(let j=9*5+1;j<=17*5;j++){
   napeAdvance=Math.min(napeAdvance,pos.getZ(j*89+44)-pos.getZ((j-1)*89+44));
  }
  // Half the axial rows, a quarter of the circular samples. Scan all
  // belly-facing vertices under the wing and neck on each tested frame.
  for(let i=0;i<15*5;i+=2)for(let j=0;j<89;j+=4){
   tmp.fromBufferAttribute(pos,i*89+j).applyMatrix4(coat.matrixWorld);
   const u=land.footingY(tmp.x,tmp.z);
   if(Number.isFinite(u))bellyMin=Math.min(bellyMin,tmp.y-u);
  }
 }
 const adults=cast.sites.slice(0,4).flatMap(o=>{o.root.updateMatrixWorld(true);return o.head.matrixWorld.elements});
 return {fixed:[...young.root.matrixWorld.elements,...young.head.matrixWorld.elements,...feet,...adults],
  torso:posture.matrixWorld.elements.slice(),toe,
  hip:legs.map(l=>l.upper.localToWorld(v().set(0,1,0)).toArray()),hock,bone,bellyMin,napeAdvance,
  degree,back,front,tail:tail.toArray(),shoulder:shoulder.toArray(),eye:project(h),bill:project(q)};
}
const diff=(a,b)=>Math.max(...a.map((x,i)=>Math.abs(x-b[i])));
const rows=[];let maxFixed=0,locked=0,old;
for(let i=0;i<=Math.ceil((239.16-234.75)*60);i++){
 const t=234.75+i/60,a=draw(t,false),b=draw(t,true);
 maxFixed=Math.max(maxFixed,diff(a.fixed,b.fixed));
 if(old&&b.toe.some((toe,i)=>diff(toe,old.toe[i])<1e-9))locked++;
 old=structuredClone(b);
 delete a.fixed;delete b.fixed;delete a.toe;delete b.toe;
 rows.push({t,a,b});
}
const seams=[];
for(const t of [52.1,174.9,193.43,231.95,233.44,S.lead,S.release,240.23,254.2,278.6]){
 const a=draw(t,false),b=draw(t,true);
 seams.push([t,Math.max(diff(a.fixed,b.fixed),diff(a.torso,b.torso),...a.hip.map((r,i)=>diff(r,b.hip[i])))]);
}
const a=draw(S.mark,true);draw(244.5,false);draw(193.43,true);const b=draw(S.mark,true);
window.report={rows,anchor:{a:draw(S.mark,false),b},maxFixed,locked,seams,
 seek:Math.max(diff(a.fixed,b.fixed),diff(a.torso,b.torso),...a.hip.map((r,i)=>diff(r,b.hip[i])))};
"""
js=subprocess.run([root/'node_modules/.bin/esbuild','--bundle','--loader=ts','--minify','--format=iife'],
 input=program.encode(),cwd=root,check=True,capture_output=True).stdout.decode()
with sync_playwright() as w:
 binary=os.getenv('CHROMIUM_PATH',str(root.parent/'.render-tools/runtime/chromium'))
 b=w.chromium.launch(executable_path=binary,args=['--disable-dev-shm-usage','--disable-gpu'])
 p=b.new_page(offline=True);p.add_script_tag(content=js);r=p.evaluate('()=>window.report');b.close()
def model(t):
 return min(r['rows'],key=lambda x:abs(x['t']-t))
marks=[234.75,235.14,235.36,235.92,236.19,236.45,236.90,237.25,237.75,238.25,238.6]
for t in marks:
 x=model(t)
 print('phase',round(x['t'],3),*[round(x[s]['degree'],2) for s in 'ab'],
  *(round(x['b'][k][1]-x['a'][k][1],3) for k in ['tail','shoulder']),
  round(x['b']['bellyMin'],3))
for s,d in r['anchor'].items():
 print(s,'236.19',round(d['degree'],3),d['eye'],d['tail'],d['shoulder'])
print({k:v for k,v in r.items() if k not in ['rows','anchor']})
(root/'artifacts/shoulder-rig.json').write_text(json.dumps(r,indent=2))
assert r['maxFixed']==r['seek']==0 and r['locked']==len(r['rows'])-1
assert all(m==0 for _,m in r['seams'])
assert all(x['b']['hock']<1e-8 and x['b']['bone']<1e-8 for x in r['rows'])
assert min(x['b']['bellyMin'] for x in r['rows'])>.1
assert min(x['b']['napeAdvance'] for x in r['rows'])>.0005
a,b=r['anchor']['a'],r['anchor']['b']
assert 12<a['degree']-b['degree']<27 and .19<b['tail'][1]-a['tail'][1]<.45
assert 12<model(237.08)['a']['degree']-model(237.08)['b']['degree']
assert 0<model(237.75)['a']['degree']-model(237.75)['b']['degree']<16
