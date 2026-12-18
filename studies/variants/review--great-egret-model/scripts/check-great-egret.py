"""Inspect the actual, disconnected WebGL model review. No film or source scene is opened."""
from pathlib import Path
from os import getenv
from hashlib import sha256
from base64 import b64decode
import json
from PIL import Image
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
source=root/'artifacts/沿水-大白鹭-伸颈观察.html'
out=root/'artifacts/egret-proof'
out.mkdir(parents=True,exist_ok=True)
report={'sha256':sha256(source.read_bytes()).hexdigest(),'shots':{}}
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=getenv('CHROMIUM_PATH',str(root.parent/'.render-tools/runtime/chromium')),
      args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1280,'height':720},device_scale_factor=2,offline=True)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
    page.on('request',lambda q:errors.append(q.url) if q.url.startswith(('http:','https:')) else None)
    def ready():
        page.wait_for_function("!!document.querySelector('main[data-ready=true]') || document.querySelector('#failure').textContent.includes('WebGL')")
        assert not errors,errors
    def click(selector):
        page.locator(selector).click()
        ready()
    def digest():
        ready()
        raw=page.locator('canvas').evaluate('c=>c.toDataURL().split(",")[1]')
        return sha256(b64decode(raw)).hexdigest()
    def shot(key):
        ready()
        blob=page.screenshot(path=out/(key+'.png'))
        im=Image.open(out/(key+'.png')).convert('RGB')
        report['shots'][key]=[list(im.size),sha256(blob).hexdigest()]
        im.thumbnail((980,620),Image.Resampling.LANCZOS)
        im.save(out/(key+'-proof.jpg'),quality=94)
        print(key,flush=True)
    page.goto(source.as_uri())
    ready()
    assert page.locator('canvas').evaluate('c=>[c.width,c.height]')==[2560,1440]
    shot('side')
    before=digest()
    for view in ['face','shoulder','feet','angle','behind','front']:
        click('[data-view="'+view+'"]')
        shot(view)
    click('#compare')
    shot('compare')
    click('#light')
    shot('river')
    click('#reset')
    assert digest()==before
    page.mouse.move(650,315)
    page.mouse.down()
    page.mouse.move(795,389,steps=4)
    page.mouse.up()
    rotated=digest()
    assert rotated!=before
    page.mouse.wheel(0,-350)
    page.wait_for_timeout(300)
    assert digest()!=rotated
    click('#reset')
    assert digest()==before
    page.set_viewport_size({'width':390,'height':844})
    page.wait_for_timeout(300)
    shot('compact')
    browser.close()
    assert not errors,errors
report['controls']='drag, wheel, reset, views, lights, pair; no http(s) or WebGL errors'
(out/'review.json').write_text(json.dumps(report,indent=2))
print(report['sha256'],report['controls'])
