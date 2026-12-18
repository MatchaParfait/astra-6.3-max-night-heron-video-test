"""Screen exact offline films: normal art frames, then the physical brush at 2K.

Run: python scripts/check-reach-trees.py BASE.html CANDIDATE.html OUTPUT_DIR
Run just one pass: REACH_SCREEN_PART=contact|keyframes|both (default both).
With contact only, REACH_SCREEN_SIDE=before|after can distribute the two
batches. The second completed side produces the paired proof sheets.
The small contact sheets seek every five seconds plus chapter/marked frames;
the keyed pass uses the unmodified release camera and full-quality 2K buffer.
A frame sample certifies composition only at sampled times, not native FPS.
"""
from base64 import b64decode
from hashlib import sha256
from pathlib import Path
from io import BytesIO
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

before, after, output = (Path(arg).resolve() for arg in sys.argv[1:])
chromium = Path(__file__).resolve().parents[2] / '.render-tools/runtime/chromium'
part = os.getenv('REACH_SCREEN_PART', 'both')
side = os.getenv('REACH_SCREEN_SIDE', 'both')
chapters = [0, 35, 68, 104, 124.6, 143, 153, 177, 205, 209.4, 234, 254.90, 272]
marked = [15, 22, 38.35, 52.12, 72.84, 82, 88.3, 93, 95, 115, 119.44, 119.9,
          120.36, 123.10, 127.36, 141, 155, 164, 182, 195.2, 210.13, 217,
          236, 242, 256.24, 268.4, 270.50, 281]
contact = sorted(set(range(0, 281, 5)) | set(chapters + marked))
keys = [119.9, 72.84, 217, 15, 38.35, 82, 93, 127.36, 141, 164, 182, 242, 272]
width = 432
key_hash = 'af27eb0e3b25952896b7136a98cab9c80243fd8f4169ba2accfa0143bc667ca6'

def frame_name(t, full):
    return f'{t:06.2f}.png' if full else f'{t:06.2f}.jpg'

def style_layout(c):
    # Compact sampling only. The large pass retains the release's intrinsic sizing.
    c.add_style_tag(content=f'#screen{{max-width:{width+2}px;}}')

def sample_quick(page, t):
    return page.evaluate("""t=>new Promise(resolve=>{
      const scrub=document.getElementById('scrub');
      scrub.step='any';scrub.value=t;scrub.dispatchEvent(new Event('input'));
      requestAnimationFrame(()=>{
        const c=document.querySelector('canvas');
        resolve({stamp:document.getElementById('time').value,width:c.width,height:c.height,
         url:c.toDataURL('image/jpeg',.92)});
      });
    })""", t)

def sample_full(page, t):
    return page.evaluate("""t=>{
     const r=reachReview.sample(t);
     const c=document.querySelector('canvas');
     return {camera:r.camera,near:r.near,cast:r.identities.map(x=>[x.n,x.head,x.bill]),
       width:c.width,height:c.height,url:c.toDataURL('image/png')};
    }""", t)

