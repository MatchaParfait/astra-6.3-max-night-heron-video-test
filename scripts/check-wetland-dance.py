"""Act through the official page; compare real motion, exact input and encoded data."""
from __future__ import annotations
import base64,fcntl,hashlib,json,math,os,re,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'artifacts/dance-ready/沿水-导演完整版与湿地漫游-离线.html'
old=root.parent/'nightwatch3d-wetland-explorer-surface/artifacts/ready-land/沿水-导演完整版与湿地漫游-离线.html'
sha=lambda data:hashlib.sha256(data).hexdigest()
out=root/'artifacts/dance-qa'/sha(html.read_bytes())[:12];out.mkdir(parents=True,exist_ok=True)
report={'sha':sha(html.read_bytes()),'network':[],'errors':[],'frames':{},'embedded':{}}
for key in ('river-track','credits-link','export-guide'):
 pattern=rb'<[^>]+id="'+key.encode()+rb'"[^>]+(?:src|href)="[^,]+,([\w+/=]+)"'
 target=re.search(pattern,html.read_bytes()).group(1);source=re.search(pattern,old.read_bytes()).group(1)
 assert target==source,key
 report['embedded'][key]=sha(base64.b64decode(target,validate=True))
clock="""(()=>{let q=[],now=1000;Object.defineProperty(performance,'now',{value:()=>now});window.requestAnimationFrame=f=>q.push(f);window.advance=n=>{now+=n;const f=q;q=[];for(const x of f)x(now);};})();"""
with open('/tmp/nightwatch3d-chromium.lock','a') as lock,sync_playwright() as p:
 print('Dance browser test waiting for lease',flush=True)
 fcntl.flock(lock,fcntl.LOCK_EX)
 print('Dance browser started',flush=True)
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH',str(root.parent/'.render-tools/runtime/chromium')),
   args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 page=browser.new_page(offline=True,viewport={'width':1040,'height':800})
 page.set_default_timeout(120000);page.add_init_script(clock)
 page.on('pageerror',lambda e:report['errors'].append(str(e)))
 page.on('console',lambda q:report['errors'].append(q.text) if q.type=='error' else None)
 page.on('request',lambda q:report['network'].append(q.url) if q.url.startswith(('http:','https:')) else None)
 page.goto(html.as_uri()+'?review=1',wait_until='commit')
 page.wait_for_function('()=>!!window.wetlandExplorer||document.querySelector("#notice")?.textContent.startsWith("需要支持")',polling=120)
 def tick(ms=0):page.evaluate('n=>advance(n)',ms)
 def click(key):page.locator('#'+key).click()
 def select(key,value):page.locator('#'+key).select_option(value)
 def slider(key,t):page.locator('#'+key).evaluate('(o,t)=>{o.step="any";o.value=String(t);o.dispatchEvent(new Event("input"))}',t)
 def get():return page.evaluate('()=>wetlandExplorer.inspect()')
 def by(s,key):return next(x for x in s['actors'] if x['id']==key)
 def read(name):
  s=get()
  shot=page.evaluate('()=>({p:wetlandExplorer.projectActor("adult"),png:document.querySelector("canvas").toDataURL()})')
  img=base64.b64decode(shot['png'].split(',',1)[1]);(out/(name+'.png')).write_bytes(img)
  info={'sha':sha(img),'actor':by(s,'adult'),'duck':by(s,'duck'),
        'project':shot['p'],'camera':s['camera']['matrix'],'directorAccent':s.get('filmDanceAccent'),
        'mode':s['mode'],'filmSource':s['filmSource'],'filmTime':s['filmTime']}
  report['frames'][name]=info
  c=info['project']
  assert max(abs(c[0]),abs(c[1]))<.95 and -1<c[2]<1,(name,'not in view',c)
  assert by(s,'adult')['visible'] and not report['errors'] and not report['network'],report
  print(name,info['sha'][:12],c,flush=True)
  return info
 def position(info):return info['actor']['position']
 tick()
 select('place','adult');click('place-now');select('actor','adult');select('action','adult-stalk');slider('action-time',6.8);tick()
 a=read('01-ROAM-Stalk-LegacyPlace')
 select('action','adult-dance');click('replay');tick()
 b=read('02-ROAM-Dance-First')
 assert math.dist(position(a),position(b))<.005 and a['camera']==b['camera'],(position(a),position(b))
 click('pause-action')
 slider('action-time',2.04);tick()
 c=read('03-ROAM-Dance-Peak')
 assert math.dist(position(b),position(c))<.63 and c['camera']==b['camera']
 assert c['actor']['pose']['head'][1]>b['actor']['pose']['head'][1]+.08,(b['actor'],c['actor'])
 select('actor','duck');click('replay');select('actor','adult')
 click('replay');tick(205);u=get()
 assert abs(by(u,'duck')['time']-.205)<1e-4 and abs(by(u,'adult')['time']-.205)<1e-4
 click('replay');tick(0);v=get()
 assert abs(by(v,'duck')['time']-.205)<1e-4 and by(v,'adult')['time']==0
 assert math.dist(by(v,'adult')['position'],position(b))<1e-7
 click('action-here');tick()
 assert by(get(),'adult')['position']==position(b),'explicit camera bookmark changed the bird'
 saved=get();assert saved['place']=='dance'
 click('mode-director');click('film-dance')
 launched=get()
 assert launched['filmRunning'] and abs(launched['filmTime']-260.9365375)<1e-6,(launched['filmTime'],launched['filmRunning'])
 click('film-play')
 for t,name in [(254.27,'04-DIRECTOR-Lead'),(255.84,'05-DIRECTOR-Ready'),(256.24,'06-DIRECTOR-Peak'),(256.64,'07-DIRECTOR-Land')]:
  shown=page.evaluate('t=>wetlandExplorer.showOf(t)',t)
  slider('film-time',shown);tick();a1=read(name)
  assert abs(a1['filmSource']-t)<1e-6 and abs(a1['filmTime']-(t+6.6665375))<1e-6
 assert report['frames']['06-DIRECTOR-Peak']['directorAccent']>.92
 assert len({q['sha'] for q in report['frames'].values()})==len(report['frames'])
 click('mode-free');tick();after=get()
 assert after['camera']['matrix']==saved['camera']['matrix']
 for k in ('adult','duck'):
  for attr in ('time','action','playing','position','rate'):assert by(after,k)[attr]==by(saved,k)[attr]
 assert not report['network'] and not report['errors']
 browser.close()
(out/'checks.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps({'sha':report['sha'],'embedded':report['embedded'],'frames':len(report['frames']),
 'unchangedFreeCamera':True,'noTeleport':True,'repeatExact':True,'otherDuckPreserved':True,'errors':[],'network':[]},ensure_ascii=False),flush=True)
