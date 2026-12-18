"""Playback QA for the offline full cut. Don't skip the real MP3 for
transport. Explicit sample(t, True) draws selected native frames in a
second pass; ordinary playback-rate timing is not a claimed hardware FPS.
CLI: REACH_SOUND_MP3=... python scripts/check-reach-complete.py [--transport]
Use REACH_REFERENCE=artifacts/r35-final/proof.json for visual regression.
"""
import os, sys, json, re
from base64 import b64decode
from hashlib import sha256
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
f=Path(os.environ.get('REACH_HTML',root/'artifacts/夜鹭-沿水-完整版.html')).resolve()
doc=f.read_bytes()
sha=lambda raw:sha256(raw).hexdigest()
digest=sha(doc)
tracks=re.findall(rb'<audio id="river-track" preload="auto" src="data:audio/mpeg;base64,([A-Za-z0-9+/=]+)"></audio>',doc)
assert len(tracks)==1 and doc.count(b'<audio ')==1 and b'id="bridge-audio-asset"' not in doc
track_hash=sha(b64decode(tracks[0]))
assert track_hash==sha(Path(os.environ['REACH_SOUND_MP3']).read_bytes())
out=root/'artifacts'/('complete-'+digest[:10]);out.mkdir(exist_ok=True)
summary={'file':digest,'mix':track_hash,'cases':{},'samples':{},'errors':[],'network':[]}
def note(*args):
 (out/'checks.json').write_text(json.dumps(summary,indent=2,ensure_ascii=False));print(*args,flush=True)
