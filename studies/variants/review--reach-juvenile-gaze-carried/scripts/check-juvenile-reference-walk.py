"""Run the exact 11.2-second short on the regular controls in an offline browser."""
from pathlib import Path
import base64,hashlib,json,os,sys
from playwright.sync_api import sync_playwright
film=Path(sys.argv[1]).resolve()
baseline=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else None
sha=lambda b:hashlib.sha256(b).hexdigest()
digest=sha(film.read_bytes());out=film.parent/('reference-walk-'+digest[:10]);out.mkdir(exist_ok=True)
report={'sha256':digest,'frames':{},'requests':[],'errors':[]}
clock="""(()=>{
 let now=1000,queued=[];Object.defineProperty(performance,'now',{value:()=>now});
 window.requestAnimationFrame=f=>queued.push(f);
 window.pump=n=>{now=n;let jobs=queued;queued=[];for(const f of jobs)f(n);
 return document.querySelector('#time').value}
})()"""
START,END=233.44,244.64
def snap(label):
    raw=p.evaluate('()=>document.querySelector("canvas").toDataURL("image/jpeg",0.96)')
    b=base64.b64decode(raw.split(',')[1]);(out/(label+'.jpg')).write_bytes(b)
    report['frames'][label]=sha(b)
    print(label,sha(b)[:12],flush=True)
    return sha(b)
def clock_ui(ms,t):
    got=p.evaluate('ms=>pump(ms)',ms)
    m=int(t)//60;tail=t-m*60
    assert got==f'{m:02d}:{tail:05.2f} / 04:04.64',(got,t)
def btn(s):
    p.evaluate('s=>document.querySelector(s).click()',s)
def seek(t):
    p.evaluate("""t=>{const x=document.querySelector('#scrub');x.value=t;x.dispatchEvent(new Event('input'))}""",t)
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
    report['metadata']=p.evaluate('()=>[reachReview.metadata,document.querySelector("#scrub").min,document.querySelector("#scrub").max,document.querySelector("#rate").value,document.querySelector("#juvenile-forward-ab").ariaPressed]')
    assert report['metadata'][0]['runtime']==281 and report['metadata'][0]['preview']==[START,END]
    assert report['metadata'][0]['site']=='reach-art' and report['metadata'][1:]==['233.44','244.64','1','true']
    btn('#play')
    sequential = [float(t) for t in os.getenv('REF_WALK_PHASES','239.46,239.57,239.68,239.79,239.90,240.01,240.12,240.23,240.34,240.45').split(',')]
    marks = sorted({START, 235.50, 238.42, 240.30, 242.24, END, *sequential})
    for t in marks:
        clock_ui(round(1000+(t-START)*1000),t)
        snap('b-%.2f'%t)
    assert p.locator('#play').text_content()=='重播'
    btn('#play');clock_ui(12200,START)
    assert snap('replay')==report['frames']['b-233.44']
    seek(240.30);clock_ui(12300,240.30)
    btn('#juvenile-forward-ab');clock_ui(12400,240.30)
    assert snap('a-240.30')!=report['frames']['b-240.30']
    for i,t in enumerate([235.50,238.42,242.24]):
        seek(t);clock_ui(12500+100*i,t);snap('a-%.2f'%t)
    if baseline:
        for t in [235.50,238.42,240.30,242.24]:
            n='%.2f'%t
            assert report['frames']['a-'+n]==sha((baseline/('a-'+n+'.jpg')).read_bytes()),'original changed at '+n
    btn('#juvenile-forward-ab');clock_ui(13100,242.24)
    assert snap('return-242.24')==report['frames']['b-242.24']
    seek(START);clock_ui(13200,START)
    p.evaluate('()=>{const r=document.querySelector("#rate");r.value="3";r.dispatchEvent(new Event("change"))}')
    btn('#play');clock_ui(13200+(240.30-START)*1000/3,240.30)
    assert snap('3x-240.30')==report['frames']['b-240.30']
    assert not report['errors'] and not report['requests'],report
    report['originalMatched']=baseline is not None
    report['sequentialFilmTimes']=sequential
    (out/'qa.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
    browser.close()
