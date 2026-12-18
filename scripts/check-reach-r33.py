"""Check the actually shipped R3.3. Use one browser; close each context before the next.
Usage: python scripts/check-reach-r33.py RELEASE.html OUTPUT_DIR [--native-only|--transport-only]
Fixed clock runs through the real controls and samples rendered poses at 1x/3x.
It does not estimate GPU or user-device fps. Run check-reach-audio.py separately.
Use REACH_NATIVE_MARKS=193.12,193.40 to complement an independent visual pass
instead of duplicating its native-size draws. REACH_FAST_SCREEN=1 omits only
intermediate preview captures, never endpoint, rewind or speed checks.
"""
from base64 import b64decode
import hashlib
import json
import os
from pathlib import Path
import re
import sys
from playwright.sync_api import sync_playwright

file, out = (Path(s).resolve() for s in sys.argv[1:3])
out.mkdir(parents=True, exist_ok=True)
h = lambda b: hashlib.sha256(b).hexdigest()
html = file.read_bytes()
assert b'data-cut="r33"' in html and b'id="swim-ab"' not in html
asset = re.search(rb'id="bridge-audio-asset" data-from="123.100" data-until="130.200">([A-Za-z0-9+/=]+)</script>', html)
pcm = 'af27eb0e3b25952896b7136a98cab9c80243fd8f4169ba2accfa0143bc667ca6'
assert asset and h(b64decode(asset[1])) == pcm
report = {'sha256': h(html), 'pcm': pcm, 'native': {}, 'transport': {}}
CLOCK = """(()=>{
  let clock=1000, callbacks=[];
  Object.defineProperty(performance,'now',{value:()=>clock});
  window.requestAnimationFrame=fn=>callbacks.push(fn);
  window.pumpFrame=t=>{
    clock=t;const queue=callbacks;callbacks=[];for(const fn of queue)fn(clock);
    return document.getElementById('time').value;
  };
})()"""

def stamp(t):
    rounded = round(t*100)
    return f'{rounded//6000:02}:{rounded%6000/100:05.2f} / 04:41'

