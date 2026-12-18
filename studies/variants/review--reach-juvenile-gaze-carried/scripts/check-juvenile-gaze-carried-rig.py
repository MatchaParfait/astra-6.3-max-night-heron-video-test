"""Rig-space tests: the loaded shoulder carries the gaze instead of sliding below it."""
import json,os,subprocess,math
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
program="""
import * as T from 'three';
import {makeExpandedTerrain} from './src/reach/terrain';
import {frameReachCast} from './src/reach/sequence-cast';
import {adultLegSolver} from './src/feature/adult-foot-contact';
import {JUVENILE_SHOULDER as S} from './src/reach/juvenile-reference-walk';
let mode='a';
const stage=new T.Scene(),land=makeExpandedTerrain(stage,{detail:'art'});
const cast=frameReachCast(stage,land.groundY,land.footingY,true,undefined,
 {waiting:true,shoal:true,heart:true,hook:true,juvenile:true,juvenileReference:true,juvenileLegCoupling:true,
  juvenileSteadyHead:true,get juvenileShoulder(){return mode!=='base';},get juvenileGazeCarried(){return mode==='b';}});
const bird=cast.sites[4],legs=adultLegSolver(bird).legs,ground=bird.head.parent;
const shoulder=ground.children[0];
const coat=ground.children.find(o=>o.name==='Continuous folded throat, crown, back & wedge');
const eyeRig=bird.head.children.find(o=>o.position.x===.187&&o.position.y===.039);
const v=()=>new T.Vector3(),tmp=v();
function sample(t,variant){
 mode=variant;cast.pose(t);
 for(const h of cast.sites)h.root.updateMatrixWorld(true);
 const eye=eyeRig.getWorldPosition(v()),bill=bird.billWorld(),skull=bird.head.getWorldPosition(v());
 const inverse=shoulder.matrixWorld.clone().invert();
 const relative=p=>p.clone().applyMatrix4(inverse).toArray();
 const bonePose=legs.flatMap(l=>[l.upper,l.shin,l.ankle,l.foot,...l.foot.children].flatMap(o=>o.matrixWorld.elements));
 const support=legs.map(l=>[l.foot,...l.foot.children].flatMap(p=>p.matrixWorld.elements));
 const fix=[...bird.root.matrixWorld.elements,...shoulder.matrixWorld.elements,...bonePose,
  ...cast.sites.slice(0,4).flatMap(o=>o.head.matrixWorld.elements)];
 const pos=coat.geometry.attributes.position;
 let minimumNape=Infinity,minimumBelly=Infinity;
 if(t>=S.lead&&t<=S.release&&variant!=='base'){
  for(let j=9*5+1;j<=17*5;j++){
   minimumNape=Math.min(minimumNape,pos.getZ(j*89+44)-pos.getZ((j-1)*89+44));
  }
  for(let i=0;i<15*5;i+=2)for(let j=0;j<89;j+=4){
   tmp.fromBufferAttribute(pos,i*89+j).applyMatrix4(coat.matrixWorld);
   const y=land.footingY(tmp.x,tmp.z);if(Number.isFinite(y))minimumBelly=Math.min(minimumBelly,tmp.y-y);
  }
 }
 return {eye:eye.toArray(),bill:bill.toArray(),skull:skull.toArray(),
   eyeLocal:relative(eye),billLocal:relative(bill),skullLocal:relative(skull),
   direction:bill.clone().sub(skull).normalize().toArray(),
   billClearance:bill.y-land.footingY(bill.x,bill.z),minimumNape,minimumBelly,fix,support,
   hock:Math.max(...legs.map(l=>tmp.set(0,1,0).applyMatrix4(l.shin.matrix).distanceTo(l.ankle.position)))};
}
const diff=(a,b)=>Math.max(...a.map((x,i)=>Math.abs(x-b[i])));
const rows=[];
let fixed=0,tracks=0,locked=0,old;
for(let i=0;i<=Math.ceil((239.16-234.75)*60);i++){
 const t=234.75+i/60,a=sample(t,'a'),b=sample(t,'b'),base=sample(t,'base');
 fixed=Math.max(fixed,diff(a.fix,b.fix));
 for(const key of ['eyeLocal','billLocal','skullLocal'])tracks=Math.max(tracks,diff(base[key],b[key]));
 if(old&&b.support.some((f,k)=>diff(f,old[k])<1e-9))locked++;
 old=b.support;
 for(const v of [a,b,base]){delete v.fix;delete v.support;}
 rows.push({t,a,b,base});
}
const compare=t=>{
 const a=sample(t,'a'),b=sample(t,'b');
 return [t,Math.max(...['fix','eye','bill','skull'].map(k=>diff(a[k],b[k])))];
};
const unchanged=[52.10,175.31,193.43,233.44,S.lead,S.release,240.23,244.50,254.20,278.6].map(compare);
const a=sample(S.mark,'b'),a0=sample(S.mark,'a');
sample(244.50,'a');sample(193.43,'b');const b=sample(S.mark,'b');
const seek=Math.max(...['eye','bill','skull','fix'].map(k=>diff(a[k],b[k])));
window.report={rows,fixed,tracks,locked,unchanged,seek,mark:{a:a0,b}};
"""
js=subprocess.run([root/'node_modules/.bin/esbuild','--bundle','--loader=ts','--minify','--format=iife'],
 input=program.encode(),cwd=root,check=True,capture_output=True).stdout.decode()
