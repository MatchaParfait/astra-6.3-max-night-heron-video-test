"""Self-contained, offline A/B of the two highlights. Set BRIDGE_FULL=1 for the
unaltered 2560 x 1440 player. Optional BRIDGE_REF: development 768 x 432 125.30 PNG."""
import os, base64, hashlib, io, json
from pathlib import Path
from playwright.sync_api import sync_playwright
import numpy as np
from PIL import Image

root=Path(__file__).resolve().parents[1]
source=root/'artifacts/沿水-翼间-水珠与飞羽AB.html'
full=os.environ.get('BRIDGE_FULL')=='1'
digest=hashlib.sha256(source.read_bytes()).hexdigest()
out=root/'artifacts'/('test-'+digest[:10]+('-1440' if full else ''))
out.mkdir(exist_ok=True)
proof=dict(sha256=digest,full=full,requests=[],errors=[],samples={},diff={})
def report():
    (out/'report.json').write_text(json.dumps(proof,indent=2))
def capture(name):
    data=page.evaluate('document.querySelector("canvas").toDataURL()')
    buf=base64.b64decode(data.split(',')[1])
    (out/(name+'.png')).write_bytes(buf)
    proof['samples'][name]=hashlib.sha256(buf).hexdigest()[:12]
    print('frame',name,proof['samples'][name],flush=True);report()
    return np.array(Image.open(io.BytesIO(buf)).convert('RGB'),dtype=int)
def wait(marker):
    page.wait_for_function("s=>document.querySelector('#screen').dataset.frame===s||document.querySelector('#wait').textContent.includes('WebGL')",arg=marker,polling=100)
    report()
    assert not proof['errors'],proof
def press(selector,marker):
    page.evaluate("s=>document.querySelector(s).click()",selector)
    wait(marker)
def time(t,enabled):
    page.evaluate("t=>{const e=document.querySelector('#scrub');e.value=t;e.dispatchEvent(new Event('input'))}",str(t))
    wait(f'{t:.4f}'+('B' if enabled else 'A'))
def stats(name,a,b):
    d=np.abs(a-b)
    j,i=np.where(d.max(axis=-1)>1)
    bounds=[int(i.min()),int(j.min()),int(i.max()),int(j.max())] if i.size else None
    stat={'shape':list(a.shape),'maximum':d.max(axis=(0,1)).tolist(),'count':len(i),'bounds':bounds,'mean':float(np.mean(d))}
    proof['diff'][name]=stat;print(name,stat,flush=True);report()
    return stat
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH',str(root.parent/'.render-tools/runtime/chromium')),
        args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
    page=browser.new_page(offline=True,viewport={'width':1210,'height':862})
    page.set_default_timeout(160000)
    page.on('pageerror',lambda e:proof['errors'].append(str(e)[:720]))
    page.on('console',lambda m:proof['errors'].append(m.text[:1200]) if m.type=='error' else None)
    page.on('request',lambda r:proof['requests'].append(r.url[:150]) if r.url.startswith(('http:','https:')) else None)
    page.goto(source.as_uri()+('' if full else '?qa'),wait_until='commit')
    wait('126.8800B');wing=capture('126.88B')
    assert wing.shape[:2]==((1440,2560) if full else (432,768))
    press('#base','126.8800A');base=capture('126.88A')
    wings=stats('wing',base,wing)
    press('#water','124.7400A');plain=capture('124.740A')
    press('#lit','124.7400B');beads=capture('124.740B')
    droplets=stats('beads',plain,beads)
    assert droplets['count'] and wings['count']
    if not full:
        page.evaluate("document.querySelector('#zoom').click()")
        assert page.locator('#screen').get_attribute('data-detail')=='drops'
        time(125.30,True);r=capture('125.30B')
        press('#base','125.3000A');s=capture('125.30A')
        assert np.array_equal(r,s)
        if os.environ.get('BRIDGE_REF'):
            ref=np.array(Image.open(os.environ['BRIDGE_REF']).convert('RGB'),dtype=int)
            assert np.array_equal(ref,s)
            proof['matchedOriginal']=True
        press('#lit','125.3000B')
        press('#peak','126.8800B');assert np.array_equal(capture('back-seek'),wing)
        assert page.locator('#screen').get_attribute('data-detail')=='tips'
        press('#water','124.7400B');assert np.array_equal(capture('bead-seek'),beads)
        for rate in ([] if os.environ.get("BRIDGE_SEEK_ONLY") else [1,3]):
            page.locator('#rate').select_option(str(rate))
            page.evaluate("document.querySelector('#replay').click()")
            page.wait_for_function("document.querySelector('#screen').dataset.frame==='129.6000B' && document.querySelector('#play').textContent==='重播'",polling=200)
            assert page.locator('#play').text_content()=='重播'
            proof[str(rate)+'x']=True
            assert page.locator('#screen').get_attribute('data-detail')=='off'
    else:
        page.evaluate("document.querySelector('#zoom').click()")
        page.screenshot(path=str(out/'layout.png'))
        for rate in [1,3]:
            page.locator('#rate').select_option(str(rate))
            page.evaluate("document.querySelector('#replay').click()")
            page.wait_for_function("document.querySelector('#screen').dataset.frame==='129.6000B' && document.querySelector('#play').textContent==='重播'",polling=200)
            proof[str(rate)+'x']=True;report()
    assert not proof['requests'] and not proof['errors'],proof
    report();print('OK',out,flush=True);browser.close()
