"""Native-pixel comparison of two unmodified, offline WebGL screenshots."""
from base64 import b64encode
from hashlib import sha256
from pathlib import Path
from os import getenv
from sys import argv
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
import json

project=Path(__file__).resolve().parents[1]
baseline=Path(argv[1]).resolve() if len(argv)>1 else project.parent/'nightwatch3d-great-egret'
dirs=[p/'artifacts/egret-proof' for p in (baseline,project)]
images=[d/'face.png' for d in dirs]
source=[Image.open(f).convert('RGB') for f in images]
assert all(m.size==(2560,1440) for m in source)
assert sha256(images[0].read_bytes()).hexdigest()=='2583480a272226fed28893cbade958914ac1b1ae2a194c051a67e9b5d9d179ee'
def difference(key):
    a,b=(Image.open(d/(key+'.png')).convert('RGB') for d in dirs)
    delta=ImageChops.difference(a,b)
    peak=ImageChops.lighter(ImageChops.lighter(delta.getchannel(0),delta.getchannel(1)),delta.getchannel(2))
    x=peak.histogram()
    return dict(box=delta.getbbox(),peak=max(i for i,v in enumerate(x) if v),
        pixels=sum(x[1:]),over10=sum(x[11:]))
delta=difference('face')
print(delta,flush=True)
left,top,right,bottom=delta['box']
assert left>=420 and top>=565 and right<=1260 and bottom<=755
assert delta['over10']>=800
assert difference('feet')['pixels']==difference('shoulder')['pixels']==0
proof={'before':sha256(images[0].read_bytes()).hexdigest(),'after':sha256(images[1].read_bytes()).hexdigest(),
       'face':delta,'side':difference('side'),'body':difference('shoulder'),'feet':difference('feet')}
(dirs[1]/'bill-delta.json').write_text(json.dumps(proof,indent=2))

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=getenv('CHROMIUM_PATH',str(project.parent/'.render-tools/runtime/chromium')),
        args=['--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1280,'height':740},offline=True)
    # The browser crops identically without resizing, grading or filtering either image.
    body="""<!doctype html><meta charset=utf-8><style>
    *{margin:0;box-sizing:border-box}
    body{background:#13272e;color:#ecede7;padding:20px 32px;font:18px system-ui,sans-serif}
    section{display:flex;align-items:center;gap:16px;margin-bottom:14px;background:#1b353b;border-radius:11px}
    figure{width:1100px;height:310px;overflow:hidden;position:relative;border-radius:0 10px 10px 0}
    img{position:absolute;left:-352px;top:-475px}
    div{text-align:center;width:100px}b{display:block;color:#e8cf98;font:italic 28px Georgia,serif}
    small{color:#bbcccb;letter-spacing:.07em}
    </style>"""
    for key,note,file in zip('AB', ['原版','轻磨'], images):
        body+='<section><div><b>'+key+'</b>'+note+'</div><figure><img src="data:image/png;base64,'+b64encode(file.read_bytes()).decode()+'"></figure></section>'
    body+='<small>沿水 · 大白鹭　｜　同一机位与光照 · 眼喙近景原尺寸</small>'
    page.set_content(body)
    page.screenshot(path=dirs[1]/'bill-ab.png')
    browser.close()
