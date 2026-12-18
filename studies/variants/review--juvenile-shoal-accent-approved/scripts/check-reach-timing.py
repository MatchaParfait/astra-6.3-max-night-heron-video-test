"""Inspect original R3.3 1x beats through the offline viewer at a fixed clock."""
import base64, hashlib, json, sys, os, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
root=Path(__file__).resolve().parents[1]
out=root/'artifacts'/'timing-pass'; out.mkdir(exist_ok=True,parents=True)
clock="""(()=>{let t=1000,q=[];Object.defineProperty(performance,'now',{value:()=>t});window.requestAnimationFrame=fn=>q.push(fn);window.pumpFrame=s=>{t=s;const a=q;q=[];for (const f of a)f(t);return document.getElementById('time').value;};})()"""
marks={
 'dip':[46.56,48.35,49.18,49.97,50.62,51.20,51.52,51.75,51.94,52.10,52.21,52.36,52.54,52.78,53.41,54.83,55.95,56.45],
 'settle':[124.28,124.78,126.04,127.30,127.91,128.08,128.20,128.31,128.42,128.56,128.75,128.94,129.15,129.39,129.73,130.13,130.65,131.49],
 'fish':[155.08,157.30,159.21,160.21,161.34,162.52,163.76,165.25,166.67,168.18,169.63,170.97,171.61,172.22,173.05,174.27,175.15,176.61],
}
def board(files,dst):
 ims=[Image.open(p).convert('RGB') for p in files];w,h=ims[0].size
 im=Image.new('RGB',(3*w,((len(ims)+2)//3)*(h+18)),'#071316')
 draw=ImageDraw.Draw(im)
 for i,a in enumerate(ims):
  x=(i%3)*w;y=(i//3)*(h+18);im.paste(a,(x,y+18));draw.text((x+5,y+2),files[i].stem,fill='white')
 im.save(dst,quality=92)
html=Path(sys.argv[1]).resolve()
binary=os.environ.get('CHROMIUM_PATH',str(root.parent/'.render-tools'/'runtime'/'chromium'))
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(html.read_bytes())=='b942ef5812da4ee3d6909f50d8e522f5c6d14962ba414c103a76e8b97425dc47'
trace={'original':sha(html.read_bytes()),'errors':[],'frames':{}}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=binary,args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
 errors=trace['errors'];p=browser.new_page(offline=True,viewport={'width':448,'height':700})
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
 p.on('request',lambda r:errors.append(r.url) if r.url.startswith(('http://','https://')) else None)
 p.set_default_timeout(180000);p.add_init_script(clock);start=time.monotonic();p.goto(html.as_uri()+'?review',wait_until='commit')
 p.wait_for_function('()=>!!window.reachReview && document.querySelector("canvas")?.width===416',polling=100)
 print('Loaded',time.monotonic()-start,flush=True)
 assert p.evaluate("()=>document.getElementById('rate').value")=="1"
 now=1000
 for act in sys.argv[2:] or marks:
  times=marks[act];paths=[]
  p.evaluate("t=>{const v=document.getElementById('scrub');v.value=t;v.dispatchEvent(new Event('input'));document.getElementById('play').click();}",times[0])
  for j,t in enumerate(times):
   label,src=p.evaluate("ms=>[pumpFrame(ms),document.querySelector('canvas').toDataURL('image/jpeg',.95)]",now+round(1000*(t-times[0])))
   assert label==f'{int(t//60):02d}:{t%60:05.2f} / 04:41',(label,t)
   image=base64.b64decode(src.split(',',1)[1]);path=out/f'{act}-{t:06.2f}.jpg';path.write_bytes(image);paths.append(path)
   trace['frames'][path.name]=sha(image)
   (out/'original.json').write_text(json.dumps(trace,indent=2))
   if j%3==2: board(paths,out/f'{act}-board.jpg')
   print(act,t,round(time.monotonic()-start,1),flush=True)
  p.evaluate("()=>document.getElementById('play').click()");now+=round(1000*(times[-1]-times[0]))
  board(paths,out/f'{act}-board.jpg')
 assert not errors,errors
 browser.close()
