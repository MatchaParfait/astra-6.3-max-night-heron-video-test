"""Run the exact offline HTML, capture ordered frames, test deterministic controls."""
from pathlib import Path
from hashlib import sha256
from base64 import b64decode
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
from io import BytesIO
import json,os,sys
root=Path.cwd()
doc=(root/'artifacts/alternate-shoal/沿水-掠水衔银-12秒AB.html').resolve()
d=sha256(doc.read_bytes()).hexdigest()
assert d==os.getenv('EXPECTED_SHA',d)
w=int(os.getenv('WIDTH','544'))
dst=doc.parent/('proof-'+d[:10]);dst.mkdir(exist_ok=True)
times=list(map(float,sys.argv[1:])) or [46.8,48.8,50.70,51.88,52.075,52.104,52.125,52.145,52.171,
 52.19,52.220,52.248,52.273,52.2928,52.313,52.337,52.356,52.380,52.403,
 52.427,52.455,52.50,52.60,52.78,53.19,53.63,54.095,54.320,54.68,55.50,56.8]
proof={'sha256':d,'errors':[],'net':[],'frames':{},'controls':{}}
pictures=[]
with sync_playwright() as p:
 binary=root.parent/'.render-tools/runtime/chromium'
 b=p.chromium.launch(executable_path=str(binary.resolve()) if binary.is_file() else None,args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
 page=b.new_page(offline=True,viewport={'width':w+24,'height':1600})
 page.set_default_timeout(90000)
 page.on('pageerror',lambda e:proof['errors'].append(str(e)[:1500]))
 page.on('console',lambda m:proof['errors'].append(m.text[:1400]) if m.type=='error' else None)
 page.on('request',lambda q:proof['net'].append(q.url) if q.url.startswith(('http:','https:')) else None)
 page.goto(doc.as_uri()+'?audit&pose-only'+('&review' if w<=1140 else '')+('&bare' if os.getenv('BARE') else ''),wait_until='commit')
 page.wait_for_function("()=>!!window.shoalMovie&&document.querySelector('canvas')?.width==="+str(w),polling=250)
 def cap(t,v=True,tag='',paint=True):
  res=page.evaluate("""([t,v,paint])=>{
   const x=window.shoalMovie,s=x.sample(x.screenAt(t,v),v,paint);
   return {s,b:paint?document.querySelector('canvas').toDataURL():null};
  }""",[t,v,paint])
  s=res['s'];assert abs(t-s['source'])<1e-7
  if paint:
   data=b64decode(res['b'].split(',')[1]);img=Image.open(BytesIO(data));img.load()
   n=f'{"B" if v else "A"}-{t:06.3f}-{w}{tag}'
   (dst/(n+'.png')).write_bytes(data)
   proof['frames'][n]={'sha':sha256(data).hexdigest(),**{a:s[a] for a in ['source','at','water','near','fish','surface','eye','fov','tip']}}
   pictures.append((n,img.convert('RGB'),s['at']))
   assert not proof['errors'],proof['errors']
  return s
 for t in times:
  new=cap(t)
  if t in [46.8,52.171,52.356,53.63,56.8] and not os.getenv('BARE'):
   old=cap(t,False)
   a,y=new['cast'][-1],old['cast'][-1]
   def flat(v):
    for x in v:
     if isinstance(x,list):yield from flat(x)
     else:yield x
   for k in ['root','head','bill','feet','collar','wing']:
    assert max((abs(x-z) for x,z in zip(flat(a[k]),flat(y[k]))),default=0)<1e-7,k
   assert max(abs(x-z) for x,z in zip(new['held'] or [0],old['held'] or [0]))<1e-7
   if t in [46.8,56.8]:assert pictures[-1][1].tobytes()==pictures[-2][1].tobytes(),'Endpoint pixels'
  print(t,new['at'],new['water'],flush=True)
 if not sys.argv[1:] and not os.getenv('BARE'):
  # Real controls, including same-source A/B and running transport with
  # requestAnimationFrame through the page. Pixel comparison uses exact seeks.
  page.locator('#rev').click();page.locator('#bead').click()
  moment=page.locator('#source-time').text_content()
  page.locator('#old').click()
  assert page.locator('#source-time').text_content()==moment
  page.locator('#rev').click();assert page.locator('#source-time').text_content()==moment
  proof['controls']['AB']=moment
  for speed in ['.5','1','3']:
   page.locator('#rate').select_option(speed)
   page.locator('#scrub').evaluate("(e)=>{e.value='5.3';e.dispatchEvent(new Event('input'));}")
   page.locator('#play').click()
   page.wait_for_function("()=>+document.querySelector('#scrub').value>=5.46")
   page.locator('#play').click(); assert page.locator('#play').text_content()=='播放'
   proof['controls'][speed]=float(page.locator('#scrub').input_value())
  cap(55.6,paint=False);cap(52.171,tag='-seek')
  assert proof['frames'][f'B-52.171-{w}']['sha']==proof['frames'][f'B-52.171-{w}-seek']['sha']
 assert not proof['errors'] and not proof['net'],proof
 b.close()
suffix='-bare' if os.getenv('BARE') else ''
(dst/(f'proof-{w}{suffix}.json')).write_text(json.dumps(proof,ensure_ascii=False,indent=2))
cw=336;ch=189;cols=min(3,len(pictures));pht=Image.new('RGB',(cw*cols,(ch+22)*((len(pictures)+cols-1)//cols)),(21,25,28));draw=ImageDraw.Draw(pht)
for i,(n,im,s) in enumerate(pictures):
 x=i%cols*cw;y=i//cols*(ch+22)
 pht.paste(im.resize((cw,ch),Image.Resampling.LANCZOS),(x,y))
 draw.text((x+8,y+ch+2),f'{n}  s {s:6.3f}',fill=(232,225,215))
pht.save(dst/(f'sequence-{w}{suffix}.jpg'),quality=94)
print(doc,d,dst)
