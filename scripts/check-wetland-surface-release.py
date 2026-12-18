"""Cold open and verify the three affected places in the exact scored surface build."""
import base64,fcntl,hashlib,json,re,sys,zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
candidate=Path(sys.argv[1]).resolve();reference=Path(sys.argv[2]).resolve()
out=root/'artifacts/release-surface-qa';out.mkdir(exist_ok=True)
hashb=lambda b:hashlib.sha256(b).hexdigest()
sha=lambda p:hashb(p.read_bytes())
SCORE={}
for key in ('river-track','credits-link','export-guide'):
 pattern=rb'<[^>]+id="'+key.encode()+rb'"[^>]+(?:src|href)="[^,]+,([\w+/=]+)"'
 a=re.search(pattern,reference.read_bytes()).group(1);b=re.search(pattern,candidate.read_bytes()).group(1)
 assert a==b,(key,'embedded asset changed')
 SCORE[key]=hashb(base64.b64decode(b,validate=True))
with zipfile.ZipFile(candidate.with_suffix('.zip')) as z:
 assert z.namelist()==[candidate.name] and z.testzip() is None and hashb(z.read(candidate.name))==sha(candidate)
report={'html_sha':sha(candidate),'bytes':candidate.stat().st_size,'zip_sha':sha(candidate.with_suffix('.zip')),
 'embedded_unchanged':SCORE,'errors':[],'network':[],'frames':{}}
print('Pack and embedded fingerprints passed. Waiting for browser lease.',flush=True)
with open('/tmp/nightwatch3d-chromium.lock','a') as lock,sync_playwright() as p:
 fcntl.flock(lock,fcntl.LOCK_EX);print('Browser lease held',flush=True)
 browser=p.chromium.launch(executable_path=str(root.parent/'.render-tools/runtime/chromium'),
  args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 page=browser.new_page(offline=True,viewport={'width':1000,'height':740});page.set_default_timeout(100000)
 page.on('pageerror',lambda e:report['errors'].append(str(e)))
 page.on('console',lambda q:report['errors'].append(q.text) if q.type=='error' else None)
 page.on('request',lambda q:report['network'].append(q.url) if q.url.startswith(('http:','https:')) else None)
 page.add_init_script('''(()=>{let q=[];window.requestAnimationFrame=f=>q.push(f);window.stepOnce=()=>{const f=q;q=[];for(const x of f)x(performance.now());};})();''')
 page.goto(candidate.as_uri()+'?review=1',wait_until='commit')
 page.wait_for_function('()=>!!window.wetlandExplorer||document.querySelector("#notice")?.textContent.startsWith("需要支持")',polling=120)
 take=lambda:page.evaluate('()=>wetlandExplorer.inspect()')
 def grab(label):
  page.evaluate('stepOnce()')
  assert not report['errors'] and not report['network'],report
  encoded=page.evaluate('()=>document.querySelector("canvas").toDataURL()')
  img=base64.b64decode(encoded.split(',',1)[1])
  digest=hashb(img)
  assert digest not in [m['sha'] for m in report['frames'].values()]
  state=take()
  report['frames'][label]={'sha':digest,'mode':state['mode'],'source':state['filmSource'],'place':state['place'],'eye':state['camera']['position']}
  (out/(label+'.png')).write_bytes(img)
  print(label,digest[:12],flush=True)
  return state
 first=grab('R0-Willow')
 assert first['selected']=='willow' and first['place']=='willow' and len(first['actors'])==10 and len(first['actions'])==18
 assert first['audio'] and first['audio']['available']
 page.locator('#place').select_option('shoal');page.locator('#place-now').click()
 assert grab('R1-Shoal')['place']=='shoal'
 page.locator('#mode-director').click()
 for point,label in [(127.36,'D-Bridge-Grass'),(236.19,'D-Mud-Shore')]:
  page.locator('#film-time').evaluate('(o,t)=>{o.step="any";o.value=wetlandExplorer.showOf(t);o.dispatchEvent(new Event("input"));}',point)
  s=grab(label);assert abs(s['filmSource']-point)<1e-5
 browser.close()
(out/'checks.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps(report,ensure_ascii=False),flush=True)
