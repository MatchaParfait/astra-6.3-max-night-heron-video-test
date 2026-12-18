"""Offline real original-camera A/B review. Deterministic transport samples, not a measured playback frame rate."""
from pathlib import Path
from hashlib import sha256
from base64 import b64decode
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops,ImageDraw
import json,os

repo=Path(__file__).resolve().parents[1]
file=repo/'artifacts/沿水-大白鹭起飞腿翼修复-8秒原机位AB.html'
baseline=repo.parent/'nightwatch3d-egret-shallow-liftoff/artifacts/takeoff-ad4ab5cec0'
digest=sha256(file.read_bytes()).hexdigest();out=repo/'artifacts'/('leg-clearance-'+digest[:10]);out.mkdir(exist_ok=True)
report={'html':digest,'frames':{},'network':[],'errors':[],'checks':{}}
def log(*args):
 (out/'proof.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)); print(*args,flush=True)

def open_image(p):return Image.open(p).convert('RGB')
def contents(a,b):return ImageChops.difference(open_image(a),open_image(b)).getbbox()
def verify_full_a(q,t):
 if t not in (279.11,279.53,281):return
 name=f'full-{t:.2f}'
 old=json.loads((baseline/'proof.json').read_text())['frames'][name]
 old_pose=old['rig']['bird']; pose={k:v for k,v in q['rig']['bird'].items() if k!='refined'}
 assert pose==old_pose and q['rig']['spray']==old['rig']['spray']
 assert q['outlet']['camera']==old['outlet']['camera']
 if q.get('diffBBox') is None:return
 # The only measured raster variation is two isolated shadow/edge pixels
 # beside the unchanged ankle. Pin the tiny ROI and the exact pose above:
 # never generalize this to an image-wide tolerance.
 diff=ImageChops.difference(open_image(out/f'full-A-{t:.2f}.png'),open_image(baseline/f'{name}.png'))
 box=diff.getbbox()
 assert t==281 and (731<=box[0]<box[2]<=734 and 346<=box[1]<box[3]<=349),box
 pixels=sum(any(rgb) for rgb in diff.crop(box).getdata())
 intensity=max(r for _,r in diff.crop(box).getextrema())
 assert pixels<=2 and intensity<=16,(pixels,intensity)
 q['boundedRasterVariance']={'pixelCount':pixels,'maxChannelDelta':intensity}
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
 page.goto(file.as_uri()+'?outlet-audit=1',wait_until='commit')
 page.wait_for_function("()=>window.reachReview?.takeoff||document.querySelector('#notice')?.textContent",polling=200)
 assert not report['errors'],report['errors']
 page.wait_for_function("document.querySelector('canvas').width===768",polling=200)
 click=lambda k:page.evaluate('k=>document.getElementById(k).click()',k)
 def pump(clock,t,label=None):
  at,btn=page.evaluate('t=>pump(t)',clock)
  assert abs(at-t)<.012 and (label is None or label==btn),(clock,t,at,btn,label)
 def variant(corrected):
  page.evaluate("""b=>{const el=document.querySelector('#outlet-option');
   if((el.getAttribute('aria-pressed')==='true')!==b)el.click();}""",corrected)
 def frame(name,t=None,reference=None,corrected=None):
  if t is not None: page.evaluate('t=>reachReview.sample(t,true)',t)
  q=page.evaluate("""()=>({shot:document.querySelector('canvas').toDataURL(),rig:reachReview.takeoff(),outlet:reachReview.outlet()})""")
  buf=b64decode(q.pop('shot').split(',')[1]);path=out/(name+'.png');path.write_bytes(buf)
  q['sha']=sha256(buf).hexdigest();q['size']=list(Image.open(path).size);report['frames'][name]=q
  assert q['outlet']['selected'],q['outlet']
  if corrected is not None and q['rig']['bird']['active']:assert q['rig']['bird']['refined']==corrected,q['rig']['bird']
  if reference:q['diffBBox']=contents(path,reference)
  assert not report['errors'] and not report['network'],(report['errors'],report['network'])
  log(name,q['sha'][:12],q['rig']['at'],q['size'],q.get('diffBBox'))
  return q
 def same(r,f):assert r['sha']==report['frames'][f]['sha'],(r['sha'],f)
 pump(1000,281,'重播')
 default=frame('default-B-281',corrected=True)
 variant(False);pump(1000,281,'重播')
 q=frame('default-A-281',reference=baseline/'play-281.00.png',corrected=False)
 assert q['diffBBox'] is None and q['sha']!=default['sha']
 variant(True);pump(1000,281,'重播');same(frame('return-B-281',corrected=True),'default-B-281')
 report['checks']['default old finish / same-frame A/B']=True
 click('outlet-again')
 dense1=[round(x,3) for x in (279.1+i/30 for i in range(10))]
 dense2=[round(x,3) for x in (280.8666667+i/30 for i in range(5))]
 marks=sorted(set([273.0,275.56,277.36,278.68,278.84,279.05,279.08,279.11,279.24,
                   279.40,279.50,279.53,279.57,279.60,279.68,280.08,280.68,281.0,*dense1,*dense2]))
 for t in marks:
  pump(1000+round((t-273)*1000),t)
  ref=baseline/f'play-{t:.2f}.png' if t in (273.0,275.56,277.36,278.68,278.84,279.05,279.08) else None
  q=frame(f'play-B-{t:.3f}',reference=ref,corrected=True)
  if ref:assert q['diffBBox'] is None,(t,q['diffBBox'])
 pump(9000,281,'重播');same(frame('replay-end-B-281',corrected=True),'default-B-281')
 click('outlet-kick');pump(9000,279.24,'播放')
 same(frame('mark-B-279.24',corrected=True),'play-B-279.240')
 variant(False);pump(9000,279.24,'播放')
 assert frame('mark-A-279.24',reference=baseline/'play-279.24.png',corrected=False)['diffBBox'] is None
 for t in (279.11,279.20,279.30,279.40,279.53,280.08,280.68):
  frame(f'point-A-{t:.3f}',t,corrected=False)
 variant(True);pump(9000,280.68,'播放');same(frame('return-B-280.68',corrected=True),'play-B-280.680')
 page.evaluate("""()=>{const q=document.querySelector('#rate');q.value='3';q.dispatchEvent(new Event('change'));}""")
 click('outlet-again');pump(9000,273,'暂停')
 assert page.evaluate("document.querySelector('#rate').value")== '1'
 page.evaluate("""()=>{const q=document.querySelector('#rate');q.value='3';q.dispatchEvent(new Event('change'));}""")
 pump(11080,279.24,'暂停')
 same(frame('3x-B-279.24',corrected=True),'play-B-279.240')
 page.evaluate("""()=>{const q=document.querySelector('#scrub');q.value='277.36';q.dispatchEvent(new Event('input'));}""")
 pump(12000,277.36,'播放')
 same(frame('reverse-B-277.36'),'play-B-277.360')
 assert page.evaluate("document.querySelectorAll('audio,video').length===0")
 report['checks'].update({'original camera and kick pixel-exact':True,'1x ordered':True,'3x / reverse / variant return':True,'silent / offline':True})
 page.set_viewport_size({'width':1280,'height':990})
 page.wait_for_function("document.querySelector('canvas').width===2560",polling=200)
 for t in (279.11,279.30,279.53,281):
  variant(True);frame(f'full-B-{t:.2f}',t,corrected=True)
  variant(False)
  ref=baseline/f'full-{t:.2f}.png' if t in (279.11,279.53,281) else None
  q=frame(f'full-A-{t:.2f}',t,reference=ref,corrected=False)
  verify_full_a(q,t)
 report['checks']['2K identical original pose / 2 edge pixels tolerance / B same frame']=True
 browser.close()

# Comparison only: these retain a common crop for both real 2K images, with original pixels.
for t,box in [(279.11,(1460,360,1790,850)),(279.30,(1350,340,1740,680)),(279.53,(1275,280,1690,675)),(281,(525,175,947,452))]:
 name=f'{t:.2f}'
 a,b=[open_image(out/f'full-{x}-{name}.png').crop(box) for x in 'AB']
 panel=Image.new('RGB',(a.width*2+8,a.height+24),(13,21,24))
 draw=ImageDraw.Draw(panel)
 for i,(row,label) in enumerate([(a,'A  original'),(b,'B  corrected')]):
  x=i*(a.width+8);panel.paste(row,(x,24));draw.text((6+x,6),f'{label}   04:{t-240:.2f}',fill='white')
 panel.save(out/f'compare-{name}.png')
log('PASS',digest)
