"""Offline A/B verification for an optional swimmer. Fixed wall clock exercises
the actual 1x and 3x transports; it is not a measurement of GPU throughput."""
from base64 import b64decode
from hashlib import sha256
import json
from pathlib import Path
import os,re,sys
from playwright.sync_api import sync_playwright

cwd=Path.cwd()
file=Path(os.environ.get('REACH_HTML',cwd/'artifacts/夜鹭-沿水-浮游动作-原速AB.html')).resolve()
out=Path(os.environ.get('SWIM_QA',cwd/'artifacts/qa/swim'))
out.mkdir(parents=True,exist_ok=True)
baseline=os.environ.get('REACH_ORIGINAL')
digest=lambda b:sha256(b).hexdigest()
sound=re.search(rb'id="bridge-audio-asset".*?>([A-Za-z0-9+/=]+)</script>',file.read_bytes())
assert sound and digest(b64decode(sound[1]))=='af27eb0e3b25952896b7136a98cab9c80243fd8f4169ba2accfa0143bc667ca6'

CLOCK="""(()=>{
  let tick=1000,callbacks=[];
  Object.defineProperty(performance,'now',{value:()=>tick});
  window.requestAnimationFrame=fn=>callbacks.push(fn);
  window.atClock=t=>{
    tick=t;const queue=callbacks;callbacks=[];for(const fn of queue)fn(tick);
    return document.querySelector('#time').value;
  };
})()"""
errors,external=[],[]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH',str(cwd.parent/'.render-tools/runtime/chromium')),
      args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
    def load(path,query,width):
        p=b.new_page(viewport={'width':width,'height':830},offline=True)
        p.add_init_script(CLOCK)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        p.on('request',lambda r:external.append(r.url) if r.url.startswith(('http://','https://')) else None)
        p.goto(path.as_uri()+'?'+query,timeout=180000)
        p.wait_for_function('()=>window.reachReview && document.querySelector("canvas").width>300',polling=60,timeout=180000)
        assert not errors,errors
        return p
    report={'sha256':digest(file.read_bytes())}
    if '--pixels-only' not in sys.argv:
        page=load(file,'swim-audit=1&pose-only=1',1280)
        assert page.evaluate('()=>document.querySelector("canvas").width')==2560
        assert page.evaluate('()=>reachReview.metadata.runtime')==281
        captures=page.evaluate("""()=>{
          const by=id=>document.getElementById(id),roll=[];
          by('swim-replay').click();
          if(by('rate').value!=='1')throw Error('Not 1x playback');
          for(let i=0;i<=600;i++){
            const stamp=atClock(1000+1000*i/60);
            roll.push({t:85.6+i/60,stamp,pose:reachReview.swim(i%30===0)});
          }
          by('play').click();atClock(11000);
          if(by('time').value!=='01:35.60 / 04:41')throw Error('Clock drift');
          return roll;
        }""")
        (out/'frames.json').write_text(json.dumps(captures,ensure_ascii=False))
        def seen(point):return all(abs(x)<1 for x in point['ndc'])
        points=['bill','head','tail','body']
        visible=[r for r in captures if any(seen(r['pose'][k]) for k in points)]
        full=[r for r in visible if all(seen(r['pose'][k]) for k in points)]
        assert 2<len(full)/60<5 and 4<len(visible)/60<9
        assert all(r['pose']['ground']==0 for r in captures)
        assert not [r for r in visible for k in points if r['pose'][k]['opaque'] is not None]
        assert all(not seen(r['pose']['body']) or r['pose']['body']['ndc'][0]>.34 for r in visible)
        ys=lambda k:[r['pose'][k]['world'][1] for r in visible]
        footMin=min(s['minY'] for r in visible for s in r['pose']['soles'])
        footMax=max(s['maxY'] for r in visible for s in r['pose']['soles'])
        assert footMax<-.07 and min(ys('bill'))>.04
        pos=[r['pose']['body']['world'] for r in visible]
        velocities=[(y[0]-x[0])*60 for x,y in zip(pos,pos[1:])]
        assert min(velocities)>.08 and max(velocities)<1.08
        report.update({'firstLast':[visible[0]['t'],visible[-1]['t']],'entire':[full[0]['t'],full[-1]['t']],
          'fixedClockPoses':len(captures),'soleY':[footMin,footMax],'billY':[min(ys('bill')),max(ys('bill'))],
          'tailY':[min(ys('tail')),max(ys('tail'))],'forwardRange':[min(velocities),max(velocities)],
          'minBodyX':min(.5+.5*r['pose']['body']['ndc'][0] for r in full)})
        print(report,flush=True)
        page.close()
    if '--poses-only' not in sys.argv:
        page=load(file,'review=1&swim-audit=1',816)
        frames={}
        def save(name):
            canvas=page.evaluate('()=>document.querySelector("canvas").toDataURL()')
            data=b64decode(canvas.split(',')[1])
            (out/(name+'.png')).write_bytes(data)
            frames[name]=digest(data)
            print(name,frames[name][:14],flush=True)
            return frames[name]
        def pump(ms):
            return page.evaluate('t=>atClock(t)',ms)
        def click(button):
            page.evaluate('s=>document.getElementById(s).click()',button)
        def seek(t,ms):
            page.evaluate("""t=>{const s=document.getElementById('scrub');s.value=t;
              s.dispatchEvent(new Event('input',{bubbles:true}));}""",t)
            return pump(ms)
        click('swim-replay')
        for dt in (0,1410,2080,3160,3710,4680,5550,6630,8280):
            stamp=pump(1000+dt)
            save('x1-'+stamp[:8].replace(':','_'))
        click('play')
        assert seek(88.76,9510)=='01:28.76 / 04:41'
        still=save('reverse')
        assert still==frames['x1-01_28.76']
        click('swim-ab');pump(9520)
        assert not page.evaluate('()=>reachReview.swim()')
        before=save('absent')
        assert still!=before
        click('swim-ab');pump(9530)
        assert still==save('restored')
        seek(85.76,9550)
        page.evaluate("""()=>{const e=document.getElementById('rate');e.value='3';e.dispatchEvent(new Event('change'))}""")
        click('play')
        assert pump(10550)=='01:28.76 / 04:41'
        assert still==save('x3')
        click('play')
        for t in [82,84,97,124.6]:
            seek(t,10700+t)
            clear=save('clear-'+str(t))
            click('swim-ab');pump(10701+t)
            assert clear==save('absent-'+str(t))
            click('swim-ab')
        page.close()
        if baseline:
            page=load(Path(baseline).resolve(),'review=1&pose-only=1',816)
            for t in (82,88.76,124.6):
                page.evaluate('t=>reachReview.sample(t,true)',t)
                expected=before if t==88.76 else frames['clear-'+str(t)]
                assert expected==save('original-'+str(t))
            page.close()
        report['checksums']=frames
    assert not errors and not external,(errors,external)
    (out/('poses.json' if '--poses-only' in sys.argv else 'checks.json')).write_text(json.dumps(report,indent=2))
    b.close()
