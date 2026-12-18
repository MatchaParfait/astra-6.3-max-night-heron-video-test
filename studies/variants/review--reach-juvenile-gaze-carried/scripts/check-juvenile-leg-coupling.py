"""Exact offline redraw. Save same-frame shots around both walk directions."""
from pathlib import Path
import base64,hashlib,json,os,sys
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
film=Path(sys.argv[1]).resolve()
previous=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else None
sha=lambda b:hashlib.sha256(b).hexdigest()
steady=os.getenv('STEADY_CHECK')=='1'
digest=sha(film.read_bytes());out=film.parent/(('steady-' if steady else 'coupling-')+digest[:10]);out.mkdir(exist_ok=True)
report={'sha256':digest,'frames':{},'errors':[],'requests':[]}
clock="""(()=>{
 let now=1000,q=[];Object.defineProperty(performance,'now',{value:()=>now});
 window.requestAnimationFrame=f=>q.push(f);
 window.pump=n=>{now=n;let jobs=q;q=[];for(const f of jobs)f(n);return document.querySelector('#time').value}
})()"""
START,END=233.44,244.64
first=[237.86,237.97,238.08,238.19,238.30,238.42,238.53,238.64]
second=[243.84,243.95,244.06,244.17,244.28,244.39,244.50]
if steady:
    first=sorted(first+[237.92,238.03,238.14,238.25,238.36,238.47,238.58,239.46,239.57,239.68,239.79,239.90,240.01,240.12])
    second=sorted(second+[243.90,244.01,244.12,244.23,244.34,244.45])
def shot(label):
    value=p.evaluate('()=>document.querySelector("canvas").toDataURL("image/jpeg",0.96)')
    data=base64.b64decode(value.split(',')[1]);(out/(label+'.jpg')).write_bytes(data)
    report['frames'][label]=sha(data);print(label,sha(data)[:12],flush=True);return sha(data)
def pump(ms,expected):
    got=p.evaluate('ms=>pump(ms)',ms);m=int(expected)//60
    assert got==f'{m:02d}:{expected-m*60:05.2f} / 04:04.64',(got,expected)
def button(s):
    p.evaluate('s=>document.querySelector(s).click()',s)
def seek(t):
    p.evaluate('t=>{let e=document.querySelector("#scrub");e.value=t;e.dispatchEvent(new Event("input"))}',t)
def high(t):
    p.evaluate('t=>reachReview.sample(t,true)',t)
def collate():
    # Crop only the evidence plate. The actual app/camera is unchanged.
    if steady:
        boxes=[(.101,.191,.334,.402),(.115,.191,.356,.405)]
    else:
        boxes=[(.280,.499,.464,.759),(.296,.508,.470,.764)]
    im=Image.new('RGB',(4*348,2*278),(19,24,26));d=ImageDraw.Draw(im)
    for i,(t,box) in enumerate(zip(['238.42','240.23'],boxes)):
        for j,digit in enumerate(['A','B']):
            for k,region in enumerate([box,(box[0]+.048,box[1]+.088,box[2]-.011,box[3])]):
                src=Image.open(out/(digit.lower()+'-'+t+'-native.jpg'))
                bounds=tuple(round(s*(src.width if kx%2==0 else src.height)) for kx,s in enumerate(region))
                src=src.crop(bounds)
                src.thumbnail((348,251))
                x=(j*2+k)*348;y=i*278
                im.paste(src,(x,y))
                caption=('head and bill' if not k else 'eye and throat') if steady else ('root and skin' if not k else 'hock to foot')
                d.text((x+9,y+255),f'{digit} / {t}s / '+caption,fill='white')
    im.save(out/('same-camera-gaze-a-b.jpg' if steady else 'same-camera-joint-a-b.jpg'),quality=94)
with sync_playwright() as w:
    binary=os.getenv('CHROMIUM_PATH',str(Path(__file__).resolve().parents[2]/'.render-tools/runtime/chromium'))
    browser=w.chromium.launch(executable_path=binary,args=['--use-gl=angle','--use-angle=swiftshader',
       '--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
    p=browser.new_page(offline=True,viewport={'width':352,'height':750});p.set_default_timeout(180000)
    p.add_init_script(clock)
    p.on('pageerror',lambda x:report['errors'].append(str(x)))
    p.on('console',lambda x:report['errors'].append(x.text) if x.type=='error' else None)
    p.on('request',lambda x:report['requests'].append(x.url) if x.url.startswith(('http:','https:')) else None)
    p.goto(film.as_uri()+'?coupling-audit=1',wait_until='commit')
    p.wait_for_function('()=>!!window.reachReview&&document.querySelector("canvas").width===768',polling=100)
    report['metadata']=p.evaluate('()=>[reachReview.metadata,document.querySelector("#scrub").min,document.querySelector("#scrub").max,document.querySelector("#rate").value,document.querySelector("#juvenile-forward-ab").ariaPressed]')
    assert report['metadata'][0]['preview']==[START,END] and report['metadata'][0]['site']=='reach-art'
    assert report['metadata'][1:]==['233.44','244.64','1','true']
    button('#play')
    report['normalFilmTimes']=[first,second]
    for t in [START,*first,240.23,242.24,*second,END]:
        pump(round(1000+(t-START)*1000),t);shot('b-%.2f'%t)
    assert p.locator('#play').text_content()=='重播'
    button('#play');pump(12200,START)
    assert shot('replay')==report['frames']['b-233.44']
    seek(238.42);pump(12300,238.42)
    button('#juvenile-forward-ab');pump(12400,238.42)
    assert shot('a-238.42')!=report['frames']['b-238.42']
    seek(240.23);pump(12500,240.23);shot('a-240.23')
    seek(244.50);pump(12600,244.50);shot('a-244.50')
    if previous:
        for t in (['238.42','240.23','244.50'] if steady else ['238.42','240.23']):
            assert report['frames']['a-'+t]==sha((previous/('b-'+t+'.jpg')).read_bytes()),t
    button('#juvenile-forward-ab');pump(12700,244.50)
    assert shot('return-244.50')==report['frames']['b-244.50']
    seek(START);pump(12800,START)
    p.evaluate('()=>{const r=document.querySelector("#rate");r.value="3";r.dispatchEvent(new Event("change"))}')
    button('#play');pump(12800+(238.42-START)*1000/3,238.42)
    assert shot('3x-238.42')==report['frames']['b-238.42']
    high(250.42);shot('b-250.42-opposite')
    button('#juvenile-forward-ab');high(250.42);shot('a-250.42-opposite')
    p.set_viewport_size({'width':1280,'height':840})
    p.wait_for_function('()=>document.querySelector("canvas").width===2560',polling=100)
    for t in [238.42,240.23]:
        high(t);shot('a-%.2f-native'%t)
        button('#juvenile-forward-ab');high(t);shot('b-%.2f-native'%t);button('#juvenile-forward-ab')
    browser.close()
assert not report['errors'] and not report['requests'],report
report['baselineSamePixels']=previous is not None
(out/'qa.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
collate()
