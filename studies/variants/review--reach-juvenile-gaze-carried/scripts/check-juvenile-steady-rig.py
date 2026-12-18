"""Film-clock 60 Hz A/B; measure gaze jitter, not a device frame-rate claim."""
import json,os,subprocess,math
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
program="""
import * as T from 'three';
import {makeExpandedTerrain} from './src/reach/terrain';
import {frameReachCast} from './src/reach/sequence-cast';
import {adultLegSolver} from './src/feature/adult-foot-contact';
import {reachCameraAt,reachRecoil} from './src/reach/route';
const stage=new T.Scene(),land=makeExpandedTerrain(stage,{detail:'art'});
let steady=false;
const cast=frameReachCast(stage,land.groundY,land.footingY,true,undefined,
 {waiting:true,shoal:true,heart:true,hook:true,juvenile:true,juvenileReference:true,
  juvenileLegCoupling:true,get juvenileSteadyHead(){return steady}});
const young=cast.sites[4],legs=adultLegSolver(young).legs;
const cam=new T.PerspectiveCamera(38,16/9,.05,120);
const v=()=>new T.Vector3();
function project(p){
 const u=p.clone().project(cam);
 return [(u.x+1)*1280,(1-u.y)*720];
}
function take(t,b){
 steady=b;
 const c=reachCameraAt(t),motion=reachRecoil(t);
 cam.position.set(...c.eye);cam.lookAt(v().set(...c.aim));cam.rotateX(motion.pitch);cam.rotateZ(motion.roll);
 cam.fov=c.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld();
 cast.pose(t);young.root.updateMatrixWorld(true);
 const torso=young.head.parent.children[0];
 const bones=[...young.root.matrixWorld.elements,...torso.matrixWorld.elements,...torso.children[0].matrixWorld.elements,
 ...legs.flatMap(l=>[l.upper,l.shin,l.ankle,l.foot,...l.foot.children].flatMap(o=>[...o.matrixWorld.elements]))];
 const h=young.head.getWorldPosition(v()),q=young.billWorld();
 const socket=young.head.children.find(o=>o.position.x===.187&&o.position.y===.039);
 const eye=socket.getWorldPosition(v());
 return {bones,skull:h.toArray(),bill:q.toArray(),eyeXY:project(eye),billXY:project(q),
  direction:q.clone().sub(h).normalize().toArray()};
}
const diff=(a,b)=>Math.max(...a.map((x,i)=>Math.abs(x-b[i])));
const rows=[];let mechanics=0;
for(let i=0;i<=672;i++){
 const t=233.44+i/60,a=take(t,false),b=take(t,true);
 mechanics=Math.max(mechanics,diff(a.bones,b.bones));
 delete a.bones;delete b.bones;
 rows.push({t,a,b});
}
const seams=[];
for(const t of [52.1,174.9,193.43,231.95,254.2,278.6]){
 const a=take(t,false),b=take(t,true);
 seams.push([t,Math.max(diff(a.bones,b.bones),diff(a.skull,b.skull),diff(a.bill,b.bill))]);
}
const a=take(238.42,true);take(244.5,false);take(193.43,true);const b=take(238.42,true);
window.compare={rows,mechanics,seams,seek:Math.max(diff(a.skull,b.skull),diff(a.bill,b.bill),diff(a.bones,b.bones))};
"""
js=subprocess.run([root/'node_modules/.bin/esbuild','--bundle','--loader=ts','--minify','--format=iife'],
 input=program.encode(),cwd=root,check=True,capture_output=True).stdout.decode()
with sync_playwright() as w:
 binary=os.getenv('CHROMIUM_PATH',str(root.parent/'.render-tools/runtime/chromium'))
 b=w.chromium.launch(executable_path=binary,args=['--disable-dev-shm-usage','--disable-gpu'])
 p=b.new_page(offline=True)
 p.add_script_tag(content=js);r=p.evaluate('()=>window.compare');b.close()
rows=r['rows']
# Residual from a 200 ms local straight track. Reject constant velocity
# (including a pan); do not claim to remove all slow camera curvature.
def rms(key,side,delta=6):
 a=[x[side][key] for x in rows]
 values=[sum((q-(l+h)/2)**2 for l,q,h in zip(a[i-delta],a[i],a[i+delta]))
  for i in range(delta,len(a)-delta)]
 return (sum(values)/len(values))**.5
r['rms']={k:[rms(k,x) for x in 'ab'] for k in ['skull','bill','eyeXY','billXY','direction']}
def pitch_at(t,side):
 return math.degrees(math.asin(min(rows,key=lambda x:abs(x['t']-t))[side]['direction'][1]))
r['inspectionDegrees']={side:pitch_at(238.63,side)-pitch_at(240.23,side) for side in 'ab'}
r['levelPitchRange']={}
for side in 'ab':
 levels=[math.degrees(math.asin(x[side]['direction'][1])) for x in rows if 238.20<=x['t']<=238.94]
 r['levelPitchRange'][side]=max(levels)-min(levels)
(root/'artifacts/steady-rig.json').write_text(json.dumps(r,indent=2))
print(json.dumps({k:v for k,v in r.items() if k!='rows'},indent=2))
assert len(rows)==673 and r['mechanics']==r['seek']==0 and all(x==0 for t,x in r['seams'])
for k in ['skull','bill','eyeXY','billXY']:
 old,new=r['rms'][k]
 assert 0<new<.56*old,(k,old,new)
assert r['rms']['direction'][1]<r['rms']['direction'][0]
assert 2.5<r['inspectionDegrees']['b']<3.5
assert 0<r['levelPitchRange']['b']<.15*r['levelPitchRange']['a']
