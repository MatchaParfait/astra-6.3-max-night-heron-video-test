"""Use real DOM controls and offline WebGL without changing the renderer's public interface."""
from __future__ import annotations
import base64,fcntl,hashlib,json,os,sys
from pathlib import Path
from contextlib import contextmanager
from playwright.sync_api import sync_playwright
root=Path(__file__).absolute().parents[1]
html=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'artifacts/沿水-湿地漫游-单文件.html'
out=root/'artifacts/wetland-pilot';out.mkdir(parents=True,exist_ok=True)
report={'sha256':hashlib.sha256(html.read_bytes()).hexdigest(),'errors':[],'network':[],'checks':{}}
clock="""(()=>{let frame=[],now=1000;window.requestAnimationFrame=fn=>{frame.push(fn);return frame.length};Object.defineProperty(performance,'now',{value:()=>now});window.pump=n=>{now=n;const q=frame;frame=[];q.forEach(fn=>fn(n));};})();"""
@contextmanager
def lease():
 with open('/tmp/nightwatch3d-chromium.lock','a') as f:
  fcntl.flock(f,fcntl.LOCK_EX)
  try:yield
  finally:fcntl.flock(f,fcntl.LOCK_UN)
with sync_playwright() as pw,lease():
 browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH',str(root.parent/'.render-tools/runtime/chromium')),
   args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 page=browser.new_page(offline=True,viewport={'width':1000,'height':810})
 page.set_default_timeout(90000);page.add_init_script(clock)
 page.on('pageerror',lambda e:report['errors'].append(str(e)));page.on('console',lambda m:report['errors'].append(m.text) if m.type=='error' else None)
 page.on('request',lambda req:report['network'].append(req.url) if req.url.startswith(('http:','https:')) else None)
 page.goto(html.as_uri()+'?review=1',wait_until='commit')
 page.wait_for_function('()=>!!window.wetlandExplorer||document.querySelector("#notice")?.textContent.startsWith("需要支持")',polling=250)
 def state():return page.evaluate('()=>wetlandExplorer.inspect()')
 def count():return page.locator('canvas').count()
 def click(id):page.locator('#'+id).click()
 def select(id,value):page.locator('#'+id).select_option(value)
 def pump(t):page.evaluate('t=>pump(t)',t)
 def shoot(name):
  data=page.evaluate('()=>document.querySelector("canvas").toDataURL()').split(',',1)[1]
  (out/(name+'.png')).write_bytes(base64.b64decode(data))
 def actor(s,id):return next(a for a in s['actors'] if a['id']==id)
 def slider(id,value):page.locator('#'+id).evaluate('(o,x)=>{o.value=x;o.dispatchEvent(new Event("input"))}',str(value))
 pump(1000)
 assert count()==1 and page.locator('#screen').get_attribute('data-ready')=='true' and not report['errors'],report
 first=state(); assert first['mode']=='free' and len(first['actors'])>=10 and len(first['actions'])>=16
 shoot('01-willow')
 select('place','shoal');click('place-now')
 select('actor','juvenile');select('action','juvenile-catch');click('replay');slider('action-rate',.5)
 select('actor','duck');select('action','duck-cross');click('replay');slider('action-rate',2)
 pump(1240);s=state()
 assert abs(actor(s,'juvenile')['time']-.12)<.001 and abs(actor(s,'duck')['time']-.48)<.001,s
 select('actor','juvenile');click('pause-action');before=state()
 page.keyboard.down('KeyW');pump(1480);page.keyboard.up('KeyW')
 after=state()
 assert actor(after,'juvenile')['time']==actor(before,'juvenile')['time']
 assert actor(after,'duck')['time']>actor(before,'duck')['time'] and before['camera']['position']!=after['camera']['position']
 assert after['camera']['position'][1]>=after['camera']['floor']+.329
 slider('action-time',5.63);pump(1540);cluster=state()
 shoot('02-catch-free')
 assert cluster['effect']['fish'] or cluster['effect']['liftSpray'] or cluster['effect']['waterCluster'],cluster['effect']
 base=state();click('mode-director');slider('film-time',55.78);pump(1600)
 director=state();shoot('03-handoff-director')
 assert director['mode']=='director' and director['directorLens'] and director['camera']['matrix']!=base['camera']['matrix']
 assert director['filmDuration']>287.65
 click('mode-free');pump(1660);back=state()
 assert back['camera']['matrix']==base['camera']['matrix'],(back,base)
 for id in ('juvenile','duck'):
  for k in ('time','rate','playing','action'):assert actor(back,id)[k]==actor(base,id)[k],(id,k)
 assert back['effect']['catchSource']==base['effect']['catchSource']
 assert not report['errors'] and not report['network'],report
 report['checks']={'actors':len(back['actors']),'actions':len(back['actions']),'sameFreeCamera':True,
   'source':director['filmSource'],'duration':director['filmDuration'],'catch':cluster['effect'],'cosynchronous':True}
 browser.close()
(out/'checks.json').write_text(json.dumps(report,ensure_ascii=False,indent=2));print(json.dumps(report,ensure_ascii=False),flush=True)
