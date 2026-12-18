"""Check the actual offline HTML, including two matched viewports and controls."""
from base64 import b64decode
import hashlib
import json
import os
from pathlib import Path
import time
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
file=root/'artifacts/沿水-池鹭繁殖羽-体型对照.html'
proof=root/'artifacts/proof-pond'
proof.mkdir(exist_ok=True)
sha=lambda b: hashlib.sha256(b).hexdigest()
report={'html':sha(file.read_bytes()),'checks':{},'views':{},'png':{}}
errors=[];external=[];start=time.monotonic()
def log(*args):print(round(time.monotonic()-start,1),*args,flush=True)
def save():
    (proof/'proof.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
def open_page(width,height):
    page=browser.new_page(offline=True,viewport={'width':width,'height':height})
    page.set_default_timeout(150000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
    page.on('request',lambda r:external.append(r.url) if r.url.startswith(('https:','http:')) else None)
    page.goto(file.as_uri()+'?audit=1',wait_until='commit')
    page.wait_for_function("()=>Number(document.querySelector('#screen').dataset.ready)>0",polling=300)
    assert not errors and not external,(errors,external)
    return page
def version():
    return tab.get_attribute('#screen','data-ready')
def changed(n):
    tab.wait_for_function("v=>Number(document.querySelector('#screen').dataset.ready)>Number(v)",arg=n,polling=300)
def click(sel):
    n=version();tab.locator(sel).click();changed(n)
def snap(id,metrics=True):
    data=b64decode(tab.evaluate("document.querySelector('canvas').toDataURL('image/png')").split(',',1)[1])
    if metrics:report['views'][id]=tab.evaluate('pondAudit.probe()')
    h=sha(data);report['png'][id]=h
    (proof/(id+'.png')).write_bytes(data);log(id,h[:12]);save();return h
def points(id):
    item=report['views'][id]
    return item['a'],item['b']
def rulers(id):
    return report['views'][id]['ruler']
def unaltered_geometry():
    for k in ('01-same-scale','02-front','03-rear','04-head','05-river-light','06-orbit',
              '07-zoom','08-reset','10-neck-reset'):
        a,b=points(k)
        assert abs(a['feet'])<1e-8 and abs(b['feet'])<1e-8,(k,a,b)
        assert a['vertices']>=b['vertices'] and abs(rulers(k)['lengthCM']-47)<1e-7,(k,rulers(k))

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH',
      str(root.parent/'.render-tools/runtime/chromium')),args=['--enable-unsafe-swiftshader','--use-gl=angle',
      '--use-angle=swiftshader','--disable-dev-shm-usage'])
    tab=open_page(1340,1100)
    size=tab.evaluate("()=>{const c=document.querySelector('canvas');return [c.width,c.height]}")
    assert size[0]==2560 and abs(size[1]-1440)<=3,size
    raw=snap('01-same-scale')
    one=report['views']['01-same-scale']
    assert one['mode']=='compare' and one['preset']=='side' and one['vanes']>=160
    assert abs(one['ruler']['fraction']-47/62)<1e-9
    assert one['view']==[[0,0,size[0]/2,size[1]],[size[0]/2,0,size[0]/2,size[1]]]
    report['checks']['2k']=size
    assert tab.locator('#neck').is_disabled()
    click('[data-view="front"]');fr=snap('02-front')
    click('[data-view="rear"]');rr=snap('03-rear')
    click('[data-view="head"]');snap('04-head')
    assert report['views']['04-head']['mode']=='solo' and not tab.locator('#neck').is_disabled()
    click('#pair');click('#light');light=snap('05-river-light')
    assert light!=raw and report['views']['05-river-light']['light']=='river'
    assert one['lens']==report['views']['05-river-light']['lens']
    box=tab.locator('canvas').bounding_box();sx=box['x']+box['width']*.34;sy=box['y']+box['height']*.53
    n=version();tab.mouse.move(sx,sy);tab.mouse.down()
    tab.mouse.move(sx+120,sy-28,steps=4);tab.mouse.up();changed(n)
    orbit=snap('06-orbit')
    assert orbit not in (light,fr,rr) and report['views']['06-orbit']['preset']=='free'
    n=version();tab.mouse.wheel(0,-120);changed(n);snap('07-zoom')
    assert report['views']['07-zoom']['zoom']>1
    click('#reset');assert snap('08-reset')==raw
    click('#solo');n=version();tab.evaluate("""() => {
      const s=document.querySelector('#neck');s.value=100;s.dispatchEvent(new Event('input',{bubbles:true}));
    }""");changed(n);snap('09-reach')
    a,b=points('09-reach');assert abs(a['feet'])<1e-8 and abs(b['feet'])<1e-8
    extension=rulers('09-reach')
    assert extension['pond']>rulers('01-same-scale')['pond']
    click('#pair');assert snap('10-neck-reset')==raw
    unaltered_geometry()
    report['checks']['controls']=['camera presets','true pointer orbit','wheel zoom','same cameras under river light',
       'partial neck extension without foot movement','default reset pixel-identical','comparison slider disabled']
    tab.close();save()
    tab=open_page(430,900)
    assert tab.get_attribute('#screen','data-stack')=='true'
    snap('11-stacked')
    a,b=report['views']['11-stacked']['view']
    assert a[0]==b[0] and a[1]==b[1]+a[3] and a[2:]==b[2:]
    assert 920<a[2]<1024,a
    report['checks']['phone_width_canvas']=a[2]
    report['checks']['offline']={'errors':errors,'external':external}
    assert not errors and not external
    tab.close();browser.close()
save();log('PASS',report['html'])