def record(browser, label, html, full):
    use = output / (label + ('-2k' if full else '-timeline'))
    use.mkdir(parents=True, exist_ok=True)
    context = browser.new_context(offline=True, viewport={'width':1280 if full else width+40,'height':920 if full else 510})
    page = context.new_page()
    page.set_default_timeout(180000)
    external, errors = [], []
    page.on('pageerror',lambda x: errors.append(str(x)))
    page.on('console',lambda x: errors.append(x.text) if x.type == 'error' else None)
    page.on('request',lambda x: external.append(x.url) if x.url.startswith(('http:','https:')) else None)
    page.goto(html.as_uri()+('?pose-only=1' if full else '?review=1'),wait_until='commit')
    page.wait_for_function('()=>window.reachReview?.metadata?.site==="reach-art"')
    if not full:
        style_layout(page)
    if full:
        page.wait_for_function('()=>document.querySelector("canvas").width===2560')
    else:
        page.wait_for_function('()=>{const w=document.querySelector("canvas").width;return 400<=w&&w<=448;}')
    meta, encoded = page.evaluate("""()=>[reachReview.metadata,
        document.getElementById('bridge-audio-asset').textContent.trim()]""")
    assert meta['runtime'] == 281 and sha256(b64decode(encoded)).hexdigest() == key_hash
    records={}
    for t in keys if full else contact:
        info=sample_full(page,t) if full else sample_quick(page,t)
        w=info['width']
        assert info['height']==w*9//16 and ((w==2560) if full else 400<=w<=448),(t,w,info['height'])
        if not full:
            mm,s=divmod(t,60)
            assert info['stamp']==f'{int(mm):02d}:{s:05.2f} / 04:41',(t,info['stamp'])
        data=b64decode(info.pop('url').split(',',1)[1])
        out=use / frame_name(t, full); out.write_bytes(data)
        if full:
            records[t]=info
        print(label, '2k' if full else 'contact', t, flush=True)
    if not full and label=='after':
        assert page.locator('#rate').input_value()=='1'
        assert page.locator('#bridge-audio-toggle').get_attribute('aria-pressed')=='false'
        sample_quick(page,280.52)
        page.locator('#rate').select_option('3')
        page.get_by_role('button',name='播放',exact=True).click()
        page.get_by_role('button',name='重播',exact=True).wait_for()
        assert page.locator('#time').evaluate('e=>e.value')=='04:41.00 / 04:41'
    assert not errors and not external,(errors,external)
    if not full:
        (use/'capture.json').write_text(json.dumps({'source_sha256':sha256(html.read_bytes()).hexdigest(),
          'frames':contact,'size':[w,w*9//16],'network_requests':0,'browser_errors':0,
          'verified_real_3x_end':label=='after'},indent=2))
    context.close()
    return records

def contactsheets():
    # Same exact film times; rows are alternating source/candidate.
    for sheet,i in enumerate(range(0,len(contact),15),1):
        times=contact[i:i+15]
        scale=(286,161)
        board=Image.new('RGB',(1470,((len(times)+4)//5)*366),(19,28,31))
        pen=ImageDraw.Draw(board)
        for k,t in enumerate(times):
            x=k%5*294+4
            y=k//5*366+2
            for j,label in enumerate(['before','after']):
                file=output/(label+'-timeline')/frame_name(t,False)
                im=Image.open(file)
                dy=y+j*182
                board.paste(im.resize(scale,Image.Resampling.LANCZOS),(x,dy))
                pen.text((x+2,dy+163),f'{int(t)//60}:{t%60:05.2f}  '+('R3.2 original' if j==0 else 'tree pass'),fill=(229,232,220))
        board.save(output/f'contact-sheet-{sheet:02}.jpg',quality=92)

def compare_keyframes(result):
    before, after=result
    assert set(before)==set(after)==set(keys)
    for t in keys:
        for k in ('camera','cast','width','height'):
            assert before[t][k]==after[t][k],(t,k)
    def from_path(label,t):
        return Image.open(output/(label+'-2k')/frame_name(t,True)).convert('RGB')
    old,new=(from_path(k,119.9) for k in ('before','after'))
    d=np.max(np.abs(np.asarray(old,dtype=np.int16)-np.asarray(new,dtype=np.int16)),axis=2)
    target={
      'tree':float((d[270:575,2030:2440]>5).mean()),
      'reflection':float((d[577:700,2180:2460]>5).mean()),
      'undisturbed central water':float((d[507:700,1460:1810]>5).mean()),
      'near chest':float((d[522:800,1100:1230]>5).mean()),
    }
    assert target['tree']>.026 and target['reflection']>.020,target
    assert target['near chest']<.002,target
    (output/'probes-2k.json').write_text(json.dumps({'before':before,'after':after,'target_regions':target},
      indent=2,ensure_ascii=False))
    for t in keys:
        if t not in [119.9,72.84,217]: continue
        old,new=(from_path(k,t) for k in ('before','after'))
        board=Image.new('RGB',(1500,900),(19,28,31))
        pen=ImageDraw.Draw(board)
        crop=(1970,220,2559,740) if t==119.9 else (0,0,1430,730) if t==72.84 else (0,60,2380,655)
        for j,(label,im) in enumerate([('R3.2 original',old),('Unified trees',new)]):
            x=10+j*750
            pen.text((x,13),f'{frame_name(t,True)[:-4]}s  |  {label}  |  2560x1440 draw buffer',fill=(234,235,219))
            board.paste(im.resize((730,411),Image.Resampling.LANCZOS),(x,42))
            local=im.crop(crop);local.thumbnail((730,420),Image.Resampling.LANCZOS)
            board.paste(local,(x,470))
        board.save(output/('comparison-'+frame_name(t,False)),quality=94)
    print('2K camera, actor poses and timeline exact; marked crown and mirror both differ.',target,flush=True)

with sync_playwright() as p:
    binary=os.getenv('CHROMIUM_PATH',str(chromium))
    browser=p.chromium.launch(executable_path=binary,
       args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
    if part in ('both','keyframes'):
        results=[record(browser,'before',before,True),record(browser,'after',after,True)]
        compare_keyframes(results)
    if part in ('both','contact'):
        if side not in ('both','before','after'):
            raise ValueError(f'invalid REACH_SCREEN_SIDE: {side}')
        for label, file in [('before',before),('after',after)]:
            if side in ('both',label):
                record(browser,label,file,False)
        if all((output/(k+'-timeline')/frame_name(t,False)).exists() for k in ('before','after') for t in contact):
            contactsheets()
    browser.close()
