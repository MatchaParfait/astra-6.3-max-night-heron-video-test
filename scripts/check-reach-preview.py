"""Offline visual blocking checks. Draw terrain/frames, not a production render."""
import os
import json
from pathlib import Path
from base64 import b64decode
from playwright.sync_api import sync_playwright
cwd=Path.cwd()
url=Path(os.environ.get('REACH_HTML',str(cwd/'artifacts/夜鹭-宽河段-空间与接力预演.html'))).resolve().as_uri()
out=Path(os.environ.get('REACH_PROOF_DIR',str(cwd/'artifacts/reach-proof'))).resolve()
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    binary=os.environ.get('CHROMIUM_PATH',str(cwd.parent/'.render-tools/runtime/chromium'))
    b=p.chromium.launch(executable_path=binary,
        args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
    page=b.new_page(viewport={'width':816,'height':705},offline=True)
    page.set_default_timeout(180000)
    external,errors=[],[]
    page.on('request',lambda req:external.append(req.url) if req.url.startswith(('http://','https://')) else None)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
    extra=('&art=1' if os.environ.get('REACH_ART') else '')+('&acting=1' if os.environ.get('REACH_ACTING') else '')
    page.goto(url+'?review=1&pose-only=1'+extra,wait_until='commit',timeout=180000)
    page.wait_for_function('()=>!!window.reachReview',timeout=180000)
    checks=[float(v) for v in os.environ.get('REACH_CHECKS','82,141,217,236,182,186,205,242,256.24,257.2,265,0,52,195.2,280').split(',')]
    summary={}
    for t in checks:
        o=page.evaluate("""t=>{const point=reachReview.sample(t);
            return {point,img:document.querySelector('canvas').toDataURL('image/jpeg',.86)};
        }""",t)
        (out/f'{t:06.2f}.jpg').write_bytes(b64decode(o['img'].split(',')[1]))
        summary[str(t)]=o['point']
        names=[x['n'] for x in o['point']['identities'] if x['seen'] and x['d']<8.5 and not x['opaque']]
        print(t,'clear near heads:',len(names),names,flush=True)
    (out/'probes.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2))
    assert summary.get('82.0',{'near':0})['near']==0,'The wide area reads as another group of near birds'
    assert summary.get('280.0',{'near':0})['near']==0,'The closing inlet should not gather the cast again'
    runtime=page.evaluate('reachReview.metadata.runtime')
    end=f'{int(runtime)//60:02}:{int(runtime)%60:02}'
    rewinds=page.evaluate("""()=>{const p=reachReview.sample,t=[182,217,236,257.2];const a=t.map(v=>JSON.stringify(p(v,false)));
      return [3,2,1,0].map(i=>JSON.stringify(p(t[i],false))===a[i]);}""")
    assert all(rewinds),rewinds
    default=page.evaluate('reachReview.metadata')
    print('camera/acting package:',default,flush=True)
    page.get_by_role('button',name='成年 · 接镜',exact=True).click()
    assert page.locator('#time').evaluate('e=>e.value')==f'03:25.00 / {end}'
    page.locator('#scrub').evaluate("(e,t)=>{e.value=t;e.dispatchEvent(new Event('input'));}",runtime-.8)
    page.locator('#rate').select_option('3')
    page.get_by_role('button',name='播放',exact=True).click()
    page.get_by_role('button',name='重播',exact=True).wait_for()
    assert page.locator('#time').evaluate('e=>e.value')==f'{end}.00 / {end}'
    assert not external and not errors,(external,errors)
    print('PASS true file playback, offline network block, rewind, chapter seek, 3x end; actor placeholder and visual framing require independent screening.')
    b.close()
