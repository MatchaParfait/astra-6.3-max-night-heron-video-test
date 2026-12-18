"""Local film QA. Fixed-clock play exercises the actual controls in 1x & 3x,
not the throughput of the viewer's machine. Run one browser and one page.
python scripts/check-bird-preview.py [path/to/released-R3.3.html] [path/to/accepted-duck-anchor.png]
"""
from pathlib import Path
from base64 import b64decode
from hashlib import sha256
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
import os,sys,json,time

root=Path(__file__).resolve().parents[1]
html=root/'artifacts/沿水-三处偶遇-原机位试排.html'
baseline=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else None
approved=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else None
out=root/'artifacts/bird-qa'
out.mkdir(exist_ok=True)
schedules={'pond':[100,101.8,102.26,102.57,102.94,103.8,104.64,105.58,106.4,107.82,108.64,110],
 'duck':[195,196.4,197.6,198.64,199.63,200.72,202],
 'egret':[273,274.7,275.15,275.40,275.93,276.77,277.05,277.37,278.1,279.52,281]}
keys=dict(pond=103.8,duck=198.64,egret=279.52)
hashfile=lambda path:sha256(path.read_bytes()).hexdigest()
log={'artifact':hashfile(html),'samples':{},'checks':{},'errors':[],'network':[]}
def note(*args):
    (out/'proof.json').write_text(json.dumps(log,ensure_ascii=False,indent=2))
    print(*args,flush=True)
def filename(label): return out/(label+'.png')
def difference(a,b):
    diff=ImageChops.difference(Image.open(a).convert('RGB'),Image.open(b).convert('RGB'))
    return {'box':diff.getbbox(),'max':max(x[1] for x in diff.getextrema())}
def pump(ms,expected):
    stamp=tab.evaluate('ms=>pump(ms)',ms)
    sec=round(expected*100)
    assert stamp.startswith(f'{sec//6000:02}:{sec%6000/100:05.2f}'),(stamp,expected)
def shot(label):
    blob=tab.evaluate("()=>document.querySelector('canvas').toDataURL()").split(',')[1]
    f=filename(label);f.write_bytes(b64decode(blob))
    log['samples'][label]=hashfile(f)
    note(label,log['samples'][label][:12])
    return log['samples'][label]
def click(n):tab.evaluate('n=>document.getElementById(n).click()',n)
def setval(n,x,kind='input'):
    tab.evaluate('([n,x,e])=>{const o=document.getElementById(n);o.value=x;o.dispatchEvent(new Event(e,{bubbles:true}))}',[n,x,kind])
def fresh(path,suffix=''):
    page=browser.new_page(offline=True,viewport={'width':344,'height':770})
    page.on('pageerror',lambda e:log['errors'].append(str(e)))
    page.on('console',lambda msg:log['errors'].append(msg.text) if msg.type=='error' else None)
    page.on('request',lambda r:log['network'].append(r.url) if r.url.startswith(('https:','http:')) else None)
    page.add_init_script("""(()=>{let now=1000,frames=[];
       Object.defineProperty(performance,'now',{value:()=>now});window.requestAnimationFrame=f=>frames.push(f);
       window.pump=t=>{now=t;const list=frames;frames=[];for(const cb of list)cb(now);
       return document.querySelector('#time').value;};})()""")
    page.set_default_timeout(210000)
    page.goto(path.as_uri()+suffix,wait_until='commit')
    page.wait_for_function("()=>document.querySelector('#screen')?.dataset.ready==='true'",polling=250)
    return page
def width(w,expected):
    tab.set_viewport_size({'width':w,'height':825})
    tab.wait_for_function("s=>document.querySelector('canvas').width===s",arg=expected,polling=120)
def ready():
    assert not log['network'] and not log['errors'],(log['network'],log['errors'])
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH',str(root.parent/'.render-tools/runtime/chromium')),
      args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
    tab=fresh(html,'?audit')
    width(344,768)
    log['landings']=tab.evaluate('()=>birdStudy.landings')
    assert tab.evaluate("()=>birdStudy.runtime===281&&document.querySelector('#rate').value==='1'")
    now=1000
    for who,k in keys.items():
        click(who);pump(now,k);anchor=shot(who+'-B')
        click('before');pump(now,k);shot(who+'-A')
        delta=difference(filename(who+'-A'),filename(who+'-B'))
        assert delta['max']>20 and delta['box']
        log['checks'][who]={'AB':delta}
        click('after');click('replay')
        stamps=schedules[who]
        for sec in stamps:
            pump(now+round((sec-stamps[0])*1000),sec)
            verify=shot(f'{who}-play-{sec:.2f}')
            if sec==k:assert verify==anchor,'1x '+who
        assert tab.evaluate("()=>document.querySelector('#play').textContent==='重播'")
        now+=10000
        setval('scrub',k);pump(now,k)
        assert shot(who+'-rewind')==anchor,'rewind '+who
        setval('scrub',stamps[0]);setval('rate','3','change');click('play')
        now+=(k-stamps[0])*1000/3
        pump(now,k);assert shot(who+'-fast')==anchor,'3x '+who
        click('mark');setval('rate','1','change')
        query=[k,stamps[2],stamps[-2]]
        info=tab.evaluate('([n,times])=>times.map(t=>birdStudy.probe(t,n))',[who,query])
        assert not any(e['blocked'] is not None for e in info[0]['feat']),(who,info[0])
        log['checks'][who].update({'1x':True,'3x':True,'reverse':True,'projection':info})
        ready();note('PASS',who,'controls')
    width(1280,2560)
    for who,k in keys.items():
        click(who);pump(now,k);shot(who+'-2k')
        if who=='duck' and approved:
            delta=difference(filename(who+'-2k'),approved)
            log['checks'][who]['approved']=delta;note('duck compared to approved',delta)
            assert delta['max']==0
    ready();tab.close()
    if baseline:
        log['baseline']=hashfile(baseline)
        assert log['baseline']=='b942ef5812da4ee3d6909f50d8e522f5c6d14962ba414c103a76e8b97425dc47'
        tab=fresh(baseline);width(346,768)
        for who,k in keys.items():
            setval('scrub',k);pump(now,k);shot(who+'-R33')
            delta=difference(filename(who+'-A'),filename(who+'-R33'))
            log['checks'][who]['released']=delta;note(who,'release delta',delta)
            assert delta['max']==0
        ready();tab.close()
    browser.close()
ready();note('PASS',log['artifact'])
