"""Check the combined HTML's true actor and wind phases, including scrubs."""
from hashlib import sha256
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

cwd=Path.cwd()
path=Path(os.environ.get('REACH_HTML',cwd/'artifacts/夜鹭-沿水-宽河段-R3.2审阅版.html')).resolve()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH',str(cwd.parent/'.render-tools/runtime/chromium')),
        args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
    def open_one(extra=''):
        page=b.new_page(offline=True,viewport={'width':560,'height':710})
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        page.on('request',lambda r:requests.append(r.url) if r.url.startswith(('http://','https://')) else None)
        page.goto(path.as_uri()+'?review&pose-only&crown-audit'+extra,wait_until='commit',timeout=180000)
        page.wait_for_function('()=>!!window.reachReview?.crown',timeout=180000)
        return page
    errors,requests=[],[]
    def sample(page,t):
        a=page.evaluate('t=>{reachReview.sample(t,false);return reachReview.crown()}',t)
        assert list(map(len,a))==[2,2,3,1,0],list(map(len,a))
        values=[v for actor in a for v in actor]
        assert max(v['rootDrift'] for v in values)==0
        assert sum(v['risks'] for v in values)==0
        return a
    on=open_one()
    checks=[22.05,23.45,24.21,26.20,72.84,124.40,126.88,127.98,209.4,216.47,256.24,265.80]
    full={t:sample(on,t) for t in checks}
    for t in [216.47,127.98,22.05]:
        assert sample(on,t)==full[t],t
    on.close()
    off=open_one('&no-crown-wind')
    for t in [22.05,124.40,127.98,216.47,256.24]:
        zero=sample(off,t)
        for old,new in zip(zero,full[t]):
            for a,v in zip(old,new):
                assert a['tipDrift']==0
                assert (a['action'],a['orient'])==(v['action'],v['orient']), (t,a['name'])
    off.close()
    assert not errors and not requests,(errors,requests)
    summary=[{'film':t,'tipMotionByActor':[max((x['tipDrift'] for x in slot),default=0.) for slot in full[t]]}
              for t in checks]
    assert max(max(row['tipMotionByActor']) for row in summary)>.01
    print(json.dumps({'html':sha256(path.read_bytes()).hexdigest(),'rootsPinned':True,
        'poseActionsPreserved':True,'rewindsExact':3,'rows':summary,'network':requests,'errors':errors},ensure_ascii=False,indent=2))
    b.close()
