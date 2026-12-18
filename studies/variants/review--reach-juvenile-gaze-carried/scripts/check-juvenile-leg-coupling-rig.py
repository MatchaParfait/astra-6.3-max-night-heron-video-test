"""Compare the original and repaired skins on the same solved steps and terrain."""
from pathlib import Path
import json,os,subprocess
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
program="""
import * as T from 'three';
import {makeExpandedTerrain} from './src/reach/terrain';
import {frameReachCast} from './src/reach/sequence-cast';
import {adultLegSolver} from './src/feature/adult-foot-contact';
import {reachCameraAt} from './src/reach/route';
let patched=false;
const scene=new T.Scene(),land=makeExpandedTerrain(scene,{detail:'art'});
const cast=frameReachCast(scene,land.groundY,land.footingY,true,undefined,
 {waiting:true,shoal:true,heart:true,hook:true,juvenile:true,juvenileReference:true,
 juvenileGazeCarried:__CARRIED__,juvenileShoulder:__SHOULDER__,juvenileSteadyHead:__STEADY__,get juvenileLegCoupling(){return patched;}});
const h=cast.sites[4],ground=h.head.parent,feet=adultLegSolver(h).legs;
const coat=ground.children.find(o=>o.name==='Continuous folded throat, crown, back & wedge');
const belly=new T.Mesh(coat.geometry,new T.MeshBasicMaterial({side:T.DoubleSide}));
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,1,0),.001,3);
const v=()=>new T.Vector3();
const pt=v();
const report={samples:0,protected:[],mechanicsDelta:0,adultDelta:0,minFloor:Infinity,
 minSocketBySide:[Infinity,Infinity],maxOldExposed:0,maxHockError:0,sequence:[],reversedSide:[],gaps:[],meshEdges:[]};
const diff=(a,b)=>Math.max(...a.map((x,i)=>Math.abs(x-b[i])));
const skin=i=>ground.children.find(o=>o.name==='Juvenile '+(i===0?'left':'right')+' continuous ventral leg skin');
function pose(t,newSkin){
 patched=newSkin;cast.pose(t);
 for(const rig of cast.sites)rig.root.updateMatrixWorld(true);
 const location=[...h.root.matrixWorld.elements,...h.head.matrixWorld.elements];
 const bones=[...location,...feet.flatMap(l=>[l.upper,l.shin,l.ankle,l.foot,...l.foot.children].flatMap(o=>[...o.matrixWorld.elements]))];
 const adults=cast.sites.slice(0,4).flatMap(o=>[...o.root.matrixWorld.elements,...o.head.matrixWorld.elements]);
 return {bones,adults,head:h.head.getWorldPosition(v()),toe:feet.map(f=>f.foot.getWorldPosition(v()).toArray())};
}
function inside(q){
 ray.ray.origin.set(q.x,-.55,q.z);
 const hits=ray.intersectObject(belly);
 return hits.length>1?Math.min(q.y-hits[0].point.y,hits.at(-1).point.y-q.y):-1;
}
const stamps=new Set([237.81,237.92,238.03,238.14,238.25,238.36,238.42,238.47,238.58,239.70,240.23,
 243.84,243.95,244.06,244.17,244.28,244.39,244.50,247.80,249.42,250.42,251.45]);
if(__SHOULDER__)for(let i=0;i<=40;i++)stamps.add(234.78+i*.101);
for(let j=0;j<=93;j++)stamps.add(233.30+j*.194);
for(const t of [...stamps].sort((a,b)=>a-b)){
 const a=pose(t,false);
 const camSide=ground.worldToLocal(new T.Vector3(...reachCameraAt(t).eye)).x;
 const b=pose(t,true);
 report.samples++;report.mechanicsDelta=Math.max(report.mechanicsDelta,diff(a.bones,b.bones));
 report.adultDelta=Math.max(report.adultDelta,diff(a.adults,b.adults));
 belly.geometry.computeBoundingSphere();
 const each=[];
 for(let i=0;i<2;i++){
  const {upper,shin,ankle}=feet[i],coupled=skin(i),pos=coupled.geometry.attributes.position;
  if(!coupled.visible||upper.visible||shin.visible||ankle.visible)throw Error('Double exposed leg skin');
  const old=upper.geometry.attributes.position;
  let before=Infinity,min=Infinity,toTerrain=Infinity;
  for(let k=old.count-17;k<old.count;k++)before=Math.min(before,inside(pt.fromBufferAttribute(old,k).applyMatrix4(upper.matrix)));
  // Proximal two full rings and their cap are strictly inside the true
  // feather envelope in both body-facing directions.
  for(let k=pos.count-50;k<pos.count;k++)if(k!==pos.count-2)min=Math.min(min,inside(pt.fromBufferAttribute(pos,k)));
  for(let k=0;k<pos.count;k++){
   pt.fromBufferAttribute(pos,k).applyMatrix4(coupled.matrixWorld);
   const floor=land.footingY(pt.x,pt.z);
   if(Number.isFinite(floor))toTerrain=Math.min(toTerrain,pt.y-floor);
  }
  if(toTerrain<0||min<0)report.gaps.push({t,i,toTerrain,min});
  report.minFloor=Math.min(report.minFloor,toTerrain);
  report.minSocketBySide[i]=Math.min(report.minSocketBySide[i],min);
  report.maxOldExposed=Math.max(report.maxOldExposed,-before);
  report.maxHockError=Math.max(report.maxHockError,v().set(0,1,0).applyMatrix4(shin.matrix).distanceTo(ankle.position));
  each.push({minimumSocket:min,legacyRim:before,toTerrain});
  if(jointTopology(coupled.geometry.index.array)&&report.meshEdges.length<2)report.meshEdges.push([pos.count,coupled.geometry.index.count]);
 }
 if(camSide<0)report.reversedSide.push(t);
 report.sequence.push({t,cameraSide:camSide,legs:each});
}
function jointTopology(idx){
 const edges=new Map();
 for(let j=0;j<idx.length;j+=3)for(let k=0;k<3;k++){
  const a=idx[j+k],b=idx[j+(k+1)%3],name=Math.min(a,b)+':'+Math.max(a,b);
  edges.set(name,(edges.get(name)??0)+(a<b?1:-1));
 }
 if([...edges.values()].some(x=>x!==0))throw Error('Open or mismatched skin edge');
 return true;
}
for(const t of [52.10,88.76,174.20,193.43,210.7,231.95,254.20,256.24,279.2]){
 const a=pose(t,false),b=pose(t,true);
 if(skin(0).visible||skin(1).visible)throw Error('Skin escaped the isolated shot');
 report.protected.push([t,diff(a.bones,b.bones),diff(a.adults,b.adults)]);
}
const a=pose(238.42,true);pose(251.3,false);pose(193.43,true);const b=pose(238.42,true);
report.seek=diff(a.bones,b.bones);
window.report=report;
"""
carried=os.getenv('CARRIED_CHECK')=='1'
shoulder=carried or os.getenv('SHOULDER_CHECK')=='1'
program=program.replace('__CARRIED__','true' if carried else 'false')
steady=shoulder or os.getenv('STEADY_CHECK')=='1'
program=program.replace('__SHOULDER__','true' if shoulder else 'false')
program=program.replace('__STEADY__','true' if steady else 'false')
js=subprocess.run([root/'node_modules/.bin/esbuild','--bundle','--loader=ts','--minify','--format=iife'],
 input=program.encode(),cwd=root,check=True,capture_output=True).stdout.decode()
with sync_playwright() as w:
 binary=os.getenv('CHROMIUM_PATH',str(root.parent/'.render-tools/runtime/chromium'))
 b=w.chromium.launch(executable_path=binary,args=['--disable-gpu','--disable-dev-shm-usage'])
 p=b.new_page(offline=True);p.set_default_timeout(180000)
 p.add_script_tag(content=js);r=p.evaluate('()=>window.report')
 b.close()
(root/'artifacts'/('gaze-carried-coupling-rig.json' if carried else 'shoulder-coupling-rig.json' if shoulder else 'steady-coupling-rig.json' if steady else 'leg-coupling-rig.json')).write_text(json.dumps(r,indent=2))
print(json.dumps({k:v for k,v in r.items() if k!='sequence'},indent=2))
assert r['samples']>=100 and r['maxOldExposed']>.06 and len(r['meshEdges'])==2
assert r['minFloor']>=0 and min(r['minSocketBySide'])>.023 and len(r['reversedSide'])>3
assert r['maxHockError']<1e-7 and r['mechanicsDelta']==r['adultDelta']==r['seek']==0
assert all(a==b==0 for _,a,b in r['protected'])
