"""Offline, real WebGL player A/B. Use SOLAR_REFERENCE for the approved, unmodified
768x432 original sample at 256.24. Not an assertion of 60 fps hardware speed."""
import io, os, json, hashlib, base64
from pathlib import Path
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
src = root / 'artifacts/沿水-余晖-画外眩光AB.html'
digest = hashlib.sha256(src.read_bytes()).hexdigest()
out = root / 'artifacts' / ('check-' + digest[:10])
out.mkdir(exist_ok=True)
proof = {'sha256':digest,'network':[],'errors':[],'shots':{}}
def report():
    (out/'proof.json').write_text(json.dumps(proof,indent=2),encoding='utf-8')
def image(name, url):
    data=base64.b64decode(url.split(',')[1])
    (out/(name+'.png')).write_bytes(data)
    rgb=np.array(Image.open(io.BytesIO(data)).convert('RGB'),dtype=int)
    proof['shots'][name]=hashlib.sha256(data).hexdigest()[:16]
    print(name,proof['shots'][name],flush=True);report()
    return rgb
def diff(a,b):
    delta=np.abs(a-b)
    return dict(mean=round(float(delta.mean()),4),maximum=delta.max(axis=(0,1)).tolist(),
                upperRight=round(float(delta[:128,300:663,:].mean()),3),
                crown=delta[176:194,400:440,:].max(axis=(0,1)).tolist(),
                face=delta[174:224,385:459,:].max(axis=(0,1)).tolist(),
                wing=delta[195:257,460:491,:].max(axis=(0,1)).tolist(),
                legs=delta[278:324,415:453,:].max(axis=(0,1)).tolist(),
                lowerHalf=int(delta[216:].max()))
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH',str(root.parent/'.render-tools/runtime/chromium')),
      args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
    page=browser.new_page(offline=True,viewport={'width':1076,'height':850})
    page.set_default_timeout(120000)
    page.on('pageerror',lambda e:proof['errors'].append(str(e)[:520]))
    page.on('console',lambda m:proof['errors'].append(m.text[:520]) if m.type=='error' else None)
    page.on('request',lambda r:proof['network'].append(r.url[:180]) if r.url.startswith(('http:','https:')) else None)
    page.goto(src.as_uri()+'?qa',wait_until='commit')
    page.wait_for_function("()=>!!window.solarStudy||document.querySelector('#wait').textContent.includes('WebGL')",polling=100)
    report();assert not proof['errors'],proof
    def shot(name):
        return image(name,page.evaluate("document.querySelector('canvas').toDataURL()"))
    def sample(id,t,b):
        return image(id,page.evaluate("([t,b])=>solarStudy(t,b).pixel",[t,b]))
    b=shot('259.16B')
    page.locator('#base').click()
    page.wait_for_function("document.querySelector('#screen').dataset.frame==='259.1600A'")
    a=shot('259.16A')
    proof['peak']=diff(a,b);print('peak',proof['peak'],flush=True);report()
    assert a.shape==b.shape==(432,768,3) and proof['peak']['mean']>0 and proof['peak']['lowerHalf']<2
    for t in (256.24,261.1):
        base=sample(str(t)+'A',t,False)
        lit=sample(str(t)+'B',t,True)
        assert np.array_equal(base,lit),t
        if t==256.24 and 'SOLAR_REFERENCE' in os.environ:
            ref=np.array(Image.open(os.environ['SOLAR_REFERENCE']).convert('RGB'),dtype=int)
            proof['reference']=diff(ref,base)
            print('original 256.24',proof['reference'],flush=True);report()
            assert np.array_equal(ref,base)
    page.evaluate("() => {const e=document.querySelector('#scrub');e.value='259.16';e.dispatchEvent(new Event('input'));}")
    page.wait_for_function("document.querySelector('#screen').dataset.frame==='259.1600B'")
    again=shot('back-seek')
    assert np.array_equal(b,again)
    page.locator('#rate').select_option('3')
    page.locator('#replay').click()
    page.wait_for_function("document.querySelector('#screen').dataset.frame==='264.0000B'")
    assert page.locator('#play').text_content()=='重播'
    proof['replay3x']=True
    assert not proof['errors'] and not proof['network'],proof
    report()
    print('PASS',out,flush=True);browser.close()
