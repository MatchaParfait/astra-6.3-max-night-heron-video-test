"""Render the camera review without a soundtrack, character actions or external assets."""
import argparse
from base64 import b64decode
import json
import os
from pathlib import Path
from subprocess import DEVNULL, Popen, run
from time import sleep, monotonic
from urllib.request import urlopen

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
cli = argparse.ArgumentParser()
cli.add_argument('--browser', default=os.getenv('CHROMIUM'))
cli.add_argument('--port', type=int, default=4821)
cli.add_argument('--output', type=Path, default=ROOT / 'out' / 'scene')
cli.add_argument('--width', type=int, default=1280)
cli.add_argument('--fps', type=int, default=24)
cli.add_argument('--video', action='store_true', help='Also export the silent H.264 study.')
cli.add_argument('--plan', action='store_true', help='Export a numbered map and the five views from their focus times.')
cli.add_argument('--swiftshader', action='store_true')
cli.add_argument('--frame-range',type=int,nargs=2,metavar=('START','STOP'),
                 help='Render just the half-open frame interval; do not encode an incomplete film.')
cli.add_argument('--resume',action='store_true',help='Resume unchanged render settings and the identical scene only.')
cli.add_argument('--times', type=float, nargs='+')
cli.add_argument('--offline', type=Path, help='Use the private file made by node scripts/blockout.mjs.')
args = cli.parse_args()
out = args.output.resolve()
out.mkdir(parents=True, exist_ok=True)
server = None

def serve():
    if args.offline:
        return args.offline.resolve().as_uri()+'?capture'
    global server
    url=f'http://127.0.0.1:{args.port}/blockout.html?capture'
    server=Popen([str(ROOT/'node_modules/.bin/vite'),'--host','127.0.0.1','--port',str(args.port),'--strictPort'],
                 cwd=ROOT,stdout=DEVNULL)
    for _ in range(120):
        if server.poll() is not None:
            raise RuntimeError('Vite exited. Check npm ci and local port.')
        try:
            with urlopen(url, timeout=.5) as f:
                if f.status==200:
                    return url
        except OSError:
            sleep(.1)
    raise RuntimeError('Vite timeout')

def sheet(samples):
    cols=3
    thumb=448
    h=thumb*9//16
    board=Image.new('RGB',(cols*thumb, (len(samples)+cols-1)//cols*(h+25)), '#15232B')
    draw=ImageDraw.Draw(board)
    font=ImageFont.load_default(size=16)
    for j,(time,path) in enumerate(samples):
        x,y=j%cols*thumb,j//cols*(h+25)
        with Image.open(path) as im:
            board.paste(im.resize((thumb,h),Image.Resampling.LANCZOS),(x,y))
        draw.text((x+8,y+h+3), f'{time:05.2f} s',font=font,fill='#dec9a3')
    board.save(out/'contact.jpg',quality=95)

def export(url):
    errors=[]
    with sync_playwright() as playwright:
        flags=['--disable-dev-shm-usage','--enable-webgl','--no-sandbox','--disable-gpu-vsync','--disable-frame-rate-limit']
        if args.swiftshader:
            flags+=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
        browser=playwright.chromium.launch(headless=True,executable_path=args.browser,args=flags)
        page=browser.new_page(viewport={'width':args.width,'height':args.width*9//16},device_scale_factor=1)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        page.goto(url,wait_until='networkidle')
        page.wait_for_function('()=>!!window.study', timeout=25000)
        if errors: raise RuntimeError(errors)
        data=page.evaluate('()=>study.survey()')
        data['checks']=page.evaluate('()=>study.clearance()')
        ortho=page.evaluate('()=>study.orthographic()')
        (out/'overhead.png').write_bytes(b64decode(ortho.pop('png').split(',',1)[1]))
        data['overhead']=ortho
        (out/'layout.json').write_text(json.dumps(data,ensure_ascii=False,indent=1),encoding='utf-8')
        print('strike:',data['strike'],'first unobstructed fifth head / bill:',
              *[next((s['t'] for s in data['tests'] if s[k][4]['clear']),None) for k in ('heads','bills')],flush=True)
        for i,beat in enumerate(data['beats']):
            print('station',i+1,beat['t'],beat['heads'][i],beat['bills'][i],
                  beat['strike'] if i==1 else '',flush=True)
        def capture(t, path):
            b64=page.evaluate("""([t,full])=>{
                study.draw(t);
                const canvas=document.querySelector('canvas');
                return canvas.toDataURL(full?'image/png':'image/jpeg',.96).split(',')[1];
            }""",[t,path.suffix=='.png'])
            path.write_bytes(b64decode(b64))
        samples=[]
        start=monotonic()
        times=args.times or [0,1,2.08,3.33,4.67,5.70,7.10,8.22,9.72,10.6,11.34,11.95,12.68,13.68,14.5]
        if args.plan:
            times=sorted(set(times).union(beat['t'] for beat in data['beats']))
        for t in times:
            path=out/f't{t:05.2f}.png'
            capture(t,path)
            samples.append((t,path))
            print(f'{t:05.2f}s · sampled in {monotonic()-start:.1f}s',flush=True)
        sheet(samples)
        if args.plan:
            run(['node',str(ROOT/'scripts'/'scene-plan.mjs'),str(out)],check=True)
            board=browser.new_page(viewport={'width':2144,'height':1490},device_scale_factor=1)
            board.goto((out/'plan.svg').as_uri(),wait_until='load')
            board.evaluate('document.fonts.ready')
            board.screenshot(path=str(out/'plan.png'))
            board.close()
        if errors: raise RuntimeError(errors)
        if args.video or args.frame_range:
            d=out/'frames'
            d.mkdir(exist_ok=True)
            count=round(data['duration']*args.fps)
            start=monotonic()
            first,last=args.frame_range or (0,count)
            if not 0<=first<last<=count:
                raise ValueError((first,last,count))
            for i in range(first,last):
                path=d/f'{i:04d}.jpg'
                if args.resume and path.is_file():
                    with Image.open(path) as prev:
                        assert prev.size==(args.width,args.width*9//16)
                        prev.load()
                    continue
                capture(i/args.fps,path)
                if i%24==0:print(f'{i}/{count} · {monotonic()-start:.1f}s elapsed',flush=True)
            if errors: raise RuntimeError(errors)
        browser.close()
    return data

try:
    survey=export(serve())
finally:
    if server is not None:
        server.terminate()
        server.wait(timeout=8)
if args.video and not args.frame_range:
    run(['ffmpeg','-hide_banner','-loglevel','warning','-y','-framerate',str(args.fps),
         '-i',str(out/'frames'/'%04d.jpg'),'-frames:v',str(round(survey['duration']*args.fps)),
         '-an','-c:v','libx264','-crf','16','-pix_fmt','yuv420p','-preset','medium',
         '-movflags','+faststart',str(out/'camera.mp4')],check=True)
