"""Deterministic real WebGL camera/pose frames from the verified offline HTML."""
from __future__ import annotations
import argparse
import base64
import fcntl
import hashlib
import json
import math
import os
import time
from contextlib import contextmanager
from pathlib import Path

from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('html',type=Path)
parser.add_argument('out',type=Path)
parser.add_argument('--width',type=int,default=1280)
parser.add_argument('--fps',type=int,default=24)
parser.add_argument('--bench',action='store_true')
parser.add_argument('--groups',default='b,o,m,a,r')
parser.add_argument('--batch',type=int,default=7)
args=parser.parse_args()
assert args.width%16==0 and 480<=args.width<=2560
assert 12<=args.fps<=60
source=args.html.resolve()
expected_hash='c514bd58c02696c3db0f18928f057139f4cb5c44b68e4bdfdd624dbea5d40370'
assert hashlib.sha256(source.read_bytes()).hexdigest()==expected_hash,'Use the frozen approved observation HTML.'
out=args.out.resolve()
out.mkdir(parents=True,exist_ok=True)
w=args.width
h=w*9//16
parts={
 'b':{'duration':1.17,'count':round(1.17*args.fps)},
 'o':{'duration':1.04,'count':round(1.04*args.fps)},
 'm':{'duration':1.66,'count':round(1.66*args.fps)},
 'a':{'duration':1.17,'count':1,'only_last':True},
 'r':{'duration':.70,'count':round(.70*args.fps)},
}
settings={'source_sha256':expected_hash,'size':[w,h],'fps':args.fps,'parts':parts}
manifest=out/'settings.json'
if manifest.exists():
    assert json.loads(manifest.read_text())==settings,'Use a fresh frame folder for another width/fps.'
else:
    manifest.write_text(json.dumps(settings,indent=2))
plan=[(group,i,i/spec['count']) for group,spec in parts.items() if group in args.groups.split(',')
      for i in range(1 if spec.get('only_last') else 0,spec['count']+1)]
if args.bench:
    plan=[('b',0,0),('b',1,1/parts['b']['count']),('b',2,2/parts['b']['count']),
          ('o',parts['o']['count'],1)]
todo=[(g,i,f) for g,i,f in plan if not (out/f'{g}{i:03}.json').exists() or not (out/f'{g}{i:03}.jpg').exists()]
if not todo:
    print('All requested frames already captured.')
    raise SystemExit(0)

clock="""(()=>{
 let now=1000,q=[];
 Object.defineProperty(performance,'now',{value:()=>now});
 window.requestAnimationFrame=fn=>q.push(fn);
 window.pump=n=>{now=n;const queued=q;q=[];queued.forEach(fn=>fn(n));return reachObservation.read()};
})()"""
capture="""([part,f,w,h,first])=>{
 const $=id=>document.getElementById(id);
 const old=(want)=>{if((reachObservation.read().variant==='A')!==want)$('juvenile-forward-ab').click();};
 const seek=t=>{$('scrub').step='any';$('scrub').value=t;$('scrub').dispatchEvent(new Event('input'));};
 const x0=w*.78,y0=h*.53,id=301;
 const canvas=document.querySelector('canvas');
 const send=(type,x,y)=>canvas.dispatchEvent(new PointerEvent(type,{pointerId:id,button:0,
   buttons:type==='pointerup'?0:1,clientX:x,clientY:y,bubbles:true,pointerType:'mouse'}));
 let state,gesture=null;
 if(part==='b'||part==='a'||part==='r'){
   $('observe-original').click();old(part==='a');
   seek(part==='r'?236.19+.70*f:235.02+1.17*f);state=pump(9000+1000*f);
   if(first&&part==='r'&&f===0&&state.t!==236.19)throw Error('source hold');
 }else if(part==='o'){
   if(first){
     $('observe-original').click();old(false);pump(1000);
     $('observe-tour').click();pump(2170);
   }
   state=pump(2170+1040*f);
 }else if(part==='m'){
   if(first){
     $('observe-original').click();old(false);pump(1000);
     $('observe-tour').click();pump(2170);pump(3210);
     // This calls the original canvas PointerEvent handlers. It does not
     // alter the camera by a separate route or turn a 2D frame into a pan.
     send('pointerdown',x0,y0);
   }
   const u=f*f*(3-2*f);
   const x=x0-h*.383*u,y=y0+h*.057*Math.sin(Math.PI*u);
   send('pointermove',x,y);
   if(f===1)send('pointerup',x,y);
   state=pump(3300+1660*f);gesture=[x/w,y/h];
 }
 return {jpeg:canvas.toDataURL('image/jpeg',.965),state,gesture,size:[canvas.width,canvas.height]};
}"""

