"""Read the pre-existing, approved full HTML; capture original camera."""
from pathlib import Path
from base64 import b64decode
from hashlib import sha256
from playwright.sync_api import sync_playwright
import json,os
repo=Path(__file__).resolve().parents[1]
orig=Path(os.environ.get('REACH_ORIGINAL',repo.parent/'nightwatch3d-new-bird-staging/artifacts/夜鹭-沿水-完整版.html')).resolve()
out=repo/'artifacts/outlet-original';out.mkdir(parents=True,exist_ok=True)
with orig.open('rb') as f: assert sha256(f.read()).hexdigest()=='4b27ab345201b41898ce520a87438b099b1f143eb982cd2869ac6d8a0dbf69bf'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH',str(repo.parent/'.render-tools/runtime/chromium')),
  args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--autoplay-policy=user-gesture-required'])
 page=browser.new_page(offline=True,viewport={'width':352,'height':1000})
 page.set_default_timeout(180000)
 net=[];errors=[];samples={}
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 page.on('request',lambda r:net.append(r.url[:80]) if r.url.startswith(('http:','https:')) else None)
 page.goto(orig.as_uri()+'?pose-only=1&guest-audit=1',wait_until='commit')
 page.wait_for_function("()=>window.reachReview?.guests||document.querySelector('#notice')?.textContent",polling=200)
 assert not errors,errors
 def shot(t,size):
  r=page.evaluate("""([t,w])=>{reachReview.sample(t,true);const q=document.querySelector('canvas');
   return {width:q.width,image:q.toDataURL(),guest:reachReview.guests.describe()}}""",[t,size])
  assert r['width']==size,r['width']
  blob=b64decode(r.pop('image').split(',')[1]);key=f'{t:06.2f}-{size}.png';(out/key).write_bytes(blob)
  r['hash']=sha256(blob).hexdigest();samples[key]=r
  print('BASE',key,r['hash'][:12],flush=True)
 for t in (82.00,103.80,119.90,125.30,198.64,256.24,272,274.50,275.15,275.56,277.36,278.40,279.52,280.86,281):
  shot(t,768)
 page.set_viewport_size({'width':1280,'height':990})
 page.wait_for_function("document.querySelector('canvas').width===2560",polling=200)
 for t in (279.52,281):
  shot(t,2560)
 browser.close();assert not net and not errors,(net,errors)
(out/'baseline.json').write_text(json.dumps(samples,ensure_ascii=False,indent=2))
