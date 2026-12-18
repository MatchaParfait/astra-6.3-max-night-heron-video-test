"""Run on the frozen offline HTML, not the original full film."""
from base64 import b64decode
import hashlib
import json
import os
from pathlib import Path
import time
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
file=root/'artifacts/沿水-池鹭头形-旧新对照.html'
proof=root/'artifacts/proof-head-final'
proof.mkdir(exist_ok=True)
sha=lambda b:hashlib.sha256(b).hexdigest()
report={'html':sha(file.read_bytes()),'checks':{},'views':{},'png':{},'AB':{}}
err=[];net=[];start=time.monotonic()
def log(*args):print(round(time.monotonic()-start,1),*args,flush=True)
def save(): (proof/'proof.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
def version():
    return page.get_attribute('#screen','data-ready')
def wait(n):
    page.wait_for_function("v=>Number(document.querySelector('#screen').dataset.ready)>Number(v)",arg=n,polling=220)
def click(sel):
    n=version();page.locator(sel).click();wait(n)
def snap(n):
    d=b64decode(page.evaluate("document.querySelector('canvas').toDataURL('image/png')").split(',',1)[1])
    h=sha(d);(proof/(n+'.png')).write_bytes(d)
    report['png'][n]=h;report['views'][n]=page.evaluate('pondAudit.probe()')
    save();log(n,h[:12]);return h
def run_binary(label,old_active=False):
    # Per preset order starts and ends with the revised shape, holding all
    # camera parameters, the light rig and the studio floor fixed.
    assert page.locator('[data-head="reference"]').get_attribute('aria-pressed')=='true'
    a=label+'-B';b=label+'-A'
    a_hash=snap(a)
    click('[data-head="baseline"]');snap(b)
    click('[data-head="reference"]')
    assert page.locator('[data-head="reference"]').get_attribute('aria-pressed')=='true'
    statuses=report['views']
    new,old=statuses[a],statuses[b]
    for k in ['light','mode','preset','s','yaw','elev','zoom','view','lens','ruler','hashes','b','vanes']:
        assert new[k]==old[k],(label,k,new[k],old[k])
    assert new['profile']=='reference' and old['profile']=='baseline'
    assert new['a']['feet']==0 and old['a']['feet']==0
    assert new['a']['box'][2]==old['a']['box'][2]
    ga,gb=(Image.open(proof/(x+'.png')).convert('RGB') for x in (a,b))
    delta=ImageChops.difference(ga,gb);box=delta.getbbox()
    assert box,label
    if old_active: assert box[2]<=ga.width//2,box
    if new['s']==0:
        assert new['peak'][1]>old['peak'][1]
        assert new['peak'][2]>old['peak'][2]+.045
    report['AB'][label]={'changedBounds':box,'old':'baseline','new':'reference','sameFootingAndNonHeadMeshes':True}
    if label=='04-oblique':
        assert sha(b64decode(page.evaluate("document.querySelector('canvas').toDataURL('image/png')").split(',',1)[1]))==a_hash
        report['checks']['AtoBrepeat']=True
    save()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH',str(root.parent/'.render-tools/runtime/chromium')),
      args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
    page=browser.new_page(offline=True,viewport={'width':1320,'height':1100})
    page.set_default_timeout(170000)
    page.on('pageerror',lambda x:err.append(str(x)))
    page.on('console',lambda e:err.append(e.text) if e.type=='error' else None)
    page.on('request',lambda r:net.append(r.url) if r.url.startswith(('http:','https:')) else None)
    page.goto(file.as_uri()+'?audit=1',wait_until='commit')
    page.wait_for_function("()=>!!window.pondAudit&&Number(document.querySelector('#screen').dataset.ready)>0",polling=220)
    dimensions=page.evaluate("()=>{const c=document.querySelector('canvas');return [c.width,c.height]}")
    assert dimensions==[2560,1440],dimensions
    assert not err and not net,(err,net)
    report['checks']['native']=dimensions
    run_binary('01-same-scale',True)
    click('[data-view="front"]');run_binary('02-front',True)
    click('[data-view="profile"]');run_binary('03-profile')
    click('[data-view="oblique"]');run_binary('04-oblique')
    click('#light');run_binary('05-river-oblique')
    click('#solo')
    n=version()
    page.locator('#neck').fill('100');wait(n)
    run_binary('06-extend')
    click('#reset')
    assert snap('07-reset')==report['png']['01-same-scale-B']
    cx=page.locator('canvas').bounding_box()
    x,y=cx['x']+.33*cx['width'],cx['y']+.46*cx['height']
    n=version();page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+90,y-28,steps=2);page.mouse.up();wait(n)
    mh=snap('08-drag')
    n=version();page.mouse.wheel(0,-120);wait(n)
    assert snap('09-wheel')!=mh and report['views']['09-wheel']['zoom']>1
    assert not err and not net,(err,net)
    report['checks']['offline']={'errors':err,'requests':net}
    page.close();browser.close()
save();log('PASS',report['html'])
