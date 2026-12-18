"""Read the actual standalone entry: ordered WebGL stills, UI controls and deterministic replay."""
from pathlib import Path
from hashlib import sha256
from base64 import b64decode
from time import monotonic
from playwright.sync_api import sync_playwright
from PIL import Image
from io import BytesIO
import json,os,sys

root=Path.cwd()
doc=(root/'artifacts/shoal-macro/沿水-水珠子弹时间-12秒AB.html').resolve()
digest=sha256(doc.read_bytes()).hexdigest()
if 'EXPECTED_SHA' in os.environ:assert digest==os.environ['EXPECTED_SHA']
save=doc.parent/('proof-'+digest[:10]);save.mkdir(exist_ok=True)
proof={'sha256':digest,'console':[],'network':[],'frames':{},'controls':{}}
times=[float(x) for x in sys.argv[1:]] or [0,4.91,5.27,5.43,5.575,5.633,5.65,5.7,5.75,5.80,5.85,5.90,5.95,6.04,6.13,6.3,6.5,6.6,6.8,7.,7.13,7.24,7.31,7.4,7.48,7.55,7.57,7.66,7.85,8.04,8.55,8.80,9.15,9.57,10.32,11.97825]
wide=int(os.getenv('WIDTH','544'))
with sync_playwright() as p:
 binary=Path(os.getenv('CHROMIUM',str(root.parent/'.render-tools/runtime/chromium')))
 b=p.chromium.launch(executable_path=str(binary.resolve()) if binary.is_file() else None,args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
 page=b.new_page(offline=True,viewport={'width':wide+24,'height':1750})
 page.set_default_timeout(120000)
 page.on('pageerror',lambda e:proof['console'].append(str(e)[:1500]))
 page.on('console',lambda m:proof['console'].append(m.text[:2000]) if m.type=='error' else None)
 page.on('request',lambda req:proof['network'].append(req.url) if req.url.startswith(('http:','https:')) else None)
 page.goto(doc.as_uri()+'?audit&pose-only'+('&review' if wide<=1140 else ''),wait_until='commit',timeout=120000)
 page.wait_for_function("()=>!!window.shoalMovie&&document.querySelector('canvas')?.width==="+str(wide),polling=250)
 def capture(t,new=True,tag='',draw=True):
  info=page.evaluate("""([t,v,draw])=>{
    const x=window.shoalMovie;
    const s=x.sample(t,v,draw),c=document.querySelector('canvas');
    return {s,img:draw?c.toDataURL():null};
  }""",[t,new,draw])
  s=info['s']; ref=('B' if new else 'A')+'-%.3f'%t+tag+'-'+str(wide)
  if draw:
   bits=b64decode(info['img'].split(',')[1]);(save/(ref+'.png')).write_bytes(bits)
   proof['frames'][ref]={'sha':sha256(bits).hexdigest(),'duration':s['at'],'source':s['source'],
    'tip':s['cast'][4]['tip'],'fov':s['fov'],'camera':s['eye'],'held':s['held'],'bead':s['beadNdc'],'macro':s['macro']}
   if new and abs(t-7.55)<.015:
    # A half-float return in the right-bank reflection used to bloom
    # from two invalid texels into a 632-pixel white patch at 672x378.
    with Image.open(BytesIO(bits)) as img:
     w,h=img.size
     white=sum(1 for v in img.crop((w*77//100,h*26//100,w*87//100,h*40//100)).getdata() if min(v[:3])>253)
    proof['frames'][ref]['rightBankWhitePixels']=white
    assert white<8,'Saturated right bank at '+ref
   print(ref+' '+str(len(bits))+' '+str(round(s['source'],6)),flush=True)
   if proof['console']:raise Exception(proof['console'])
  return s
 for i,t in enumerate(times):
  x=capture(t)
  if not sys.argv[1:] and t in [0,6.6,8.80,11.97825]:
   original=x['source']-46.80
   y=capture(original,False)
   assert abs(x['physics']-y['physics'])<1e-8 and x['variant']==y['variant']=='a3'
   for key in ['bill','head','feet','root','collar','wing']:
    def flatten(o):
     for v in o:
      if isinstance(v,list):yield from flatten(v)
      else:yield v
    assert max((abs(a-b) for a,b in zip(flatten(x['cast'][4][key]),flatten(y['cast'][4][key]))),default=0)<1e-7
   if t==0 or t>11:assert proof['frames']['A-%.3f-%d'%(original,wide)]['sha']==proof['frames']['B-%.3f-%d'%(t,wide)]['sha']
 if not sys.argv[1:]:
  page.locator('#rev').click();page.locator('#bead').click()
  page.wait_for_function("()=>document.querySelector('#source-time').textContent.startsWith('原片 00:52.39')")
  assert float(page.locator('#scrub').input_value())==6.6
  page.locator('#old').click()
  page.wait_for_function("()=>document.querySelector('#source-time').textContent.startsWith('原片 00:52.39')")
  page.locator('#rev').click();page.locator('#toss').click()
  page.wait_for_function("()=>document.querySelector('#source-time').textContent.startsWith('原片 00:53.63')")
  for speed in ['1','.5','3']:
   page.locator('#rate').select_option(speed)
   page.locator('#scrub').evaluate("(e)=>{e.value='5.30';e.dispatchEvent(new Event('input'));}")
   page.locator('#play').click()
   start=monotonic()
   page.wait_for_function("()=>+document.querySelector('#scrub').value>=5.46")
   proof['controls'][speed]=[float(page.locator('#scrub').input_value()),monotonic()-start]
   page.locator('#play').click()
   assert page.locator('#play').inner_text()=='播放'
  capture(3,True,'',False);capture(11,True,'',False)
  capture(6.6,True,'-reseek')
  assert proof['frames']['B-6.600-reseek-%d'%wide]['sha']==proof['frames']['B-6.600-%d'%wide]['sha']
 assert not proof['console'] and not proof['network'],proof
 b.close()
(save/('proof-'+str(wide)+'.json')).write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n')
print(save,digest,proof['controls'],flush=True)
