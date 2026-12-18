"""Only the private standalone camera compare. Source times match the same action."""
from pathlib import Path
from hashlib import sha256
from base64 import b64decode
from time import monotonic
from io import BytesIO
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
import json,os

root=Path.cwd()
doc=(root/'artifacts/shoal-camera/沿水-贴水捕鱼-运镜AB-10秒.html').resolve()
digest=sha256(doc.read_bytes()).hexdigest()
if 'EXPECTED_SHA' in os.environ:assert digest==os.environ['EXPECTED_SHA']
save=doc.parent/('proof-'+digest[:10]);save.mkdir(exist_ok=True)
proof={'sha256':digest,'console':[],'network':[],'frames':{},'controls':{}}
srcs=[46.8,51.89,52.100955529,52.21,52.402,52.79,53.63,54.148,56.8]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=str((root.parent/'.render-tools/runtime/chromium').resolve()),
  args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
 page=b.new_page(offline=True,viewport={'width':252,'height':900})
 page.set_default_timeout(18000)
 page.on('pageerror',lambda e:proof['console'].append(str(e)[:400]))
 page.on('console',lambda m:proof['console'].append(m.text[:600]) if m.type=='error' else None)
 page.on('request',lambda req:proof['network'].append(req.url) if req.url.startswith(('http:','https:')) else None)
 page.goto(doc.as_uri()+'?audit&pose-only',wait_until='commit',timeout=120000)
 page.wait_for_function("()=>!!window.shoalMovie&&document.querySelector('canvas')?.width===544",polling=200,timeout=100000)
 def capture(t,new,tag,draw=True):
  info=page.evaluate("""([t,v,draw])=>{
    const x=window.shoalMovie;
    const s=x.sample(x.screenAt(t,v),v,draw),c=document.querySelector('canvas');
    return {s,img:draw?c.toDataURL():null};
  }""",[t,new,draw])
  s=info['s'];assert abs(s['source']-t)<1e-7
  cls='B' if new else 'A';ref=cls+'-%.3f'%t+tag
  if draw:
   bits=b64decode(info['img'].split(',')[1]);(save/(ref+'.png')).write_bytes(bits)
   proof['frames'][ref]={'sha':sha256(bits).hexdigest(),'duration':s['at']-46.8,'source':s['source'],
    'tip':s['cast'][4]['tip'],'fov':s['fov'],'camera':s['eye'],'held':s['held']}
   print(ref+' '+str(len(bits)),flush=True)
  return s
 for t in srcs:
  x=capture(t,True,'')
  if t in [46.8,52.402,53.63,56.8]:
   y=capture(t,False,'')
   # One motion sample, two lenses; cannot misread A vs B as compared actions.
   assert abs(x['physics']-y['physics'])<1e-8 and x['variant']==y['variant']=='a3'
   for key in ['bill','head','feet','root','collar','wing']:
    def flatten(o):
     for v in o:
      if isinstance(v,list):yield from flatten(v)
      else:yield v
    assert max((abs(a-b) for a,b in zip(flatten(x['cast'][4][key]),flatten(y['cast'][4][key]))),default=0)<1e-7
 for t in [46.8,56.8]:
  assert proof['frames']['A-%.3f'%t]['sha']==proof['frames']['B-%.3f'%t]['sha']
 # Compare mode button holds sampled original event, not playback offset.
 page.locator('#rev').click()
 page.locator('#hit').click()
 page.wait_for_function("()=>document.querySelector('#source-time').textContent==='原片 00:52.21'")
 assert float(page.locator('#scrub').input_value())<52
 page.locator('#old').click()
 page.wait_for_function("()=>document.querySelector('#source-time').textContent==='原片 00:52.21'")
 assert float(page.locator('#scrub').input_value())==52.21
 page.locator('#rev').click();page.locator('#toss').click()
 page.wait_for_function("()=>document.querySelector('#source-time').textContent==='原片 00:53.63'")
 for speed in ['1','.5']:
  page.locator('#rate').select_option(speed)
  page.locator('#scrub').evaluate("(e)=>{e.value='51.30';e.dispatchEvent(new Event('input'));}")
  page.locator('#play').click()
  start=monotonic()
  page.wait_for_function("()=>+document.querySelector('#scrub').value>=51.46")
  proof['controls'][speed]=[float(page.locator('#scrub').input_value()),monotonic()-start]
  page.locator('#play').click()
  assert page.locator('#play').inner_text()=='播放'
 capture(49,True,'',False)
 capture(55,True,'',False)
 capture(52.402,True,'-reseek')
 assert proof['frames']['B-52.402-reseek']['sha']==proof['frames']['B-52.402']['sha']
 # One native 2560×1440 frame; save the original and the relevant crop.
 page.set_viewport_size({'width':1255,'height':1050})
 page.wait_for_function("()=>!!window.shoalMovie&&document.querySelector('canvas')?.width===2560",polling=200,timeout=85000)
 ck=capture(53.63,True,'-2k')
 im=Image.open(save/'B-53.630-2k.png')
 x,y,z=ck['cast'][4]['tip']
 wx=int((1+x)*1280);wy=int((1-y)*720)
 im.crop((max(0,wx-533),max(0,wy-228),min(2560,wx+333),min(1440,wy+255))).save(save/'B-53.630-2k-crop.png')
 assert not proof['console'] and not proof['network'],proof
 b.close()

rows=3
fs=[save/('B-%.3f.png'%t) for t in srcs]
# Path.__truediv__ needs to see the formatted filename, not a Path %% float.
board=Image.new('RGB',(3*552,3*334),(18,25,29));draw=ImageDraw.Draw(board)
for i,f in enumerate(fs):
 x,y=i%3*552,i//3*334
 board.paste(Image.open(f).convert('RGB'),(x,y))
 ticks=proof['frames'][f.stem]
 draw.text((x+5,y+309),f"{f.stem} original / +{ticks['duration']:.2f}s screen",fill=(242,223,190))
board.save(save/'B-sequence.jpg',quality=91)
compare=Image.new('RGB',(2*552,2*334),(18,25,29));c=ImageDraw.Draw(compare)
for row,t in enumerate([52.402,53.63]):
 for col,label in enumerate('AB'):
  f=save/('%s-%.3f.png'%(label,t));x,y=col*552,row*334
  compare.paste(Image.open(f).convert('RGB'),(x,y));c.text((x+4,y+309),f.stem,fill=(242,223,190))
compare.save(save/'same-action-AB.jpg',quality=93)
(save/'proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n')
print(save,digest,proof['controls'],flush=True)