with sync_playwright() as pw:
    binary = os.getenv('CHROMIUM_PATH', str(Path(__file__).resolve().parents[2]/'.render-tools/runtime/chromium'))
    browser = pw.chromium.launch(executable_path=binary, args=['--enable-unsafe-swiftshader',
        '--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--autoplay-policy=user-gesture-required'])
    errs, reqs = [], []

    def page(width, query='', trace_clock=False):
        p = browser.new_page(offline=True, viewport={'width':width, 'height':860})
        p.set_default_timeout(180000)
        p.on('pageerror', lambda e: errs.append(str(e)))
        p.on('console', lambda e: errs.append(e.text) if e.type=='error' else None)
        p.on('request', lambda q: reqs.append(q.url) if q.url.startswith(('http:', 'https:')) else None)
        if trace_clock:
            p.add_init_script(CLOCK)
        p.goto(file.as_uri()+query, wait_until='commit')
        p.wait_for_function('()=>!!window.reachReview && !!document.querySelector("canvas")')
        size = [2560,1440] if width==1280 else [768,432]
        p.wait_for_function('s=>{const c=document.querySelector("canvas");return c.width===s[0]&&c.height===s[1]}', arg=size)
        assert p.evaluate("""()=>[
          reachReview.metadata.runtime,reachReview.metadata.site,
          document.querySelector('#rate').value,reachReview.audio().enabled,
          document.querySelector('#time').value]""") == [281,'reach-art','1',False,'00:00.00 / 04:41']
        assert not errs and not reqs,(errs,reqs)
        return p

    def save(p, label):
        data = b64decode(p.evaluate('()=>document.querySelector("canvas").toDataURL("image/png")').split(',',1)[1])
        path = out/(label+'.png')
        path.write_bytes(data)
        print(label, h(data)[:16], flush=True)
        return h(data)


    fast = os.environ.get('REACH_FAST_SCREEN') == '1'
    if '--native-only' not in sys.argv:
        p = page(352, trace_clock=True)  # No query string: true release entrance.
        notes=report['transport']
        def pump(ms, expected):
            got = p.evaluate('ms=>pumpFrame(ms)', ms)
            assert got==stamp(expected),(got, expected)
        def set_time(t, ms):
            p.evaluate("""t=>{const s=document.getElementById('scrub');s.value=t;
              s.dispatchEvent(new Event('input',{bubbles:true}));}""",t)
            pump(ms,t)
        def click(id='play'):
            p.evaluate("id=>document.getElementById(id).click()",id)
        def rate(r):
            p.evaluate("""r=>{const v=document.getElementById('rate');v.value=String(r);
              v.dispatchEvent(new Event('change'));}""",r)
        set_time(85.60,1000)
        click()
        motion={}
        for t in ((87.68,88.76,90.28) if fast else (87.08,87.68,88.76,89.31,90.28,91.15,92.23)):
            pump(round(1000+(t-85.60)*1000),t)
            motion[t]=save(p,f'swim-1x-{t:.2f}')
        click()
        set_time(88.76,8000)
        assert save(p,'swim-back-88.76')==motion[88.76]
        set_time(85.76,8500)
        rate(3)
        click()
        pump(9500,88.76)
        assert save(p,'swim-3x-88.76')==motion[88.76]
        click()
        rate(1)
        set_time(187.38,10000)
        click()
        acting={}
        for t in ((187.55,193.12,193.40,200.48) if fast else (187.55,193.12,193.40,193.62,194.25,200.48)):
            pump(round(10000+(t-187.38)*1000),t)
            acting[t]=save(p,f'young-1x-{t:.2f}')
        click()
        set_time(256.24,23500)
        set_time(193.12,23700)
        assert save(p,'young-back-from-dance')==acting[193.12]
        set_time(38.36,23800)
        early=save(p,'early-from-young')
        set_time(124.68,23900)
        set_time(38.36,24000)
        assert save(p,'early-from-bridge')==early
        set_time(280.54,24100)
        rate(3)
        click()
        pump(24300,281)
        assert p.locator('#play').text_content()=='重播'
        assert not p.evaluate('reachReview.audio().enabled')
        notes.update({'1xSwim':motion,'1xJuvenile':acting,'seekMatches':4,'threeTimesEnd':True,'pixelSize':[768,432]})
        p.close()
        (out/'r33-transport.json').write_text(json.dumps(report,indent=2))

    if '--transport-only' not in sys.argv:
        p = page(1280,'?pose-only=1&swim-audit=1')
        marks = tuple(float(s) for s in os.environ.get('REACH_NATIVE_MARKS',
            '88.76,119.90,193.12,164.0,125.30,126.88,127.36,127.98,217.0').split(','))
        for t in marks:
            picked=p.evaluate("""t=>{
              const f=reachReview.sample(t,true);
              return {camera:f.camera,near:f.near,cast:f.identities.map(d=>[d.n,d.ndc,d.opaque]),
                swim:reachReview.swim()};
            }""", t)
            if t==88.76:
                assert picked['swim'] and picked['swim']['ground']==0
                assert picked['swim']['bill']['opaque'] is None
                assert max(x['maxY'] for x in picked['swim']['soles'])<-.07
            else:
                assert picked['swim'] is None
            picked.update({'hash':save(p,f'2k-{t:06.2f}'),'size':[2560,1440]})
            report['native'][t]=picked
        p.locator('#scrub').evaluate('e=>{e.value=280.54;e.dispatchEvent(new Event("input",{bubbles:true}));}')
        p.wait_for_function("()=>document.getElementById('time').value==='04:40.54 / 04:41'")
        p.locator('#rate').select_option('3')
        p.get_by_role('button',name='播放',exact=True).click()
        p.get_by_role('button',name='重播',exact=True).wait_for()
        assert p.locator('#time').evaluate('e=>e.value')=='04:41.00 / 04:41'
        report['nativeTransport3xEnd']=True
        p.close()
    assert not reqs and not errs,(reqs,errs)
    report.update({'requestErrors':reqs,'pageErrors':errs})
    (out/'r33-browser.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
    browser.close()
