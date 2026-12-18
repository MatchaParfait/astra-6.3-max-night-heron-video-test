"""Actual river rig, exact film-clock samples, no GPU playback benchmark."""
from pathlib import Path
import json,os,subprocess
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
program="""
import * as T from 'three';
import {makeExpandedTerrain} from './src/reach/terrain';
import {frameReachCast} from './src/reach/sequence-cast';
import {adultLegSolver} from './src/feature/adult-foot-contact';
import {JUVENILE_FORWARD as C} from './src/reach/juvenile-forward';
let revised=false;
const stage=new T.Scene(),land=makeExpandedTerrain(stage,{detail:'art'});
const cast=frameReachCast(stage,land.groundY,land.footingY,true,undefined,
 {waiting:true,shoal:true,heart:true,hook:true,juvenile:true,get juvenileReference(){return revised}});
const young=cast.sites[4],legs=adultLegSolver(young).legs;
const v=()=>new T.Vector3(),probe=v();
function sample(t,b){
 revised=b;cast.pose(t);
 for(const o of cast.sites)o.root.updateMatrixWorld(true);
 const trunk=young.head.parent.children[0],root=young.root.getWorldPosition(v()),q=[];
 const forward=v().set(Math.sin(young.root.rotation.y),0,Math.cos(young.root.rotation.y));
 const geometry=[...trunk.matrixWorld.elements];
 for(const {upper,shin,ankle,foot} of legs){
  const toe=foot.getWorldPosition(v()),hip=upper.localToWorld(v().set(0,1,0));
  q.push({toe,hip,mesh:[...foot.matrixWorld.elements,...foot.children.flatMap(d=>[...d.matrixWorld.elements])],
    upper:upper.scale.y,shin:shin.scale.y});
  for(const p of [upper,shin,ankle,foot,...foot.children])geometry.push(...p.matrixWorld.elements);
 }
 return {root,forward,pitch:trunk.rotation.x,bill:young.billWorld(),head:young.head.getWorldPosition(v()),
  gaze:young.head.rotation.x,legs:q,geometry,
  adults:cast.sites.slice(0,4).flatMap(o=>[...o.root.matrixWorld.elements,...o.head.matrixWorld.elements])};
}
const diff=(a,b)=>Math.max(...a.map((x,i)=>Math.abs(x-b[i])));
const r={core:0,stable:0,lengths:0,checked:0,maxRootDelta:0,maxOtherDelta:0,minFlight:1e9,
 minPlant:1e9,gaps:[],minForward:1e9,maxForward:0,maxExtraForward:0,leanMin:1e9,leanMax:0,hipAhead:0,
 seams:[],protected:[],near:[],landed:[],passed:[]};
const start=Math.ceil(C.enter*60)/60,seen=new Set();
let prev;
const measured=[null,null];
for(let i=0;i<=Math.floor((C.exit-start)*60);i++){
 const t=start+i/60,a=sample(t,false),b=sample(t,true);
 r.maxRootDelta=Math.max(r.maxRootDelta,a.root.distanceTo(b.root));
 r.maxOtherDelta=Math.max(r.maxOtherDelta,diff(a.adults,b.adults));
 const fixed=b.legs.map((l,k)=>!!prev&&diff(l.mesh,prev.b.legs[k].mesh)<1e-8);
 if(t>=C.full&&t<=C.relax){
  r.core++;
  if(fixed.some(Boolean))r.stable++;
  if(b.legs.every(l=>Math.abs(l.upper-.339)<1e-8&&Math.abs(l.shin-.329)<1e-8))r.lengths++;
  const inc=(b.pitch-a.pitch)*180/Math.PI;
  r.leanMin=Math.min(r.leanMin,inc);r.leanMax=Math.max(r.leanMax,inc);
  if(prev){
   const dir=a.root.clone().sub(prev.a.root).setY(0).normalize();
   const advance=b.root.clone().sub(prev.b.root).dot(dir)*60;
   r.minForward=Math.min(r.minForward,advance);r.maxForward=Math.max(r.maxForward,advance);
   r.maxExtraForward=Math.max(r.maxExtraForward,advance-a.root.clone().sub(prev.a.root).dot(dir)*60);
   r.hipAhead=Math.max(r.hipAhead,b.legs[0].hip.clone().sub(a.legs[0].hip).dot(dir));
  }
  for(let k=0;k<2;k++){
   const step=b.legs[k],lead=step.toe.clone().sub(step.hip).dot(b.forward);
   if(fixed[k]&&prev&&!prev.fixed[k]){
    measured[k]={t,lead};
    r.landed.push([t,k,lead]);
   }
   if(!fixed[k])measured[k]=null;
   if(measured[k]&&lead<-.008&&measured[k].lead>.045){
    r.passed.push([measured[k].t,t,k,measured[k].lead,lead]);measured[k]=null;
   }
   const key=k+':'+b.legs[k].toe.toArray().map(x=>x.toFixed(7)).join(',');
   const stance=fixed[k]&&!seen.has(key);
   if(stance)seen.add(key);
   if(!stance&&(fixed[k]||i%7))continue;
   let minimum=Infinity;
   for(const o of legs[k].foot.children){
    const data=o.geometry.getAttribute('position');
    for(let l=0;l<data.count;l++){
     const pt=probe.fromBufferAttribute(data,l).applyMatrix4(o.matrixWorld);
     const y=land.footingY(pt.x,pt.z);
     if(Number.isFinite(y))minimum=Math.min(minimum,pt.y-y);
    }
   }
   r.checked++;
   if(stance)r.minPlant=Math.min(r.minPlant,minimum);
   else r.minFlight=Math.min(r.minFlight,minimum);
   if(minimum<0)r.gaps.push([t,k,minimum]);
  }
 }
 if(i%36===0)r.near.push([t,a.pitch,b.pitch,a.gaze,b.gaze,b.head.toArray()]);
 prev={a,b,fixed};
}
for(const t of [C.enter,C.exit]){
 const a=sample(t,false),b=sample(t,true),u=sample(t-.001,false),z=sample(t+.001,false),
 s=sample(t-.001,true),w=sample(t+.001,true);
 r.seams.push({t,root:a.root.distanceTo(b.root),head:a.head.distanceTo(b.head),bones:diff(a.geometry,b.geometry),
  rootSpeed:z.root.clone().sub(u.root).sub(w.root.clone().sub(s.root)).length()*500,
  footSpeed:Math.max(...[0,1].map(k=>
   z.legs[k].toe.clone().sub(u.legs[k].toe).sub(w.legs[k].toe.clone().sub(s.legs[k].toe)).length()*500))});
}
for(const t of [22.28,52.10,88.76,124.62,173.72,191.45,193.43,201.00,217.0,230.25,256.8,278.34]){
 const a=sample(t,false),b=sample(t,true);
 r.protected.push([t,Math.max(a.head.distanceTo(b.head),a.bill.distanceTo(b.bill),
  diff(a.adults,b.adults),diff(a.geometry,b.geometry))]);
}
const a=sample(240,true);
sample(193.43,true);sample(257,true);sample(240,false);
const b=sample(240,true);
r.seek=diff(a.geometry,b.geometry)+a.head.distanceTo(b.head);
window.report=r;
"""
js=subprocess.run([root/'node_modules/.bin/esbuild','--bundle','--loader=ts','--minify','--format=iife'],
 input=program.encode(),cwd=root,check=True,capture_output=True).stdout.decode()
