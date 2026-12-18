"""Inspect original R3.3 1x beats through the offline viewer at a fixed clock."""
import base64, hashlib, json, sys, os, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
root=Path(__file__).resolve().parents[1]
out=root/'artifacts'/'timing-pass'; out.mkdir(exist_ok=True,parents=True)
clock="""(()=>{let t=1000,q=[];Object.defineProperty(performance,'now',{value:()=>t});window.requestAnimationFrame=fn=>q.push(fn);window.pumpFrame=s=>{t=s;const a=q;q=[];for (const f of a)f(t);return document.getElementById('time').value;};})()"""
def board(files,dst):
 ims=[Image.open(p).convert('RGB') for p in files];w,h=ims[0].size
 im=Image.new('RGB',(3*w,((len(ims)+2)//3)*(h+18)),'#071316')
 draw=ImageDraw.Draw(im)
 for i,a in enumerate(ims):
  x=(i%3)*w;y=(i//3)*(h+18);im.paste(a,(x,y+18));draw.text((x+5,y+2),files[i].stem,fill='white')
 im.save(dst,quality=92)
html=out/'沿水-褐羽浅滩一点-7.6秒同镜对照.html'
binary=os.environ.get('CHROMIUM_PATH',str(root.parent/'.render-tools'/'runtime'/'chromium'))
sha=lambda b:hashlib.sha256(b).hexdigest()
trace={'revision':sha(html.read_bytes()),'errors':[],'frames':{},'checks':{}}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=binary,args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
 errors=trace['errors'];p=browser.new_page(offline=True,viewport={'width':448,'height':700})
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
 p.on('request',lambda r:errors.append(r.url) if r.url.startswith(('http://','https://')) else None)
 p.set_default_timeout(180000);p.add_init_script(clock);start=time.monotonic();p.goto(html.as_uri()+'?review&audit',wait_until='commit')
 p.wait_for_function('()=>!!window.timingCut && document.querySelector("canvas")?.width===416',polling=100)
 print('Loaded',time.monotonic()-start,flush=True)
 assert p.evaluate("()=>document.getElementById('rate').value")=="1"
 def click(k):p.evaluate("k=>document.getElementById(k).click()",k)
 def seek(t):p.evaluate("t=>{const x=document.getElementById('scrub'); x.value=t;x.dispatchEvent(new Event('input'));}",t)
 def snap(ms,t,b,label):
  val,read,src=p.evaluate("ms=>[pumpFrame(ms),timingCut.read(),document.querySelector('canvas').toDataURL('image/jpeg',.95)]",ms)
  assert abs(read['at']-t)<1e-7 and read['revised']==b,(read['at'],t,label)
  raw=base64.b64decode(src.split(',',1)[1]);path=out/f'{label}-{t:06.2f}.jpg';path.write_bytes(raw)
  trace['frames'][path.name]={'time':t,'sha':sha(raw),'audit':read}
  (out/'tap-checks.json').write_text(json.dumps(trace,ensure_ascii=False))
  print(path.name,sha(raw)[:10],round(time.monotonic()-start,1),flush=True)
  return path
 times=[48.35,49.18,49.97,50.62,51.20,51.52,51.75,51.84,51.94,52.00,52.06,52.10,52.21,52.36,52.54,52.78,53.41,55.95]
 click('replay')
 paths=[]
 for j,t in enumerate(times):
  paths.append(snap(1000+round((t-times[0])*1000),t,True,'B'))
  if j%3==2:board(paths,out/'B-board.jpg')
 assert not p.evaluate('()=>timingCut.read().playing')
 click('old');pairs=[]
 for i,t in enumerate([51.20,51.75,51.94,52.10,52.36,52.54]):
  seek(t);a=snap(9000+i*300,t,False,'A'); b=out/f'B-{t:06.2f}.jpg';ref=out/f'dip-{t:06.2f}.jpg'
  assert a.read_bytes()==ref.read_bytes(),(a,ref)
  assert (a.read_bytes()==b.read_bytes())==(t==52.10),(a,b)
  ar,br=[trace['frames'][img.name]['audit'] for img in [a,b]]
  for k in ['physics','view','contact','fov','eye']:assert ar[k]==br[k],(a,k)
  for n,(av,bv) in enumerate(zip(ar['cast'],br['cast'])):
   assert av['feet']==bv['feet'] and len(av['feet'])==2 and av['root']==bv['root'],(t,n)
   if n!=4:assert av==bv,(t,n)
  pairs.append((a,b))
 board([x[j] for i in (0,3) for j in (0,1) for x in pairs[i:i+3]],out/'pairs.jpg')
 click('rev');click('mark')
 ref=out/'B-051.75.jpg'
 assert snap(11500,51.75,True,'mark').read_bytes()==ref.read_bytes()
 seek(52.50);snap(11900,52.50,True,'after'); seek(51.75)
 assert snap(12400,51.75,True,'rewind').read_bytes()==ref.read_bytes()
 p.evaluate("()=>{const q=document.getElementById('rate');q.value='3';q.dispatchEvent(new Event('change'));}")
 seek(50.25);click('play')
 assert snap(12900,51.75,True,'speed3').read_bytes()==ref.read_bytes()
 for t in [48.35,53.41,55.95]:
  assert (out/f'B-{t:06.2f}.jpg').read_bytes()==(out/f'dip-{t:06.2f}.jpg').read_bytes()
 assert not errors,errors
 trace['checks']={'revisedFrames':len(times),'offline':True,'3x':True,'mark':True,'rewind':True,'referenceMatches':6,'untouched':3,'size':[416,234]}
 (out/'tap-checks.json').write_text(json.dumps(trace,ensure_ascii=False))
 browser.close()
