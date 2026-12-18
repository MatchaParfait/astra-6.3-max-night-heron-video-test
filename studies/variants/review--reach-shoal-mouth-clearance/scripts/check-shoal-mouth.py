"""In the 10 s offline trial, pump the production 1x clock; this is
not a claim of human playback or hardware performance on a particular Mac."""
import os,json,hashlib,base64,time
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'artifacts/catch-a3-mouth'
html=out/'沿水-褐羽捕鱼-喙部修正版-10秒.html'
clock="""(()=>{let t=1000,q=[];Object.defineProperty(performance,'now',{value:()=>t});window.requestAnimationFrame=fn=>q.push(fn);window.pumpFrame=s=>{t=s;const a=q;q=[];for (const f of a)f(t);return document.getElementById('time').value;};})()"""
binary=os.environ.get('CHROMIUM_PATH',str(root.parent/'.render-tools/runtime/chromium'))
sha=lambda b:hashlib.sha256(b).hexdigest()
revision=sha(html.read_bytes())
out=out/revision[:10];out.mkdir(exist_ok=True,parents=True)
trace={'file':revision,'errors':[],'frames':{}}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=binary,args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
 errors=trace['errors'];p=browser.new_page(offline=True,viewport={'width':576,'height':710})
 p.on('pageerror',lambda e:errors.append(str(e)[:200]))
 p.on('console',lambda e:errors.append(e.text[:330]) if e.type=='error' else None)
 p.on('request',lambda r:errors.append(r.url[:90]) if r.url.startswith(('http://','https://')) else None)
 p.set_default_timeout(100000);p.add_init_script(clock);start=time.monotonic();p.goto(html.as_uri()+'?review&audit',wait_until='commit')
 p.wait_for_function('()=>!!window.fishingCut && document.querySelector("canvas")?.width===544 || document.querySelector("#notice")?.textContent.includes("WebGL")',polling=120)
 assert not errors,errors
 print('Loaded',revision, round(time.monotonic()-start,1),flush=True)
 assert p.evaluate("()=>document.getElementById('rate').value")=="1"
 def click(k):p.evaluate("k=>document.getElementById(k).click()",k)
 def change(val):p.evaluate("v=>{let s=document.getElementById('rate');s.value=v;s.dispatchEvent(new Event('change'));}",val)
 def seek(t):p.evaluate("t=>{const x=document.getElementById('scrub'); x.value=t;x.dispatchEvent(new Event('input'));}",t)
 def snap(ms,t,b,label):
  val,read,src=p.evaluate("ms=>[pumpFrame(ms),fishingCut.read(),document.querySelector('canvas').toDataURL()]",ms)
  assert abs(read['at']-t)<1e-7 and read['revised']==b and read['variant']==('mouth-safe' if b else 'a3b'),(read['at'],t,label,read['variant'])
  assert not errors,errors
  raw=base64.b64decode(src.split(',',1)[1]);path=out/f'{label}-{t:06.2f}.png';path.write_bytes(raw)
  trace['frames'][path.name]={'time':t,'sha':sha(raw),'audit':read}
  (out/'checks.json').write_text(json.dumps(trace,ensure_ascii=False))
  print(path.name,sha(raw)[:10],round(time.monotonic()-start,1),flush=True)
  return raw
 def close(t,fixed=True,label='close',angle=True):
  read,src=p.evaluate("([t,b,a])=>[fishingCut.sample(t,b,true,a),document.querySelector('canvas').toDataURL()]",[t,fixed,angle])
  assert abs(read['at']-t)<1e-7 and read['variant']==('mouth-safe' if fixed else 'a3b')
  assert not errors,errors
  raw=base64.b64decode(src.split(',',1)[1]);path=out/f'{label}-{t:06.2f}.png';path.write_bytes(raw)
  trace['frames'][path.name]={'time':t,'sha':sha(raw),'audit':read}
  (out/'checks.json').write_text(json.dumps(trace,ensure_ascii=False))
  print(path.name,sha(raw)[:10],round(time.monotonic()-start,1),flush=True)
  return raw
 if os.getenv('MOUTH_QA_FOCUS')=='1':
  for t in [53.49,53.60,53.72,53.82,54.08,54.23]:
   close(t,True)
  for t in [53.60,53.82,54.08]:
   close(t,False,'old-close')
  for t in [53.60,54.08]:close(t,True,'side','side')
  trace['checks']={'offline':True,'closeAudit':True,'size':[544,306]}
 else:
  click('replay')
  frames={t:snap(round(1000+1000*(t-46.80)),t,True,'take') for t in [53.49,53.60,53.72,53.82,54.08,54.104,54.23,54.36]}
  near={t:close(t) for t in [round(53.36+i*.04,2) for i in range(23)]}
  for t in [53.60,53.84,54.08]:assert close(t,False,'old-close')!=near[t]
  close(54.104,True,'peak')
  for t in [53.49,53.60,53.82,54.104,54.12]:close(t,True,'side','side')
  click('rev');seek(54.29);snap(9850,54.29,True,'out')
  seek(53.60);assert snap(10150,53.60,True,'back')==frames[53.60]
  trace['checks']={'offline':True,'size':[544,306],'sameTimeCompare':True,'backward':True,'substeps':.04}
 (out/'checks.json').write_text(json.dumps(trace,ensure_ascii=False))
 browser.close()