with sync_playwright() as w:
 binary=os.getenv('CHROMIUM_PATH',str(root.parent/'.render-tools/runtime/chromium'))
 b=w.chromium.launch(executable_path=binary,args=['--disable-gpu','--disable-dev-shm-usage'])
 p=b.new_page(offline=True);p.set_default_timeout(180000)
 p.add_script_tag(content=js);r=p.evaluate('()=>window.report')
 b.close()
(root/'artifacts/reference-walk-rig.json').write_text(json.dumps(r,indent=2))
print(json.dumps({k:v for k,v in r.items() if k not in ['near','landed','passed']},indent=2))
assert r['core']>=1000 and r['stable']==r['lengths']==r['core']
print('landed:',len(r['landed']),'hips passed:',len(r['passed']))
assert 2.0<r['leanMin']<6.3 and 8.3<r['leanMax']<12.7 and r['leanMax']-r['leanMin']>5
assert r['hipAhead']>.024 and r['minForward']>.135 and len(r['passed'])>=10
assert r['maxExtraForward']<.19
assert r['minPlant']>=0 and r['minFlight']>=0
assert all(x['root']==x['head']==x['bones']==0 for x in r['seams'])
assert all(x['rootSpeed']<.002 and x['footSpeed']<.005 for x in r['seams'])
assert max(r['maxOtherDelta'],r['seek'],*[d for _,d in r['protected']])<1e-8
