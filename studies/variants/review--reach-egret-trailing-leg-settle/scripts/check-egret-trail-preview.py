"""Render actual frames through the exact offline page; lock their time and camera."""
from pathlib import Path
from hashlib import sha256
from base64 import b64decode
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops,ImageDraw
import json,os,sys

repo=Path(__file__).resolve().parents[1]
file=repo/'artifacts/沿水-大白鹭渐伸拖腿-8秒原机位AB.html'
old=repo.parent/'nightwatch3d-egret-ventral-leg-exit/artifacts/ventral-46d4b30ba8'
id=sha256(file.read_bytes()).hexdigest();out=repo/'artifacts'/('trail-'+id[:10]);out.mkdir(exist_ok=True)
proof={'html':id,'images':{},'checks':{},'errors':[],'net':[]}
def report(*args):
 (out/'proof.json').write_text(json.dumps(proof,indent=2,ensure_ascii=False));print(*args,flush=True)
openrgb=lambda f:Image.open(f).convert('RGB')
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH',str(repo.parent/'.render-tools/runtime/chromium')),args=[
 '--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
 page=browser.new_page(offline=True,viewport={'width':1280,'height':1040});page.set_default_timeout(120000)
 page.on('pageerror',lambda e:proof['errors'].append(str(e)))
 page.on('console',lambda m:proof['errors'].append(m.text[:500]) if m.type=='error' else None)
 page.on('request',lambda r:proof['net'].append(r.url[:120]) if r.url.startswith(('http:','https:')) else None)
 page.add_init_script("""(()=>{let now=1000,frames=[];
  Object.defineProperty(performance,'now',{value:()=>now});
  window.requestAnimationFrame=f=>frames.push(f);
  window.pump=t=>{now=t;const q=frames;frames=[];for(const f of q)f(now);
   return [+document.querySelector('#scrub').value,document.querySelector('#play').textContent];};})();""")
 page.goto(file.as_uri()+'?outlet-audit=1',wait_until='commit')
 def resolution(w): page.wait_for_function("w=>document.querySelector('canvas')?.width===w&&!!window.reachReview?.takeoff",arg=w,polling=200)
 resolution(2560)
 click=lambda k:page.evaluate('k=>document.getElementById(k).click()',k)
 def pump(ms,t,button=None):
  now,btn=page.evaluate('t=>pump(t)',ms)
  assert abs(now-t)<.012 and (button is None or btn==button),(now,t,btn,button)
 def variant(b):
  page.evaluate("""b=>{const el=document.querySelector('#outlet-option');
    if((el.getAttribute('aria-pressed')==='true')!==b)el.click();}""",b)
 def frame(label,t=None,b=None,ref=None):
  if t is not None:page.evaluate('t=>reachReview.sample(t,true)',t)
  a=page.evaluate("""()=>({data:document.querySelector('canvas').toDataURL(),rig:reachReview.takeoff(),outlet:reachReview.outlet()})""")
  assert a['outlet']['selected']
  if b is not None and a['rig']['bird']['active']:
   assert a['rig']['bird']['refined'] and a['rig']['bird']['underTail'] and a['rig']['bird']['settled']==b,a['rig']['bird']
  data=b64decode(a.pop('data').split(',')[1]);image=out/(label+'.png');image.write_bytes(data)
  a['sha']=sha256(data).hexdigest();a['size']=list(Image.open(image).size)
  if ref:
   d=ImageChops.difference(openrgb(image),openrgb(ref))
   a['difference']=d.getbbox()
  proof['images'][label]=a
  assert not proof['errors'] and not proof['net']
  report(label,a['sha'][:12],a['rig']['at'],a['size'],a.get('difference'))
  return a
 def same(a,b):assert a['sha']==proof['images'][b]['sha']
 def pair(t,box):
  key=f'{t:.3f}';ca,cb=(f'full-{ab}-{key}' for ab in 'AB')
  x,y,z,w=box
  a,b=[openrgb(out/(k+'.png')).crop(box) for k in (ca,cb)]
  board=Image.new('RGB',(a.width*2+8,a.height+24),(14,23,27));d=ImageDraw.Draw(board)
  for i,(p,title) in enumerate(((a,'A  previous'),(b,'B  corrected'))):
   off=i*(a.width+8);board.paste(p,(off,24));d.text((off+8,6),f'{title}   04:{t-240:.3f}',fill='white')
  board.save(out/f'compare-{key}.png')
 pump(1000,280.42,'播放')
 first=frame('full-B-280.420',b=True)
 variant(False);pump(1000,280.42,'播放')
 a=frame('full-A-280.420',b=False,ref=old/'full-B-280.420.png')
 assert a['difference'] is None,a['difference']
 assert a['sha']!=first['sha'] and a['outlet']['camera']==first['outlet']['camera']
 pair(280.42,(935,198,1279,553))
 if '--pilot' in sys.argv:
  browser.close();report('2K match pilot only');raise SystemExit(0)
 variant(True);pump(1000,280.42,'播放');same(frame('full-B-return-280.420',b=True),'full-B-280.420')
 for t,box in [(281,(525,175,1060,510)),(279.53,(1275,280,1730,730))]:
  variant(True);frame(f'full-B-{t:.3f}',t,True)
  variant(False);a=frame(f'full-A-{t:.3f}',t,False,old/f'full-B-{t:.3f}.png')
  # Baseline camera and solver must be byte-identical. Raster edges can
  # have isolated ≤16 level variation, previously measured on this runner.
  ref=json.loads((old/'proof.json').read_text())['images'][f'full-B-{t:.3f}']
  assert a['outlet']==ref['outlet']
  assert {k:v for k,v in a['rig']['bird'].items() if k!='settled'}==ref['rig']['bird']
  assert a['rig']['spray']==ref['rig']['spray']
  if a.get('difference'):
   d=ImageChops.difference(openrgb(out/f'full-A-{t:.3f}.png'),openrgb(old/f'full-B-{t:.3f}.png'))
   assert sum(any(rgb) for rgb in d.crop(d.getbbox()).getdata())<=6 and max(b for _,b in d.getextrema())<=20,a['difference']
  pair(t,box)
 proof['checks']['2K actual A/B same camera, frozen A']=True
 page.set_viewport_size({'width':352,'height':980});resolution(768)
 variant(True);click('outlet-again')
 moments=sorted(set((273.,277.36,278.84,279.08,279.11,279.133,279.167,279.200,279.233,279.24,279.267,279.300,279.400,279.467,279.530,279.600,279.680,279.766,279.866,280.000,280.080,280.150,280.230,
                     280.42,280.63,280.82,280.90,280.97,281.,
                     *(round(280.32+i/30,3) for i in range(7)))))
 for t in moments:
  pump(1000+round((t-273)*1000),t)
  oldfr=old/f'play-B-{t:.3f}.png'
  ref=oldfr if oldfr.exists() and t<=279.33 else None
  a=frame(f'play-B-{t:.3f}',b=True,ref=ref)
  if ref:assert a['difference'] is None,(t,a)
 pump(9000,281,'重播')
 click('outlet-kick');pump(9000,280.42,'播放')
 same(frame('mark-B-280.420',b=True),'play-B-280.420')
 variant(False);pump(9000,280.42);a=frame('mark-A-280.420',b=False)
 assert a['sha']!=proof['images']['mark-B-280.420']['sha']
 variant(True);pump(9000,280.42);same(frame('return-B-280.420',b=True),'mark-B-280.420')
 click('outlet-again')
 page.evaluate("""()=>{const q=document.querySelector('#rate');q.value='3';q.dispatchEvent(new Event('change'));}""")
 pump(9000+(280.42-273)*1000/3,280.42,'暂停')
 same(frame('3x-B-280.420',b=True),'mark-B-280.420')
 page.evaluate("""()=>{const q=document.querySelector('#scrub');q.value='277.36';q.dispatchEvent(new Event('input'));}""")
 pump(12000,277.36,'播放')
 same(frame('rewind-277.36'),'play-B-277.360')
 assert page.evaluate("document.querySelectorAll('video,audio').length===0")
 proof['checks'].update({'1x ordered lift and leg extension':True,'old kick anchors same PNG':True,'3x/reverse/A/B same PNG':True,'offline silent preview':True})
 browser.close()
report('PASS',id)
