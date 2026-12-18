"""Exercise the exported A/B late-lift HTML itself, without a web server."""
from base64 import b64decode
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
import json, os, sys

root = Path.cwd()
doc = (root/'artifacts/shoal-macro/沿水-抬鱼后特写-AB.html').resolve()
digest = sha256(doc.read_bytes()).hexdigest()
if 'EXPECTED_SHA' in os.environ:
    assert digest == os.environ['EXPECTED_SHA']
out = doc.parent/('proof-'+digest[:10]); out.mkdir(exist_ok=True)
w = int(os.getenv('WIDTH','544'))
samples = [float(x) for x in sys.argv[1:]] or [
    0.,4.86,5.28,5.49,5.57,5.63,5.659,5.674,5.80,5.90,5.99,6.08,6.17,6.30,6.43,6.53,
    6.60,6.74,6.83,6.95,7.06,7.19,7.35,7.48,7.65,7.90,8.17,8.42,8.71,9.15,9.63,10.39,10.40,11.3041
]
info = {'sha':digest, 'width':w, 'errors':[], 'network':[], 'frames':{}, 'controls':{}}
binary = Path(os.getenv('CHROMIUM',str(root.parent/'.render-tools/runtime/chromium')))
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=str(binary.resolve()) if binary.is_file() else None,
        args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
    page=browser.new_page(offline=True,viewport={'width':w+24,'height':1760})
    page.set_default_timeout(130000)
    page.on('pageerror',lambda e:info['errors'].append(str(e)[:1200]))
    page.on('console',lambda e:info['errors'].append(e.text[:1500]) if e.type=='error' else None)
    page.on('request',lambda r:info['network'].append(r.url) if r.url.startswith(('http:','https:')) else None)
    page.goto(doc.as_uri()+'?audit&pose-only'+('&review' if w<=1140 else ''),wait_until='commit')
    page.wait_for_function("()=>!!window.shoalMovie&&document.querySelector('canvas')?.width==="+str(w),polling=300)
    def frame(s,field=True,label='',draw=True):
        x=page.evaluate("""([s,newB,draw])=>{
          const m=window.shoalMovie,x=m.sample(s,newB,draw),c=document.querySelector('canvas');
          return {pose:x,pixels:draw?c.toDataURL():null};
        }""",[s,field,draw])
        a=x['pose']
        if draw:
            data=b64decode(x['pixels'].split(',')[1])
            name=('B' if field else 'A')+'-%.3f'%s+label+'-'+str(w)
            (out/(name+'.png')).write_bytes(data)
            with Image.open(BytesIO(data)) as im:
                assert im.size == (w,w*9//16)
                whites = sum(1 for v in (im.get_flattened_data() if hasattr(im,'get_flattened_data') else im.getdata()) if min(v[:3])>253)
            info['frames'][name]={'sha':sha256(data).hexdigest(),'source':a['source'],'cam':a['camera'],
                'eye':a['eye'],'fish':a['held'],'low':len(a['splash'] or []),'drops':len(a['lift'] or []),'white':whites}
            print(name,round(a['source'],6),len(data),len(a['lift'] or []),flush=True)
            assert not info['errors'] and not info['network'],info
        return a
    def seq(o):
        if isinstance(o,list):
            for v in o: yield from seq(v)
        else: yield o
    for s in samples:
        a=frame(s)
        if not sys.argv[1:] and s in [0.,5.659,6.30,7.48,8.42,11.3041]:
            t=page.evaluate('t=>window.shoalMovie.screenAt(t,false)',a['source'])
            b=frame(t,False)
            assert abs(a['source']-b['source'])<1e-8 and a['variant']==b['variant']=='a3'
            for f in ['bill','head','feet','root','collar','wing']:
                aa=list(seq(a['cast'][-1][f]));bb=list(seq(b['cast'][-1][f]))
                assert len(aa)==len(bb) and max((abs(v-k) for v,k in zip(aa,bb)),default=0)<1e-7, (s,f)
            if a['held'] is not None and b['held'] is not None:
                assert max(abs(v-k) for v,k in zip(a['held'],b['held']))<1e-7
            else:
                assert a['held'] is b['held']
            if s in [0.,11.3041]:
                units = info['frames']
                assert units['B-%.3f-%d'%(s,w)]['sha']==units['A-%.3f-%d'%(t,w)]['sha']
    if not sys.argv[1:]:
        known=os.getenv('ORIGINAL_PROOF')
        if known:
            for s in [0.,5.55,6.46,7.14,11.89189]:
                frame(s,False,'-v1')
                original=Path(known)/('B-%.3f-%d.png'%(s,w))
                assert sha256(original.read_bytes()).hexdigest()==info['frames']['A-%.3f-v1-%d'%(s,w)]['sha'],s
        page.locator('#rev').click()
        for control,t in [('raised',5.659),('bead',6.30),('face',7.48)]:
            page.locator('#'+control).click()
            actual=float(page.locator('#scrub').input_value())
            assert abs(t-actual)<.0012
            stamp=page.locator('#source-time').text_content()
            page.locator('#old').click()
            assert page.locator('#source-time').text_content()==stamp
            page.locator('#rev').click()
        for speed in ['1','.5','3']:
            page.locator('#rate').select_option(speed)
            page.locator('#scrub').evaluate("(e)=>{e.value='6.30';e.dispatchEvent(new Event('input'));}")
            page.locator('#play').click()
            page.wait_for_function("()=>+document.querySelector('#scrub').value>=6.44")
            info['controls'][speed]=float(page.locator('#scrub').input_value())
            page.locator('#play').click()
        frame(8.15,True,draw=False);frame(6.30,True,'-seek')
        assert info['frames']['B-6.300-seek-%d'%w]['sha']==info['frames']['B-6.300-%d'%w]['sha']
    assert not info['errors'] and not info['network'] and digest==sha256(doc.read_bytes()).hexdigest()
    browser.close()
(out/('lift-%d.json'%w)).write_text(json.dumps(info,ensure_ascii=False,indent=2)+'\n')
print('verified',digest,info['controls'],flush=True)