with sync_playwright() as w:
 binary=os.getenv('CHROMIUM_PATH',str(root.parent/'.render-tools/runtime/chromium'))
 b=w.chromium.launch(executable_path=binary,args=['--disable-dev-shm-usage','--disable-gpu'])
 p=b.new_page(offline=True)
 p.add_script_tag(content=js);r=p.evaluate('()=>window.report');b.close()
rows=r['rows']
print({k:v for k,v in r.items() if k not in ('rows','mark')})
a,b=r['mark']['a'],r['mark']['b']
for k in ('eye','bill','eyeLocal','billLocal'):
 print('236.19',k,a[k],b[k])
def excursion(k,s):
 values=[v[s][k] for v in rows]
 return math.sqrt(sum((max(axis)-min(axis))**2 for axis in zip(*values)))
def excursion_closed(k,s):
 sequence=[x[s][k] for x in rows if 235.02<=x['t']<=237.2]
 return math.sqrt(sum((max(axis)-min(axis))**2 for axis in zip(*sequence)))
print('eye relative excursion, A to B:',excursion_closed('eyeLocal','a'),excursion_closed('eyeLocal','b'))
print('bill relative excursion, A to B:',excursion_closed('billLocal','a'),excursion_closed('billLocal','b'))
print('min bill height, mean nape monotonicity',[min(x['b'][k] for x in rows if x['b'][k] is not None) for k in ['billClearance','minimumNape','minimumBelly']])
(root/'artifacts/gaze-carried-rig.json').write_text(json.dumps(r,indent=2))
assert r['fixed']==r['seek']==0 and r['locked']==len(rows)-1
assert r['tracks']<1e-9 and all(m==0 for _,m in r['unchanged'])
assert excursion_closed('eyeLocal','b')<.25*excursion_closed('eyeLocal','a')
assert excursion_closed('billLocal','b')<.25*excursion_closed('billLocal','a')
assert b['eye'][0]-a['eye'][0]>.15 and a['eye'][1]-b['eye'][1]>.08
assert min(x['b']['minimumNape'] for x in rows if x['b']['minimumNape'] is not None)>.0004
assert max(x['b']['hock'] for x in rows)<1e-7
assert min(x['b']['billClearance'] for x in rows if x['b']['billClearance'] is not None)>.32
assert min(x['b']['minimumBelly'] for x in rows if x['b']['minimumBelly'] is not None)>.12
