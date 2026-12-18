"""Usage: python scripts/check-shelduck.py [optional path to the R3.3 HTML]
Fixed-clock playback uses the native 1x/3x controls, not a GPU frame-rate claim.
One offline Chromium and one page at a time. All images are original canvas PNGs.
"""
import os, sys, time, json, math, hashlib
from pathlib import Path
from base64 import b64decode
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops

project=Path(__file__).resolve().parents[1]
html=project/'artifacts/沿水-赤麻鸭过河-独立小样.html'
release=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else None
out=project/'artifacts/proof-shelduck'
out.mkdir(exist_ok=True)
digest=lambda data: hashlib.sha256(data).hexdigest()
report={'html':digest(html.read_bytes()),'checks':{},'png':{}}
begin=time.monotonic()
def log(*args):
    print(round(time.monotonic()-begin,1),*args,flush=True)
def write():
    (out/'proof.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
errors=[];connections=[]
clock="""(()=>{
    let now=1000,frames=[];
    Object.defineProperty(performance,'now',{value:()=>now});
    window.requestAnimationFrame=fn=>frames.push(fn);
    window.pump=t=>{now=t;const list=frames;frames=[];for(const cb of list)cb(now);
        return document.querySelector('#time').value;};
})()"""
def capture(tab,label):
    raw=b64decode(tab.evaluate("document.querySelector('canvas').toDataURL()").split(',')[1])
    (out/(label+'.png')).write_bytes(raw)
    h=digest(raw);report['png'][label]=h
    log(label,h[:12]);write();return h
def pump(t,expected=None):
    result=tab.evaluate('n=>pump(n)',t)
    if expected is not None:assert result==expected,(result,expected)
def click(k):tab.evaluate('k=>document.getElementById(k).click()',k)
def setvalue(k,v,event):
    tab.evaluate("""([k,v,e])=>{const s=document.getElementById(k);
      s.value=v;s.dispatchEvent(new Event(e,{bubbles:true}));}""",[k,str(v),event])
def page(width,file,query=''):
    tab=browser.new_page(offline=True,viewport={'width':width,'height':830})
    tab.on('pageerror',lambda x:errors.append(str(x)))
    tab.on('console',lambda x:errors.append(x.text) if x.type=='error' else None)
    tab.on('request',lambda x:connections.append(x.url) if x.url.startswith(('http:','https:')) else None)
    tab.add_init_script(clock)
    tab.set_default_timeout(210000)
    tab.goto(file.as_uri()+query,wait_until='commit')
    tab.wait_for_function("()=>document.querySelector('#screen')?.dataset.ready==='true'",polling=250)
    wh=[2560,1440] if width==1280 else [768,432]
    tab.wait_for_function("s=>{const c=document.querySelector('canvas');return c.width===s[0]&&c.height===s[1]}",
                          arg=wh,polling=250)
    assert not errors and not connections,(errors,connections)
    return tab
def delta(a,b):
    a,b=[Image.open(out/(f+'.png')).convert('RGB') for f in (a,b)]
    diff=ImageChops.difference(a,b)
    return {'bbox':diff.getbbox(),'max':max(x[1] for x in diff.getextrema())}

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH',
        str(project.parent/'.render-tools/runtime/chromium')),
        args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
    tab=page(1280,html)
    pump(1000,'03:18.64')
    capture(tab,'01-shot-2k')
    click('empty');capture(tab,'02-original-2k')
    diff=delta('01-shot-2k','02-original-2k')
    log('A/B',diff);report['checks']['ab']=diff
    assert diff['bbox'] and diff['bbox'][2]<1050,diff
    click('detail');capture(tab,'03-detail-2k')
    click('study');capture(tab,'04-study-2k')
    assert not errors and not connections,(errors,connections)
    tab.close();write()
    tab=page(344,html,'?audit')
    pump(1000,'03:18.64')
    initial=capture(tab,'05-shot-sm')
    assert tab.evaluate("()=>[shelduckAudit.runtime,document.querySelector('#rate').value]")==[281,'1']
    click('replay')
    for secs in (0,.56,1.12,1.76,2.42,2.92,3.64,4.34,5.03,5.67,6.21,7.0):
        stamp='03:'+format(15+secs,'05.2f')
        pump(1000+round(secs*1000),stamp)
        h=capture(tab,'play-'+stamp[3:])
        if secs==3.64:assert h==initial,(h,initial)
    report['checks']['1x']=True
    assert tab.evaluate("document.getElementById('play').textContent")=='重播'
    setvalue('scrub',198.64,'input');pump(8000,'03:18.64')
    rewind=capture(tab,'06-rewind-sm')
    assert rewind==initial,(rewind,initial)
    report['checks']['rewind']=True
    setvalue('scrub',195.64,'input');pump(8000,'03:15.64')
    setvalue('rate',3,'change');click('play');pump(9000,'03:18.64')
    assert capture(tab,'07-fast-sm')==initial
    report['checks']['3x']=True
    click('play');pump(9000,'03:18.64')
    click('study');before=capture(tab,'08-study-sm')
    box=tab.locator('canvas').bounding_box()
    x=box['x']+.6*box['width'];y=box['y']+.52*box['height']
    tab.mouse.move(x,y);tab.mouse.down();tab.mouse.move(x-54,y+12);tab.mouse.up();pump(9000)
    assert before!=capture(tab,'09-drag-sm')
    report['checks']['orbit']=True
    click('target')
    assert capture(tab,'10-reset-sm')==initial
    terms=[185,191,193,195,196.5,197.5,198.64,199.5,200.5,201.5,202,206.4]
    pts=tab.evaluate('times=>times.map(t=>shelduckAudit.probe(t,true))',terms)
    report['positions']=pts;write()
    assert all(s['site']=='water' and max(s['legs'])<0 for s in pts)
    assert all(s['occluded'] is None for s in pts if 195<=s['t']<=200.5)
    assert all(max(q[0] for q in s['ndc']) < -1 for s in (pts[0],pts[-1]))
    assert not errors and not connections,(errors,connections)
    tab.close()
    if release:
        assert digest(release.read_bytes())=='b942ef5812da4ee3d6909f50d8e522f5c6d14962ba414c103a76e8b97425dc47'
        tab=page(1280,release)
        setvalue('scrub',198.64,'input');pump(1000,'03:18.64 / 04:41')
        capture(tab,'11-baseline-2k')
        info=delta('02-original-2k','11-baseline-2k')
        report['checks']['R33']=info;write()
        log('original vs release',info)
        assert info['max']==0,info
        tab.close()
    browser.close()
assert not errors and not connections,(errors,connections)
report['checks']['offline']={'errors':errors,'external':connections}
write();log('PASS',report['html'])
