"""Test the real slider's pixel output, not only the head/root pose probe."""
from hashlib import sha256
import base64
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

cwd=Path.cwd()
path=Path(os.environ.get('REACH_HTML',str(cwd/'artifacts/夜鹭-沿水-宽河段-R3.1审阅版.html'))).resolve()

with sync_playwright() as w:
    b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH',str(cwd.parent/'.render-tools/runtime/chromium')),
        args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
    page=b.new_page(viewport={'width':352,'height':710},offline=True)
    errors,external=[],[]
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:external.append(r.url) if r.url.startswith(('http://','https://')) else None)
    page.goto(path.as_uri(),wait_until='commit',timeout=180000)
    page.wait_for_function('()=>!!window.reachReview',timeout=180000)
    page.wait_for_function('()=>document.querySelector("canvas").width===768',timeout=180000)
    def frame(t):
        got=page.evaluate("""t=>new Promise(done=>{const s=document.getElementById('scrub');s.value=t;
          s.dispatchEvent(new Event('input',{bubbles:true}));
          requestAnimationFrame(()=>requestAnimationFrame(()=>{const c=document.querySelector('canvas');
           done({time:document.querySelector('#time').value,size:[c.width,c.height],data:c.toDataURL('image/png')});
          }));
        })""",t)
        minute=int(t)//60
        second=t-minute*60
        assert got['time']==f'{minute:02}:{second:05.2f} / 04:41',got['time']
        assert got['size']==[768,432],got['size']
        return sha256(base64.b64decode(got['data'].split(',',1)[1])).hexdigest()
    go={}
    def record(label,t):
        got=frame(t)
        go[label]={'time':t,'hash':got}
        return got
    early=record('fresh to shoal',38.36)
    assert record('same frame again',38.36)==early
    dip=record('fresh to water touch',52.12)
    flight=record('early to airborne transfer',91.74)
    mid=record('first slow motion',124.68)
    assert record('slow motion to shoal',38.36)==early
    frame(124.68)
    assert record('slow motion to water touch',52.12)==dip
    late=record('first late dance',256.24)
    assert record('late dance to shoal',38.36)==early
    frame(256.24)
    assert record('late dance to water touch',52.12)==dip
    frame(256.24)
    assert record('late dance to airborne transfer',91.74)==flight
    assert record('airborne transfer to late dance',256.24)==late
    assert record('late dance to slow motion',124.68)==mid
    restart=record('outlet',280.10)
    frame(38.36)
    assert record('shoal to outlet',280.10)==restart
    assert not errors and not external,(errors,external)
    print(json.dumps({'html':sha256(path.read_bytes()).hexdigest(),'canvas':[768,432],
      'exactLosslessDraws':go,'requestErrors':external,'pageErrors':errors},ensure_ascii=False,indent=2))
    b.close()
