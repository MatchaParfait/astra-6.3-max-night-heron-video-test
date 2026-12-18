"""Replay and snapshot the same short HTML. Timing is scripted, not live FPS."""
from pathlib import Path
from hashlib import sha256
from base64 import b64decode
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
import json,os,sys
repo=Path(__file__).resolve().parents[1]
file=repo/'artifacts/沿水-大白鹭浅水起飞-8秒原机位AB.html'
base=repo.parent/'nightwatch3d-egret-outlet-scale/artifacts/outlet-qa'
digest=sha256(file.read_bytes()).hexdigest();out=repo/'artifacts'/('takeoff-'+digest[:10]);out.mkdir(exist_ok=True)
report={'html':digest,'frames':{},'network':[],'errors':[],'controls':{}}
def log(*args):
 (out/'proof.json').write_text(json.dumps(report,indent=2,ensure_ascii=False));print(*args,flush=True)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH',str(repo.parent/'.render-tools/runtime/chromium')),args=[
 '--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
 page=browser.new_page(offline=True,viewport={'width':352,'height':960});page.set_default_timeout(120000)
 page.on('pageerror',lambda e:report['errors'].append(str(e)))
 page.on('console',lambda m:report['errors'].append(m.text[:500]) if m.type=='error' else None)
 page.on('request',lambda r:report['network'].append(r.url[:120]) if r.url.startswith(('http:','https:')) else None)
 page.add_init_script("""(()=>{let now=1000,frames=[];
 Object.defineProperty(performance,'now',{value:()=>now});
 window.requestAnimationFrame=f=>frames.push(f);
 window.pump=t=>{now=t;const q=frames;frames=[];for(const f of q)f(now);
 return [+document.querySelector('#scrub').value,document.querySelector('#play').textContent];};})();""")
 page.goto(file.as_uri()+'?outlet-audit=1&guest-audit=1',wait_until='commit')
 page.wait_for_function("()=>window.reachReview?.takeoff||document.querySelector('#notice')?.textContent",polling=200)
 assert not report['errors'],report['errors']
 page.wait_for_function("document.querySelector('canvas').width===768",polling=200)
 click=lambda k:page.evaluate('k=>document.getElementById(k).click()',k)
 def pump(ms,t,state=None):
  at,btn=page.evaluate('t=>pump(t)',ms)
  assert abs(at-t)<.012 and (state is None or state==btn),(ms,t,at,btn,state)
 def variant(b):
  page.evaluate("""b=>{const el=document.querySelector('#outlet-option');
 if((el.getAttribute('aria-pressed')==='true')!==b)el.click();}""",b)
 def frame(name,t=None,reference=None):
  if t is not None:page.evaluate('t=>reachReview.sample(t,true)',t)
  q=page.evaluate("""()=>({shot:document.querySelector('canvas').toDataURL(),rig:reachReview.takeoff(),outlet:reachReview.outlet()})""")
  buf=b64decode(q.pop('shot').split(',')[1]);path=out/(name+'.png')
  path.write_bytes(buf);q['sha']=sha256(buf).hexdigest()
  if reference:
   d=ImageChops.difference(Image.open(path).convert('RGB'),Image.open(base/reference).convert('RGB'))
   q['diff']=d.getbbox()
  report['frames'][name]=q
  assert not report['errors'] and not report['network'],(report['errors'],report['network'])
  log(name,q['sha'][:12],q['rig']['at'],q['rig']['spray']['drops'],q.get('diff'))
  return q
 if '--pilot' in sys.argv:
  for t in (278.80,279.03,279.13,279.25,279.61,281):
   frame(f'B-{t:.2f}',t)
 else:
  for t in (279.07,279.25,279.53,281):
   frame(f'priority-{t:.2f}',t)
  for t,r in ((275.56,'B-275.56.png'),(277.36,'B-277.36.png'),(279.52,'B-279.52.png'),(281,'B-281.png')):
   variant(False)
   q=frame(f'A-{t:.2f}',t,r)
   assert q['diff'] is None and q['outlet']['selected'] and not q['rig']['bird']['active'],(t,q['diff'])
  variant(True)
  q=frame('B-before-277.36',277.36,'B-277.36.png')
  assert q['diff'] is None and q['outlet']['selected'] and not q['rig']['bird']['active']
  click('outlet-again')
  marks=(273.0,275.56,277.36,278.68,278.84,279.05,279.08,279.11,279.15,279.24,279.40,
         279.53,279.68,280.08,280.68,281.0)
  for t in marks:
   pump(1000+round((t-273)*1000),t)
   q=frame(f'play-{t:.2f}')
   if t<=278.10:assert not q['rig']['bird']['active']
  pump(9000,281,'重播')
  click('outlet-mark');pump(9700,279.24)
  before=frame('mark-B')
  assert before['sha']==report['frames']['play-279.24']['sha']
  variant(False);pump(9700,279.24)
  q=frame('mark-A');assert q['outlet']['selected'] and not q['rig']['bird']['active'] and before['sha']!=q['sha']
  variant(True);pump(9800,279.24)
  assert frame('mark-B-return')['sha']==before['sha']
  click('outlet-again')
  page.evaluate("""()=>{const q=document.querySelector('#rate');q.value='3';q.dispatchEvent(new Event('change'));}""")
  pump(9800,273,'暂停');pump(11880,279.24,'暂停')
  assert frame('3x-B')['sha']==before['sha']
  page.evaluate("""()=>{const q=document.querySelector('#scrub');q.value='277.36';q.dispatchEvent(new Event('input'));}""")
  pump(12000,277.36,'播放')
  assert frame('rewind-B')['sha']==report['frames']['B-before-277.36']['sha']
  assert page.evaluate("document.querySelectorAll('audio,video').length===0&&!document.getElementById('bridge-audio-asset')")
  page.set_viewport_size({'width':1280,'height':990})
  page.wait_for_function("document.querySelector('canvas').width===2560",polling=200)
  for t in (279.11,279.53,281.0):frame(f'full-{t:.2f}',t)
  report['controls']={'1x':True,'3x':True,'reverse':True,'A/B':True,'offline':True,'2560x1440':True}
 browser.close()
log('PASS',digest)
