"""Sequential, offline, fixed-clock QA of the full R3.4 candidate.
Pass an optional approved 2560x1440 PNG of the duck as first argument.
Use REACH_PATCH=b for R3.4b or REACH_PATCH=35 for the full performance cut.
Set REACH_REFERENCE to a previous proof.json for cross-version pixel tests.
CHROMIUM_PATH may point to a Chromium executable. No FPS claims.
"""
from base64 import b64decode
from pathlib import Path
from hashlib import sha256
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
import os,sys,json,re
root=Path(__file__).resolve().parents[1]
performance=os.getenv('REACH_PATCH')=='35'
refine=performance or os.getenv('REACH_PATCH')=='b'
version='R3.5' if performance else 'R3.4b' if refine else 'R3.4'
previous=json.loads(Path(os.environ['REACH_REFERENCE']).read_text()) if 'REACH_REFERENCE' in os.environ else None
file=root/f'artifacts/夜鹭-沿水-宽河段-{version}候选版.html'
out=root/('artifacts/r35-final' if performance else 'artifacts/r34b-final' if refine else 'artifacts/r34-qa');out.mkdir(exist_ok=True)
approved=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else None
digest=lambda data:sha256(data).hexdigest()
html=file.read_bytes()
asset=re.search(rb'id="bridge-audio-asset" data-from="123.100" data-until="130.200">([A-Za-z0-9+/=]+)</script>',html)
assert asset and digest(b64decode(asset[1]))=='af27eb0e3b25952896b7136a98cab9c80243fd8f4169ba2accfa0143bc667ca6'
assert (b'data-cut="r35"' if performance else b'data-cut="r34b"' if refine else b'data-cut="r34"') in html
log={'file':digest(html),'bridge':digest(b64decode(asset[1])),'checks':{},'samples':{},'probes':{},'network':[],'errors':[]}
def note(*msg):
 (out/'proof.json').write_text(json.dumps(log,ensure_ascii=False,indent=2));print(*msg,flush=True)
def pump(ms,t):
 stamp=page.evaluate('ms=>pump(ms)',ms);k=round(100*t)
 assert stamp==f'{k//6000:02}:{k%6000/100:05.2f} / 04:41',(ms,t,stamp)
def click(k):page.evaluate('k=>document.getElementById(k).click()',k)
def setval(k,v,event='input'):
 page.evaluate('([k,v,e])=>{const s=document.getElementById(k);s.value=v;s.dispatchEvent(new Event(e,{bubbles:true}))}',[k,str(v),event])
def frame(name,probe=False):
 blob=b64decode(page.evaluate("document.querySelector('canvas').toDataURL()").split(',')[1])
 (out/(name+'.png')).write_bytes(blob)
 key=digest(blob);log['samples'][name]=key
 if probe:
  log['probes'][name]=page.evaluate("reachReview.guests.describe()")
  assert len(log['probes'][name])<=1
 note(name,key[:12])
 assert not log['network'] and not log['errors'],log['errors']
 return key
def width(w,canvas):
 page.set_viewport_size({'width':w,'height':840})
 page.wait_for_function('v=>document.querySelector("canvas").width===v',arg=canvas,polling=150)
