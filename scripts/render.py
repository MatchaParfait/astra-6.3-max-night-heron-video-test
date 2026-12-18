"""Frame-accurate browser export. Starts local Vite; never fetches external art."""
from argparse import ArgumentParser
from pathlib import Path
from subprocess import Popen,DEVNULL,run
from urllib.request import urlopen
from time import sleep
from base64 import b64decode
import os
import shutil
from playwright.sync_api import sync_playwright

r=ArgumentParser()
r.add_argument('--width',type=int,default=1280);r.add_argument('--height',type=int,default=720)
r.add_argument('--fps',type=int,default=24)
r.add_argument('--frames-only',action='store_true'); r.add_argument('--offset',type=int,default=0)
r.add_argument('--sample',action='store_true',help='Export stills at the five key beats.')
r.add_argument('--start',type=float,default=0);r.add_argument('--end',type=float,default=59)
r.add_argument('--browser',default=os.environ.get('CHROMIUM') or shutil.which('chromium') or shutil.which('google-chrome'))
r.add_argument('--port',type=int,default=4173)
r.add_argument('--output',type=Path,default=Path('out'))
r.add_argument('--swiftshader',action='store_true',help='Explicitly render with CPU-backed WebGL.')
args=r.parse_args()
cwd=Path(__file__).resolve().parent.parent
out=args.output.resolve();out.mkdir(parents=True,exist_ok=True)
url=f'http://127.0.0.1:{args.port}'
def serving():
 try:
  with urlopen(url,timeout=.6) as f: return f.status==200
 except OSError:return False
server=None
try:
 if not serving():
  server=Popen(['npm','run','dev','--','--port',str(args.port),'--strictPort'],stdout=DEVNULL,stderr=DEVNULL,cwd=cwd)
  for i in range(120):
   if serving():break
   if server.poll() is not None:raise RuntimeError('Vite failed to start: run npm ci first.')
   sleep(.25)
 with sync_playwright() as p:
  flags=['--disable-dev-shm-usage','--enable-webgl','--enable-unsafe-swiftshader','--no-sandbox','--disable-gpu-vsync','--disable-frame-rate-limit']
  if args.swiftshader:flags+=['--use-gl=angle','--use-angle=swiftshader']
  browser=p.chromium.launch(headless=True,executable_path=args.browser,args=flags)
  page=browser.new_page(viewport={'width':args.width,'height':args.height},device_scale_factor=1)
  page.on('pageerror',lambda e:print('ERROR:',e,flush=True))
  page.goto(url+'/?capture',wait_until='networkidle')
  page.wait_for_function("typeof window.renderAt==='function'",timeout=20000)
  page.evaluate("document.fonts.ready")
  if args.sample:
   for i,t in enumerate([2.8,9.5,18.22,28.7,38.44,45.6,50.7,55.1]):
    page.evaluate('(t)=>window.renderAt(t)',t)
    page.screenshot(path=str(out/f'beat-{i:02d}.jpg'),type='jpeg',quality=95,timeout=30000)
    print('sample',t,flush=True)
  else:
   frame_dir=out/'frames';frame_dir.mkdir(exist_ok=True)
   for i in range(round((args.end-args.start)*args.fps)):
    t=args.start+i/args.fps
    rendered=page.evaluate("""(t)=>{
      window.renderAt(t);
      if ((t>=1.08 && t<=6.75) || t>=56.08) return null;
      return document.querySelector("canvas").toDataURL("image/jpeg",.94).split(",")[1];
    }""",t)
    dst=frame_dir/f'{i+args.offset:05d}.jpg'
    if rendered is None: page.screenshot(path=str(dst),type='jpeg',quality=95,timeout=30000)
    else: dst.write_bytes(b64decode(rendered))
    if i%48==0: print(f'frame {i} · {t:.2f}s',flush=True)
  browser.close()
finally:
 if server:server.terminate()
if not args.sample and not args.frames_only:
 sound=out/'sound.wav'
 run(['python3',str(cwd/'scripts'/'sound.py'),str(sound)],check=True)
 run(['python3',str(cwd/'scripts'/'encode.py'),str(out),'--fps',str(args.fps),'--duration',str(args.end-args.start),'--audio-start',str(args.start)],check=True)