errors=[]
external=[]
lease_file=os.getenv('NIGHTWATCH_RENDER_LOCK','/tmp/nightwatch3d-chromium.lock')
@contextmanager
def lease():
    with open(lease_file,'a') as f:
        fcntl.flock(f,fcntl.LOCK_EX)
        try: yield
        finally: fcntl.flock(f,fcntl.LOCK_UN)

t0=time.monotonic()
with sync_playwright() as pw:
    path=os.getenv('CHROMIUM_PATH',str(Path(__file__).resolve().parents[2]/'.render-tools/runtime/chromium'))
    with lease():
        browser=pw.chromium.launch(executable_path=path,args=[
          '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
          '--disable-dev-shm-usage','--hide-scrollbars','--disable-background-timer-throttling'])
        p=browser.new_page(offline=True,viewport={'width':w+4,'height':h+45})
        p.set_default_timeout(90000)
        p.add_init_script(clock)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda c:errors.append(c.text) if c.type=='error' else None)
        p.on('request',lambda r:external.append(r.url) if r.url.startswith(('http:','https:')) else None)
        p.goto(source.as_uri()+'?audit&review',wait_until='commit')
        p.wait_for_selector('#screen canvas',state='attached')
        p.add_style_tag(content=f'body{{margin:0;padding:0}} main{{width:{w+2}px;max-width:none;margin:0}} #screen{{width:{w+2}px}}')
        p.wait_for_function('w=>!!window.reachObservation&&document.querySelector("canvas").width===w',arg=w,polling=100)
        assert p.locator('video').count()==0
    print(f'offline WebGL ready in {time.monotonic()-t0:.1f}s, rendering {len(todo)} frames at {w}x{h}',flush=True)
    previous=None
    for start in range(0,len(todo),args.batch):
        with lease():
            for group,i,f in todo[start:start+args.batch]:
                t1=time.monotonic()
                first=previous!=group
                r=p.evaluate(capture,[group,f,w,h,first])
                previous=group
                assert r['size']==[w,h],r['size']
                assert r['state']['variant']==('A' if group=='a' else 'B'),r['state']
                target_time=(235.02+1.17*f) if group in ('a','b') else (236.19+.70*f) if group=='r' else 236.19
                assert abs(r['state']['t']-target_time)<1e-8,(group,r['state']['t'],target_time)
                key=f'{group}{i:03}'
                img=base64.b64decode(r.pop('jpeg').split(',')[1])
                assert len(img)>10000
                r['sha256']=hashlib.sha256(img).hexdigest()
                (out/(key+'.jpg')).write_bytes(img)
                (out/(key+'.json')).write_text(json.dumps(r,separators=(',',':')))
                print(f'{key} {r["sha256"][:10]} {time.monotonic()-t1:.2f}s',flush=True)
        # Cooperate with the other preview jobs instead of holding the
        # shared renderer lease for the whole scene.
        time.sleep(.18)
    browser.close()
assert not errors and not external,{'errors':errors,'external':external}
print(f'Captured {len(todo)} real frames in {time.monotonic()-t0:.1f}s, no runtime error or external request.',flush=True)
