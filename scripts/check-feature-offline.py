"""Verify an offline, drawn Chromium entry point. This is not a render/export script."""
from base64 import b64decode
from math import dist
import os
from pathlib import Path
import json
from playwright.sync_api import sync_playwright

cwd=Path.cwd()
suffix = 'R1c' if os.environ.get('FEATURE_CLEANUP') else 'R1b' if os.environ.get('FEATURE_REPAIR') else 'R1'
path=cwd/f'artifacts/夜鹭-沿水-高画质整合-{suffix}.html'
out=cwd/f'artifacts/feature-{suffix.lower()}-qa'
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', str(cwd.parent/'.render-tools/runtime/chromium')),
        args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
    ctx=browser.new_context(viewport={'width':760,'height':640},offline=True)
    page=ctx.new_page()
    errors,external=[],[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
    page.on('request',lambda r:external.append(r.url) if r.url.startswith(('https:','http:')) else None)
    page.goto(path.as_uri()+'?review=1&pose-only=1',wait_until='commit',timeout=180_000)
    page.wait_for_function('()=>!!window.featureReview',timeout=180_000)
    def grab(t):
        obj=page.evaluate('''t=>({s:featureReview.probe(t),image:document.querySelector("canvas").toDataURL("image/jpeg",.80)})''',t)
        (out/f'{t:06.2f}.jpg').write_bytes(b64decode(obj['image'].split(',')[1]))
        return obj['s']
    checks=([148.2,188.8,161.5,49.8,153,116.6,164.78,119.1,133,2.2,20.1,42,66,87.02,231.6] if suffix=='R1c'
            else [116.6,153,177.8,188.8,119.1,133,148.2,164.78,2.2,20.1,42,66,87.02,231.6] if suffix=='R1b'
            else [2.2,18,20.1,42,66,87.02,91,116.6,119.1,133,148.2,153,185,191,231.6])
    measured={str(t):grab(t) for t in checks}
    for t in [153,66,20.1,2.2]:
        back=page.evaluate('t=>featureReview.probe(t,false)',t)
        assert back==measured[str(t)],('Non-deterministic past pose',t)
    assert abs(measured['42']['strike'][1])<1e-6, measured['42']['strike']
    assert len(measured['133']['bird'])==6
    assert all(abs(v)<.98 for v in measured['20.1']['fxImage'][:2]), 'Juvenile’s first twig is off screen'
    assert measured['20.1']['forkGrip']<.026, 'Juvenile first twig does not meet bill'
    assert measured['116.6']['forkGrip']<.026, 'Eliciting tug does not meet the twig'
    controls=page.evaluate('''()=>{const M=featureReview.motion;return [31,83,95,148,160,164.22,164.79].map(t=>[M(t),M(t+.01)]);}''')
    for a,b in controls:
        assert dist(a['q'][5][3:],b['q'][5][3:])<.032, 'Juvenile beak jumps at a facing join'
        assert dist(a['fork'],b['fork'])<.09, 'Twig changes position discontinuously'
    for t,n in [(75,2),(122.25,3),(161.5,4)]:
        pos=page.evaluate('t=>featureReview.motion(t).q',t)
        assert dist((pos[5][0],pos[5][2]),(pos[n][0],pos[n][2]))>1.40
    assert page.evaluate('()=>featureReview.motion(42.24).grip2')<.022
    assert page.evaluate('()=>{const v=featureReview.motion(165).fork;return v[1]>featureReview.groundY(v[0],v[2]);}')
    assert all(abs(v)<.96 for v in measured['42']['bird'][1]['image'][1][:2]), 'ACT2 water contact has been framed off-screen'
    assert all(abs(v)<.98 for v in measured['153']['bird'][5]['image'][1][:2]), 'Cove take reaches past the bottom of the frame'
    assert measured['133']['camera']['eye'][0]>9.75 and measured['133']['camera']['eye'][2]<0
    for v in measured.values():
        assert v['p'][1]-v['ground']>.5
    probes=page.evaluate('''()=>[85.73,87.02,87.30,91,101].map(t=>featureReview.probe(t,false))''')
    support=probes[0]['bird'][2]['feet'][1]
    assert all(dist(support,q['bird'][2]['feet'][1])<1e-8 for q in probes), '3rd bird support foot slid'
    page.get_by_role('button',name='内湾 · 亮鱼',exact=True).click()
    assert page.locator('#time').evaluate('e=>e.value')=='02:16.00 / 03:58'
    page.locator('#scrub').evaluate("e=>{e.value=237.15;e.dispatchEvent(new Event('input'))}")
    page.get_by_role('button',name='播放',exact=True).wait_for()
    page.locator('#speed').select_option('3')
    page.get_by_role('button',name='播放',exact=True).click()
    page.get_by_role('button',name='重播',exact=True).wait_for()
    assert page.locator('#time').evaluate('e=>e.value')=='03:58.00 / 03:58'
    assert not errors,errors
    assert not external,external
    (out/'probes.json').write_text(json.dumps(measured,indent=2))
    print('PASS offline file:// Chromium, all checked frames drawn, backward seek identical, ACT2 surveyed contact, peeker support foot stable, chapter seek and 3× to end, no failed requests/errors.')
    browser.close()