note('CHECK',digest,track_hash)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH',str(root.parent/'.render-tools/runtime/chromium')),
  args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--autoplay-policy=user-gesture-required'])
 page=browser.new_page(offline=True,viewport={'width':1280,'height':1050})
 page.set_default_timeout(15000)
 page.on('pageerror',lambda e:summary['errors'].append(str(e)[:280]))
 page.on('console',lambda m:summary['errors'].append(m.text[:280]) if m.type=='error' else None)
 page.on('request',lambda r:summary['network'].append(r.url[:120]) if r.url.startswith(('http:','https:')) else None)
 page.goto(f.as_uri()+'?pose-only=1&guest-audit=1&swim-audit=1',wait_until='commit',timeout=180000)
 page.wait_for_function("()=>!!window.reachReview?.guests||document.querySelector('#notice')?.textContent",polling=200,timeout=240000)
 assert not summary['errors'] and not summary['network'],summary['errors']
 page.wait_for_function("()=>reachReview.audio().ready>=2||!reachReview.audio().available")
 summary['exclusive']=page.evaluate('reachReview.guests.exclusivity()')
 assert summary['exclusive']['frames']==16861 and not summary['exclusive']['simultaneous']
 assert page.evaluate("document.querySelectorAll('audio').length===1&&!document.getElementById('bridge-audio-toggle')")
 def state():return page.evaluate("""()=>({...reachReview.audio(),ui:document.querySelector('#time').value,
  button:document.querySelector('#play').textContent,film:+document.querySelector('#scrub').value})""")
 def check(name):
  a=state();a['displayLagInRealSeconds']=(a['at']-a['film'])/a['rate'];summary['cases'][name]=a;note(name,'UI',a['ui'],'audio',round(a['at'],3),'drift',round(a['drift'],3))
  assert a['available'] and not a['blocked'] and not summary['errors'] and not summary['network'],a
  return a
 def play(name,rate=1):
  page.wait_for_function('r=>{const a=reachReview.audio();return a.active&&!a.seeking&&a.ready>=2&&Math.abs(a.drift)<.145&&a.rate===r}',arg=rate)
  a=check(name)
  assert a['button']=='暂停' and abs(a['drift'])<.2 and abs(a['displayLagInRealSeconds'])<.16 and a['active'],a
  return a
 def rest(name,t):
  page.wait_for_function("t=>{const a=reachReview.audio();return !a.active&&!a.seeking&&Math.abs(a.at-t)<.04&&Math.abs(+document.getElementById('scrub').value-t)<.04}",arg=t)
  a=check(name)
  assert not a['active'] and abs(a['at']-t)<.04 and abs(a['film']-t)<.04,a
 def click(key):page.locator('#'+key).click()
 def change(rate):page.locator('#rate').select_option(str(rate))
 def seek(t):
  page.locator('#scrub').evaluate("""(e,t)=>{e.value=t;e.dispatchEvent(new Event('input',{bubbles:true}))}""",t)
  page.wait_for_function("t=>Math.abs(reachReview.audio().at-t)<.04&&document.querySelector('#play').textContent!=='暂停'",arg=t)
 a=check('preload only')
 assert a['enabled'] and a['at']==0 and not a['active'] and abs(a['duration']-281)<.08,a
 click('play');page.wait_for_timeout(350)
 a=play('first user play');assert .05<a['at']<5
 click('score-toggle');a=play('mute');assert a['muted'] and not a['enabled']
 click('score-toggle');assert play('restore sound')['enabled']
 change(3);page.wait_for_timeout(350);play('3x',3)
 click('mark-duck');rest('freeze while at 3x',198.64)
 click('follow-pond');page.wait_for_timeout(240);a=play('3x to pond',3);assert 94.70<=a['at']<101
 seek(52.1);rest('drag backward',52.1)
 change(1);click('play');page.wait_for_timeout(270);play('play after drag')
 click('play');page.wait_for_timeout(120);a=check('pause');assert not a['active'] and abs(a['drift'])<.04
 for t in (88,184,257):
  page.locator(f'[data-sound-at="{t}"]').click();page.wait_for_timeout(240)
  a=play('listen '+str(t));assert t<=a['at']<t+4,a
 for id,t in [('egret',274.70),('duck',195),('pond',94.70)]:
  click('follow-'+id);page.wait_for_timeout(260)
  a=play('follow '+id);assert t<=a['at']<t+4,a
 seek(124.62);click('play');page.wait_for_timeout(520);play('bridge x1 only')
 # Induce a missed frame, not an edit to the camera path.
 before=state()
 page.evaluate("""()=>{const stop=performance.now()+870;while(performance.now()<stop){};}""")
 page.wait_for_timeout(280);a=play('after a long frame')
 assert a['film']-before['film']<.96,(before,a)
 seek(280.56);change(3);click('play')
 page.wait_for_function("document.querySelector('#play').textContent==='重播'")
 rest('quiet at the end',281)
 click('play');page.wait_for_timeout(250);a=play('replay from zero',3);assert 0<a['at']<4
 click('mark-pond');rest('stop on reference',103.80)
 change(1)
 summary['transport']=True;note('TRANSPORT PASS')
 if '--transport' not in sys.argv:
  reference=json.loads(Path(os.environ['REACH_REFERENCE']).read_text())['samples'] if 'REACH_REFERENCE' in os.environ else None
  def sample(t,key):
   blob=b64decode(page.evaluate("""t=>{reachReview.sample(t,true);return document.querySelector('canvas').toDataURL()}""",t).split(',')[1])
   (out/(key+'.png')).write_bytes(blob);summary['samples'][key]=sha(blob)
   note(key,sha(blob)[:12])
   if reference:assert sha(blob)==reference[key],(key,sha(blob),reference[key])
   assert not summary['errors'] and not summary['network'] and not state()['active']
  for t,code in [(198.64,'duck-2k'),(103.8,'pond-2k'),(279.52,'egret-2k'),(52.10,'act-052.10-2k'),(155.18,'act-155.18-2k'),
                 (193.12,'act-193.12-2k'),(199.74,'act-199.74-2k'),(200.72,'act-200.72-2k')]:
   sample(t,code)
  page.set_viewport_size({'width':352,'height':840})
  page.wait_for_function("document.querySelector('canvas').width===768")
  for t in (20.6,25.06,39.44,51.7,52.1,52.45,88.76,97.2,103.8,117.28,125.3,150.58,155.18,
            193.12,195,197,198.64,199.73,200.72,201.25,203.44,256.24,275.56,277.78,279.52,281):
   sample(t,f'play-{t:06.2f}')
  summary['picture']=True
 browser.close()
note('PASS',digest)
