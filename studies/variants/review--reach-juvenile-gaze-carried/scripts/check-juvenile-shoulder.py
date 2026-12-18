"""Reproduce the review in the exact offline player with a deterministic rAF clock."""
import hashlib,json,os,sys,base64
from pathlib import Path
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
film=Path(sys.argv[1]).resolve()
previous=Path(sys.argv[2]).resolve()
sha=lambda b:hashlib.sha256(b).hexdigest()
carried=os.getenv('CARRIED_CHECK')=='1'
digest=sha(film.read_bytes());out=film.parent/(('gaze-carried-' if carried else 'shoulder-')+digest[:10]);out.mkdir(exist_ok=True)
report={'sha256':digest,'frames':{},'errors':[],'requests':[]}
clock="""(()=>{
 let now=1000,q=[];Object.defineProperty(performance,'now',{value:()=>now});
 window.requestAnimationFrame=f=>q.push(f);
 window.pump=n=>{now=n;const jobs=q;q=[];jobs.forEach(f=>f(n));return document.querySelector('#time').value}
})()"""
START,END=233.44,244.64
sequence=[234.92,235.02,235.25,235.50,235.74,235.88,236.00,236.10,236.19,236.28,236.42,
          236.56,236.72,237.08,237.46,237.86,238.10,238.42,238.65]
if carried:
 sequence=[234.92,235.02,235.25,235.50,235.74,235.88,236.00,236.10,236.19,
           236.28,236.42,236.56,236.72,237.08,237.46,237.86,238.42,238.65]
def shot(tag):
 d=p.evaluate('()=>document.querySelector("canvas").toDataURL("image/jpeg",0.96)')
 b=base64.b64decode(d.split(',')[1]);(out/(tag+'.jpg')).write_bytes(b)
 report['frames'][tag]=sha(b);print(tag,sha(b)[:12],flush=True)
 return sha(b)
def pump(ms,t):
 stamp=p.evaluate('ms=>pump(ms)',ms)
 assert stamp==f'{int(t)//60:02d}:{t-int(t)//60*60:05.2f} / 04:04.64',(stamp,t)
def button(s):
 p.evaluate('s=>document.querySelector(s).click()',s)
def seek(t,wall):
 p.evaluate('t=>{const e=document.querySelector("#scrub");e.value=t;e.dispatchEvent(new Event("input"))}',t)
 pump(wall,t)
def rate(n):
 p.evaluate('s=>{const r=document.querySelector("#rate");r.value=s;r.dispatchEvent(new Event("change"))}',n)
def label(s,t,wall):
 p.evaluate('s=>[...document.querySelectorAll("#chapters button")].find(b=>b.textContent===s).click()',s)
 pump(wall,t)
def direct(t):
 p.evaluate('t=>reachReview.sample(t,true)',t)
with sync_playwright() as w:
 binary=os.getenv('CHROMIUM_PATH',str(Path(__file__).resolve().parents[2]/'.render-tools/runtime/chromium'))
 browser=w.chromium.launch(executable_path=binary,args=['--use-gl=angle','--use-angle=swiftshader',
                                                        '--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 p=browser.new_page(offline=True,viewport={'width':352,'height':750});p.set_default_timeout(180000)
 p.add_init_script(clock)
 p.on('pageerror',lambda x:report['errors'].append(str(x)))
 p.on('console',lambda x:report['errors'].append(x.text) if x.type=='error' else None)
 p.on('request',lambda x:report['requests'].append(x.url) if x.url.startswith(('http:','https:')) else None)
 p.goto(film.as_uri(),wait_until='commit')
 p.wait_for_function('()=>!!window.reachReview&&document.querySelector("canvas").width===768',polling=100)
 report['meta']=p.evaluate('()=>[reachReview.metadata,document.querySelector("#scrub").min,document.querySelector("#scrub").max,document.querySelector("#rate").value,document.querySelector("#juvenile-forward-ab").ariaPressed]')
 assert report['meta'][0]['preview']==[START,END] and report['meta'][1:]==['233.44','244.64','1','true']
 button('#play')
 for t in [START,*sequence,240.23,244.50,END]:
  pump(round(1000+(t-START)*1000),t);shot('b-%.2f'%t)
 assert p.locator('#play').text_content()=='重播'
 button('#play');pump(12200,START)
 assert shot('replay')==report['frames']['b-233.44']
 label('对照 3:56.19',236.19,12600)
 assert shot('chapter-236.19')==report['frames']['b-236.19']
 button('#juvenile-forward-ab');pump(12700,236.19)
 at_mark=shot('a-236.19')
 assert at_mark!=report['frames']['b-236.19']
 if carried:assert at_mark==sha((previous/'b-236.19.jpg').read_bytes())
 for i,t in enumerate([233.44,237.86,238.42,240.23,244.50,244.64]):
  seek(t,12800+100*i)
  if t==237.86:shot('a-237.86')
  else:assert shot('a-%.2f'%t)==sha((previous/('b-%.2f.jpg'%t)).read_bytes()),t
 for i,t in enumerate([235.02,235.50,235.88,236.42,236.72,237.08,237.46,238.42]):
  seek(t,13500+100*i)
  js=shot('a-%.2f'%t)
  if carried:assert js==sha((previous/('b-%.2f.jpg'%t)).read_bytes()),t
 seek(236.19,14300);button('#juvenile-forward-ab');pump(14400,236.19)
 assert shot('return-236.19')==report['frames']['b-236.19']
 seek(235.02,14500);rate('.5');button('#play');pump(14500+2340,236.19)
 assert shot('half-236.19')==report['frames']['b-236.19']
 seek(235.02,17000);rate('3');button('#play');pump(17000+390,236.19)
 assert shot('3x-236.19')==report['frames']['b-236.19']
 p.set_viewport_size({'width':1280,'height':840})
 p.wait_for_function('()=>document.querySelector("canvas").width===2560',polling=100)
 direct(236.19);shot('b-native-236.19')
 button('#juvenile-forward-ab');direct(236.19);original_2k=shot('a-native-236.19')
 if carried:assert original_2k==sha((previous/'b-native-236.19.jpg').read_bytes())
 browser.close()
assert not report['errors'] and not report['requests'],report
report['ordered']=sequence
(out/'qa.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
pick=['235.02','235.50','235.88','236.19','236.42','236.72','237.08','237.46','238.42']
im=Image.new('RGB',(9*171,2*132),(15,22,26))
d=ImageDraw.Draw(im)
for y,version in enumerate(['a','b']):
 for x,t in enumerate(pick):
  fig=Image.open(out/(version+'-'+t+'.jpg')).crop((80,63,502,354))
  fig.thumbnail((167,113))
  im.paste(fig,(171*x,132*y))
  d.text((171*x+6,132*y+116),version.upper()+' '+t,fill='white')
im.save(out/('gaze-carried-window.jpg' if carried else 'shoulder-window.jpg'),quality=93)
