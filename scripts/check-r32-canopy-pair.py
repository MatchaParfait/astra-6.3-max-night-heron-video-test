"""Same camera, same film time, actual default art and reflections in both HTMLs."""
from base64 import b64decode
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import json
import os
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from playwright.sync_api import sync_playwright

cwd=Path.cwd()
base=Path(os.environ.get('REACH_BASE',cwd.parent/'nightwatch3d-reach-r31/artifacts/夜鹭-沿水-宽河段-R3.1审阅版.html')).resolve()
candidate=Path(os.environ.get('REACH_HTML',cwd/'artifacts/夜鹭-沿水-宽河段-R3.2审阅版.html')).resolve()
out=Path(os.environ.get('REACH_COMPARE_DIR',cwd/'artifacts/r32-qa')).resolve()
out.mkdir(parents=True,exist_ok=True)
frames=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH',str(cwd.parent/'.render-tools/runtime/chromium')),
        args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
    for label,file in [('before',base),('after',candidate)]:
        context=b.new_context(offline=True,viewport={'width':1280,'height':980})
        page=context.new_page()
        errors,network=[],[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        page.on('request',lambda r:network.append(r.url) if r.url.startswith(('http://','https://')) else None)
        page.goto(file.as_uri()+'?pose-only=1',wait_until='commit',timeout=180000)
        page.wait_for_function('()=>!!window.reachReview&&document.querySelector("canvas").width===2560',timeout=180000)
        view=page.evaluate("""()=>{
         const item=reachReview.sample(72.84,true);
         const canvas=document.querySelector('canvas');
         return {cam:item.camera,meta:reachReview.metadata,t:item.t,
          sound:document.getElementById('bridge-audio-asset').textContent.trim(),
          img:canvas.toDataURL('image/png'),size:[canvas.width,canvas.height]};
        }""")
        assert view['t']==72.84 and view['size']==[2560,1440],view['size']
        assert view['meta']['runtime']==281 and view['meta']['site']=='reach-art'
        view['sound']=sha256(b64decode(view['sound'])).hexdigest()
        assert view['sound']=='af27eb0e3b25952896b7136a98cab9c80243fd8f4169ba2accfa0143bc667ca6'
        image=b64decode(view.pop('img').split(',',1)[1])
        (out/f'{label}-72.84.png').write_bytes(image)
        if label=='after':
            assert page.locator('#rate').input_value()=='1'
            page.locator('#scrub').evaluate('e=>{e.value=280.20;e.dispatchEvent(new Event("input"));}')
            page.locator('#rate').select_option('3')
            page.get_by_role('button',name='播放',exact=True).click()
            page.get_by_role('button',name='重播',exact=True).wait_for(timeout=45000)
            assert page.locator('#time').evaluate('e=>e.value')=='04:41.00 / 04:41'
            print('Default 1x; real timeline controls advance at 3x to exactly 04:41.',flush=True)
        assert not errors and not network,(errors,network)
        frames.append((Image.open(BytesIO(image)).convert('RGB'),view))
        print(label,sha256(file.read_bytes()).hexdigest(),view['cam'],flush=True)
        context.close()
    b.close()

old,a=frames[0]
new,b=frames[1]
assert a['cam']==b['cam'],(a['cam'],b['cam'])
d=np.abs(np.asarray(old,dtype='int16')-np.asarray(new,dtype='int16')).max(2)
fractions={'canopy':float((d[:470,:1030]>5).mean()),
           'reflection':float((d[555:995,:1030]>5).mean()),
           'bridge-control':float((d[315:620,1500:2250]>5).mean())}
assert fractions['canopy']>.025 and fractions['reflection']>.01,fractions
print(json.dumps(fractions,indent=2,ensure_ascii=False))

font='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
title=ImageFont.truetype(font,30,index=2)
body=ImageFont.truetype(font,17,index=2)
board=Image.new('RGB',(1512,982),(18,30,34))
p=ImageDraw.Draw(board)
p.text((25,18),'1:12.84 · 同机位林冠与实物倒影',font=title,fill=(235,239,223))
p.text((25,64),'上：整帧。下：同位置左岸局部（树冠与倒影），像素取自同一离线入口。',font=body,fill=(180,198,194))
for i,(im,label) in enumerate([(old,'R3.1 原画'),(new,'R3.2')]):
    x=22+744*i
    board.paste(im.resize((724,407),Image.Resampling.LANCZOS),(x,108))
    board.paste(im.crop((0,0,1150,668)).resize((724,420),Image.Resampling.LANCZOS),(x,541))
    p.text((x+9,85),label,font=body,fill=(219,228,196))
board.save(out/'夜鹭-R3.2-左岸实帧对照.jpg',quality=91,optimize=True)
