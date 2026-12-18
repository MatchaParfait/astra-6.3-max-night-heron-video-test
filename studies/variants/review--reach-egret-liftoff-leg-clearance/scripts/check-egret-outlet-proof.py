"""Check the output of scripts/egret-outlet-proof.mjs on the same canvas.
The ordered samples use the real 1× button with a controlled clock.
"""
from base64 import b64decode
from hashlib import sha256
from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
import json,os,sys
root=Path(__file__).resolve().parents[1]
file=root/'artifacts/沿水-白鹭水口尺度-8秒对照.html'
original=root/'artifacts/outlet-original'
out=root/'artifacts/outlet-qa';out.mkdir(exist_ok=True)
report={'candidate':sha256(file.read_bytes()).hexdigest(),'checks':{},'frames':{},'errors':[],'network':[]}
def log(*args):
 (out/'checks.json').write_text(json.dumps(report,indent=2,ensure_ascii=False));print(*args,flush=True)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH',str(root.parent/'.render-tools/runtime/chromium')),args=[
  '--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
 page=browser.new_page(offline=True,viewport={'width':352,'height':960});page.set_default_timeout(55000)
 page.on('pageerror',lambda e:report['errors'].append(str(e)))
 page.on('console',lambda m:report['errors'].append(m.text) if m.type=='error' else None)
 page.on('request',lambda r:report['network'].append(r.url[:150]) if r.url.startswith(('http:','https:')) else None)
 page.add_init_script("""(()=>{let now=1000,frames=[];
 Object.defineProperty(performance,'now',{value:()=>now});
 window.requestAnimationFrame=f=>frames.push(f);
 window.pump=t=>{now=t;const q=frames;frames=[];for(const f of q)f(now);
 return [+document.querySelector('#scrub').value,document.querySelector('#play').textContent];};})();""")
 print('browser open',flush=True)
 page.goto(file.as_uri()+'?outlet-audit=1&guest-audit=1',wait_until='commit')
 print('page commit',flush=True)
 page.wait_for_function("()=>!!window.reachReview?.outlet||document.querySelector('#notice')?.textContent",polling=200)
 print('page ready',report['errors'],flush=True)
 assert not report['errors']
 click=lambda k:page.evaluate('k=>document.getElementById(k).click()',k)
 width=lambda w:page.evaluate('()=>document.querySelector("canvas").width')==w
 def pump(ms,t,state=None):
  at,btn=page.evaluate('t=>pump(t)',ms)
  assert abs(at-t)<.011 and (not state or btn==state),(ms,t,state,at,btn)
 def set_variant(variant):
  page.evaluate("""b=>{const el=document.querySelector('#outlet-option');
   if((el.getAttribute('aria-pressed')==='true')!==b)el.click();}""",variant=='B')
 def shot(name,t=None,original_time=None,w=768):
  if t is not None:page.evaluate('t=>reachReview.sample(t,true)',t)
  assert width(w)
  audit=page.evaluate("()=>({image:document.querySelector('canvas').toDataURL(),state:reachReview.outlet(),guests:reachReview.guests.describe()})")
  buf=b64decode(audit.pop('image').split(',')[1]);path=out/(name+'.png');path.write_bytes(buf)
  audit['size']=w;audit['hash']=sha256(buf).hexdigest()
  if original_time is not None:
   before=original/f'{original_time:06.2f}-{w}.png'
   audit['difference']=ImageChops.difference(Image.open(before).convert('RGB'),Image.open(path).convert('RGB')).getbbox()
  report['frames'][name]=audit
  assert not report['errors'] and not report['network'],(report['errors'],report['network'])
  log(name,audit['hash'][:12],audit.get('difference'),audit['state']['selected'])
  return audit
 page.wait_for_function("document.querySelector('canvas').width===768",polling=200,timeout=20000)
 print('canvas ready',flush=True)
 pump(1000,281,'重播')
 for name,b in [('B',True),('A',False)]:
  set_variant(name);q=shot(name+'-281',281,281)
  assert q['state']['selected']==b and q['state']['legacy']!=b and bool(q['difference'])==b
  shot(name+'-277.36',277.36,277.36)
  shot(name+'-279.52',279.52,279.52)
  if '--pilot' in sys.argv or name=='A':continue
  for t in (82,103.80,119.90,125.3,198.64,256.24,272,274.50,275.15,275.56):
   q=shot(f'{name}-{t:06.2f}',t,t)
   assert q['difference'] is None,(t,q['difference'])
 if '--pilot' not in sys.argv:
  # No pixel changes at the offscreen switch, either direction.
  for t in (271.98,272,272.02):
   set_variant('A');a=shot(f'gate-A-{t:.3f}',t)
   set_variant('B');b=shot(f'gate-B-{t:.3f}',t)
   assert a['hash']==b['hash'] and b['state']['selected']==(t>=272),(t,a,b)
  set_variant('B')
  click('outlet-again')
  pump(1000,274.70,'暂停')
  for t in (274.70,275.42,275.60,275.68,275.75,275.88,276.10,276.40,276.70,277.36,279.52,281):
   pump(1000+round((t-274.70)*1000),t)
   q=shot(f'play-{t:06.2f}')
   if t in (277.36,279.52,281):
    key=f'B-{t:g}'
    assert q['hash']==report['frames'][key]['hash'],(key,t,q['hash'])
  assert page.evaluate("document.getElementById('play').textContent==='重播'")
  # Changing A/B during the same freeze, then jumping backwards, must
  # reset both the waterline and old/revised scenery.
  click('outlet-mark');pump(8000,281,'重播')
  assert shot('switch-B')['hash']==report['frames']['B-281']['hash']
  click('outlet-option');pump(8000,281,'重播')
  assert shot('switch-A')['hash']==report['frames']['A-281']['hash']
  click('outlet-option');click('outlet-again')
  page.evaluate("""()=>{const q=document.querySelector('#rate');q.value='3';q.dispatchEvent(new Event('change'));}""")
  pump(8000,274.70,'暂停');pump(9606.6666666667,279.52,'暂停')
  assert shot('3x-B-279.52')['hash']==report['frames']['B-279.52']['hash']
  click('outlet-mark');pump(10000,281,'重播')
  page.set_viewport_size({'width':1280,'height':980});page.wait_for_function("document.querySelector('canvas').width===2560",polling=160)
  for t,which in [(281,'B-281-2k'),(279.52,'B-279.52-2k')]:
   q=shot(which,t,t,2560)
   assert q['guests'][0]['id']=='egret' and all(p['blocked'] is None for p in q['guests'][0]['points'])
   assert q['difference'][0]-q['guests'][0]['box'][2]>100,q
   a=report['frames']['A-281' if t==281 else 'A-279.52']['guests']
   b=q['guests']
   assert a==b,(t,a,b)
  report['checks']={'1x':True,'3x':True,'reverse':True,'same-frame AB':True,'offscreen cut':True,'2k':True,'offline':True}
 browser.close()
log('PASS',report['candidate'])
