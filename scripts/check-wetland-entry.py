"""Verify the final not-for-hosting file, its first view and its embedded downloads."""
from __future__ import annotations
import os,base64,json,hashlib,re,sys,zipfile,fcntl
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
path=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'artifacts/ready/沿水-导演完整版与湿地漫游-离线.html'
out=root/'artifacts/ready-entry';out.mkdir(exist_ok=True)
hashdata=lambda p:hashlib.sha256(p).hexdigest()
blob=path.read_bytes()
with zipfile.ZipFile(path.with_suffix('.zip')) as z:
 assert z.namelist()==[path.name] and hashdata(z.read(path.name))==hashdata(blob) and z.testzip() is None
sha={}
for key in ('river-track','credits-link','export-guide'):
 data=re.search(rb'<[^>]+id="'+key.encode()+rb'"[^>]+(?:src|href)="[^,]+,([\w+/=]+)"',blob)
 sha[key]=hashdata(base64.b64decode(data.group(1),validate=True))
errors=[];network=[]
with open('/tmp/nightwatch3d-chromium.lock','a') as lock,sync_playwright() as p:
 fcntl.flock(lock,fcntl.LOCK_EX)
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH',str(root.parent/'.render-tools/runtime/chromium')),
    args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 page=browser.new_page(offline=True,accept_downloads=True,viewport={'width':1050,'height':880})
 page.set_default_timeout(150000)
 page.add_init_script('''(()=>{let q=[];window.requestAnimationFrame=f=>q.push(f);window.stepOnce=()=>{const f=q;q=[];for(const x of f)x(performance.now());};})();''')
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 page.on('request',lambda q:network.append(q.url) if q.url.startswith(('http:','https:')) else None)
 page.goto(path.as_uri()+'?review=1',wait_until='commit')
 page.wait_for_function('()=>!!window.wetlandExplorer||document.querySelector("#notice")?.textContent.startsWith("需要支持")',polling=150)
 state=lambda:page.evaluate('()=>wetlandExplorer.inspect()')
 page.evaluate('stepOnce()')
 first=state()
 assert first['selected']=='willow' and first['place']=='willow' and first['currentAction']=='willow-listen'
 assert not errors and page.locator('#screen').get_attribute('data-ready')=='true'
 page.screenshot(path=str(out/'first-view.png'))
 page.locator('#actor').select_option('juvenile')
 assert '原动作在「西浅滩 · 褐羽捕鱼」' in page.locator('#action-note').inner_text()
 canvas=page.locator('canvas').bounding_box()
 x,y,z=page.evaluate('()=>wetlandExplorer.projectActor("willow")')
 assert -.95<x<.95 and -.95<y<.95
 page.mouse.click(canvas['x']+(1+x)*canvas['width']/2,canvas['y']+(1-y)*canvas['height']/2)
 assert state()['selected']=='willow',state()['selected']
 page.locator('#mode-director').click()
 page.locator('#film-panel summary').click()
 with page.expect_download() as dl:page.locator('#export-guide').click()
 download=dl.value
 assert download.suggested_filename=='export-wetland-film.py'
 assert hashdata(download.path().read_bytes())==sha['export-guide']
 with page.expect_download() as license_dl:page.locator('#credits-link').click()
 assert hashdata(license_dl.value.path().read_bytes())==sha['credits-link']
 assert not network and not errors,(network,errors)
 browser.close()
report={'html_sha':hashdata(blob),'bytes':len(blob),'zip_sha':hashdata(path.with_suffix('.zip').read_bytes()),
 'zip_single_identical_file':True,'network':network,'errors':errors,'initial_actor':'willow',
 'selected_by_actual_canvas_click':True,'downloads_verified':sha}
(out/'checks.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps(report,ensure_ascii=False),flush=True)
