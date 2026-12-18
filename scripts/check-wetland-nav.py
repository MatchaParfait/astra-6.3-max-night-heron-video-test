"""Exercise actual scene collider pairs and the public keyboard entry points."""
from __future__ import annotations
import base64,fcntl,hashlib,json,math,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
path=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'artifacts/combined-ready/沿水-导演完整版与湿地漫游-离线.html'
out=root/'artifacts/nav-qa';out.mkdir(exist_ok=True)
report={'sha':hashlib.sha256(path.read_bytes()).hexdigest(),'errors':[],'requests':[]}
clock="""(()=>{let frames=[],now=1000;window.requestAnimationFrame=f=>frames.push(f);window.step=(inc=0)=>{now+=inc;const q=frames;frames=[];q.forEach(f=>f(now));};})();"""
with open('/tmp/nightwatch3d-chromium.lock','a') as lock,sync_playwright() as browser_factory:
 fcntl.flock(lock,fcntl.LOCK_EX);print('Got navigation test lease',flush=True)
 b=browser_factory.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH',str(root.parent/'.render-tools/runtime/chromium')),
    args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(offline=True,viewport={'width':990,'height':800});p.add_init_script(clock);p.set_default_timeout(120000)
 p.on('pageerror',lambda err:report['errors'].append(str(err)))
 p.on('console',lambda msg:report['errors'].append(msg.text) if msg.type=='error' else None)
 p.on('request',lambda req:report['requests'].append(req.url) if req.url.startswith(('http:','https:')) else None)
 p.goto(path.as_uri()+'?review=1',wait_until='commit')
 p.wait_for_function('()=>!!window.wetlandExplorer||document.querySelector("#notice")?.textContent.startsWith("需要支持")',polling=120)
 def state():return p.evaluate('()=>wetlandExplorer.inspect()')
 def tick(ms=0):p.evaluate('x=>step(x)',ms)
 def go(place):
  p.locator('#place').select_option(place);p.locator('#place-now').click()
 def cam():return state()['camera']
 tick()
 # Include rays that enter actual terrain object bounds, and enough rays
 # inside tree groups and the bridge so "all miss" cannot pass the audit.
 sites=[]
 for key in ('willow','shoal','bridge','hook','adult','juvenileLate','duck','egret'):
  go(key);sites.append(cam()['position'])
 pairs=[]
 for h,(x,y,z) in enumerate(sites+[[-33,1.65,8.7],[10.12,.9,6.38],[6.88,.78,4.88],[34.25,.78,-12.75]]):
  for i in range(36):
   a=i*2.399963229728653+h*.67
   r=.10+(i%8)*.255;v=.14+(i%5)*.125
   st=[x+math.cos(a)*r,y+(i%7-3)*.164,z+math.sin(a)*r]
   pairs.append([st,[st[0]+math.cos(a*1.72)*v,st[1]+.3*math.sin(a),st[2]+math.sin(a*1.72)*v]])
 stats=p.evaluate('pairs=>wetlandExplorer.navigationCheck(pairs)',pairs)
 report['equivalence']=stats
 assert not stats['mismatches'] and stats['nOld']>=45 and stats['witnesses']>=65 and stats['triangles']>10000,stats
 assert all('rushes' not in s.lower() for s in stats['meshes'])
 print(stats,flush=True)
 go('duck');tick()
 initial=cam();p.keyboard.down('KeyD');tick(120);p.keyboard.up('KeyD');shifted=cam()
 travel=math.dist(initial['position'],shifted['position'])
 assert abs(travel-.282)<.009,travel
 for ms in (85,120,180,180,180,180):
  p.keyboard.down('KeyE');tick(ms);p.keyboard.up('KeyE')
 above=cam()
 assert abs(above['position'][1]-above['floor']-.33)<.006,above
 go('bridge');tick()
 p.keyboard.down('KeyD');tick(120);p.keyboard.up('KeyD')
 bridge=cam();assert bridge['position'][1]>=bridge['floor']+.329,bridge
 deck=p.evaluate('()=>wetlandExplorer.navigationFloor(10.428,9.001)')
 assert deck['floor']>.42 and deck['floor']-deck['bare']>.25,deck
 for name in ('KeyW','KeyD'):p.keyboard.down(name)
 p.keyboard.press('Escape');before=cam();tick(125);after=cam()
 assert after['position']==before['position'],(before,after)
 for name in ('KeyW','KeyD'):p.keyboard.up(name)
 p.locator('#mode-director').click()
 p.locator('#chapter').select_option('254.9')
 d=state()
 assert d['mode']=='director' and d['filmRunning'] and abs(d['filmTime']-260.9365375)<1e-7
 # No integration work is counted by switching to the director.
 assert not report['errors'] and not report['requests'],report
 report['controls']={'120ms_level_travel':travel,'floor_margin':above['position'][1]-above['floor'],'verified_deck':deck,'esc_stops':True,'chapter_plays':True}
 b.close()
(out/'checks.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps(report,ensure_ascii=False),flush=True)