def seek(t,ms):setval('scrub',t);pump(ms,t)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH',str(root.parent/'.render-tools/runtime/chromium')),
  args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--autoplay-policy=user-gesture-required'])
 page=browser.new_page(offline=True,viewport={'width':352,'height':840})
 page.set_default_timeout(210000)
 page.on('pageerror',lambda e:log['errors'].append(str(e)))
 page.on('console',lambda m:log['errors'].append(m.text) if m.type=='error' else None)
 page.on('request',lambda r:log['network'].append(r.url) if r.url.startswith(('http:','https:')) else None)
 page.add_init_script("""(()=>{let now=1000,frames=[];
   Object.defineProperty(performance,'now',{value:()=>now});window.requestAnimationFrame=f=>frames.push(f);
   window.pump=t=>{now=t;const list=frames;frames=[];for(const cb of list)cb(now);
   return document.querySelector('#time').value;};})()""")
 page.goto(file.as_uri()+'?guest-audit=1&swim-audit=1',wait_until='commit')
 page.wait_for_function("()=>!!window.reachReview?.guests||document.querySelector('#notice')?.textContent",polling=200)
 assert not log['errors'],log['errors']
 width(352,768)
 assert page.evaluate("[reachReview.metadata.runtime,reachReview.metadata.site,reachReview.audio().enabled,document.querySelector('#rate').value]")==[281,'reach-art',False,'1']
 log['checks']['exclusive']=page.evaluate('reachReview.guests.exclusivity()')
 log['checks']['bed']=page.evaluate('reachReview.guests.bed')
 assert log['checks']['exclusive']['frames']==16861 and not log['checks']['exclusive']['simultaneous']
 note(log['checks'])
 references={}
 marks={'pond':103.8,'duck':198.64,'egret':279.52}
 for key in ('egret','pond','duck'):
  click('mark-'+key);pump(1000,marks[key]);references[key]=frame(key+'-B',True)
  guest=log['probes'][key+'-B'][0]
  assert guest['id']==key and all(pt['blocked'] is None for pt in guest['points']),guest
 base=1000
 if refine:
  # Start or switch while playing, and then check the matching static mark.
  for id,start in [('pond',94.70),('duck',195.0),('egret',274.70)]:
   click('follow-'+id);pump(base,start)
   assert page.evaluate("document.querySelector('#play').textContent==='暂停'")
   frame('start-'+id)
   if id=='pond':
    pump(base+2500,97.20);small=frame('listen-control')
   base+=round((marks[id]-start)*1000)
   pump(base,marks[id]);assert frame('follow-'+id)==references[id],id
  setval('rate',3,'change');click('follow-pond');base+=1000;pump(base,97.70)
  assert page.evaluate("document.querySelector('#rate').value==='3'")
  setval('rate',1,'change')
  viewport=page.evaluate("""Array.from(document.querySelectorAll('#guest-marks button')).map(b=>{
   const r=b.getBoundingClientRect();return [b.textContent,r.x,r.right,r.height]})""")
  assert len(viewport)==6 and all(x>=0 and right<=352 and h>=24 for _,x,right,h in viewport),viewport
  log['checks']['shortcuts']=viewport;note('SHORTCUTS',viewport)
 # The single chronological pass uses actual UI controls. Probe near cut gates,
 # bridge, settled marks, first and last visible pixels, and clear water.
 origin=18.50 if performance else 85.60
 click('mark-pond');setval('scrub',origin);click('play')
 listen=(96.60,96.85,96.89,97.04,97.20,97.38,97.88,98.35,98.70,99.12) if refine else ()
 times=(88.76,90,92.4,93,95,*listen,99.6,102.26,102.94,103.8,106.4,108.64,110,112,112.04,125.30,
           185,189.66,189.84,190.4,193.12,195,198.64,200.72,202,206.4,256.24,
           272,275.06,275.24,275.56,276,277.36,277.78,278.1,279.52,281)
 if performance:
  # Probe only changed windows and their handoffs. The exact previous film
  # is separately exercised above, including all the guest gate extremes.
  times=(19.42,20.60,22.56,25.06,26.56,28.14,
         38.14,39.44,40.28,42.65,43.78,49.08,50.82,51.7,52.04,52.10,52.18,52.45,52.84,53.02,
         88.76,97.20,103.80,110,115.80,116.55,117.28,118.65,123.38,125.30,
         150.10,150.58,151.25,154.04,154.55,155.18,155.85,156.32,157.41,
         190.40,190.60,191.40,192.32,193.12,193.78,194.54,195,196.44,197,198.10,198.64,199.54,199.73,200.72,
         201.25,202.3,203.44,206.4,256.24,275.56,277.78,279.52,281)
 assert list(times)==sorted(times)
 for t in times:
  pump(base+round((t-origin)*1000),t)
  key=frame(f'play-{t:06.2f}',t not in (88.76,112.04,125.30,256.24))
  if t==97.20:assert key==small
  if t==88.76:
   swim=page.evaluate('reachReview.swim()');assert swim and swim['bill']['opaque'] is None
   log['checks']['swimmer']=swim
  for id,at in marks.items():
   if t==at:assert key==references[id],(t,'1x')
 assert page.evaluate("document.querySelector('#play').textContent==='重播'")
 log['checks']['1x']=True
 now=base+290000
 if performance:
  for t in (200.72,193.12,155.18,150.58,117.28,52.10,39.44,25.06):
   # Seek through other rigs, then compare the same time with rate=3.
   seek(t,now);expected=log['samples'][f'play-{t:06.2f}']
   assert frame(f'scrub-{t:06.2f}')==expected,t
   setval('scrub',round(t-3,2));setval('rate',3,'change');click('play')
   now+=1000;pump(now,t);assert frame(f'fast-{t:06.2f}')==expected,t
   click('play');setval('rate',1,'change')
 if refine:
  seek(97.20,now);assert frame('scrub-listen')==log['samples']['play-097.20']
  setval('scrub',94.20);setval('rate',3,'change');click('play')
  now+=1000;pump(now,97.20);assert frame('fast-listen')==log['samples']['play-097.20']
  click('play');setval('rate',1,'change')
 for id in ('duck','pond','egret'):
  t=marks[id];seek(t,now);assert frame('scrub-'+id)==references[id]
  setval('scrub',round(t-3,2));setval('rate',3,'change');click('play')
  now+=1000;pump(now,t);assert frame('fast-'+id)==references[id]
  click('play');setval('rate',1,'change')
 log['checks']['3x']=True;log['checks']['reverse']=True
 seek(280.54,now);setval('rate',3,'change');click('play');now+=200;pump(now,281)
 assert page.evaluate("document.querySelector('#play').textContent==='重播'&&!reachReview.audio().enabled")
 width(1280,2560)
 if performance:
  for t in (52.10,155.18,193.12,199.74,200.72):
   seek(t,now);frame(f'act-{t:06.2f}-2k')
 elif refine:
  for t in (96.6,97.2,98.7):
   seek(t,now);frame(f'listen-{t:06.2f}-2k')
 for id,t in marks.items():
  click('mark-'+id);pump(now,t);frame(id+'-2k')
  if id=='duck' and approved:
   diff=ImageChops.difference(Image.open(approved).convert('RGB'),Image.open(out/'duck-2k.png').convert('RGB'))
   log['checks']['approvedDuck']=diff.getbbox()
   assert diff.getbbox() is None,diff.getbbox()
 browser.close()
if previous:
 frozen=previous['samples'];current=log['samples']
 keys=sorted(current.keys()&frozen.keys())
 difference=[k for k in keys if current[k]!=frozen[k]]
 # Only the juvenile and heart-plume windows may repaint the three-bird
 # proof. The name of the start shortcut denotes a still at 195.00s.
 allowed={'play-193.12','play-195.00','start-duck','play-200.72','play-202.00'} if performance else set()
 log['checks']['baseline']={'hash':previous['file'],'shared':keys,'changed':difference}
 note('SHARED',len(keys),'CHANGED',difference)
 assert not set(difference)-allowed,difference
 assert {'pond-2k','duck-2k','egret-2k','play-088.76','play-198.64'}<=set(keys)
note('PASS',log['file'])
