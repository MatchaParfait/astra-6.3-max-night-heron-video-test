"""Deterministic browser film rendering: atomic frames, resumable ranges, no external assets."""
from argparse import ArgumentParser
from base64 import b64decode
from hashlib import sha256
from pathlib import Path
from subprocess import check_output
from time import monotonic
import json
import os
import re
import sys
from playwright.sync_api import sync_playwright

parser=ArgumentParser()
parser.add_argument('--html',type=Path,default=Path('artifacts/夜鹭-合场动作审查.html'))
parser.add_argument('--output',type=Path,required=True)
parser.add_argument('--browser',default=os.getenv('CHROMIUM'))
parser.add_argument('--backend',choices=('auto','swiftshader'),default='auto')
parser.add_argument('--require-hardware',action='store_true',help='Fail if GPU is software-backed or cannot be identified.')
parser.add_argument('--headed',action='store_true',help='Use a visible browser; recommended for hardware on macOS.')
parser.add_argument('--width',type=int,default=1280)
parser.add_argument('--fps',type=int,default=24)
parser.add_argument('--range',nargs=2,type=int,dest='frame_range',metavar=('START','STOP'))
parser.add_argument('--smoke',action='store_true')
parser.add_argument('--fast',action='store_true',help='No 4x MSAA; full-resolution frame rendering still used.')
parser.add_argument('--cached-shadow',action='store_true',help='Benchmark only: keep opening-frame shadow map.')
parser.add_argument('--quality',type=float,default=.95)
args=parser.parse_args()
out=args.output.resolve()
out.mkdir(parents=True,exist_ok=True)
html=args.html.resolve()
w=args.width
h=(w*9//16)//2*2
if w<16 or w%2 or args.fps<1 or not 0<args.quality<=1:
 raise SystemExit('Width must be an even integer, fps positive, and JPEG quality in (0,1].')
root=Path(__file__).resolve().parent.parent
revision_file=root/'SOURCE-REVISION.txt'
revision=revision_file.read_text().strip() if revision_file.is_file() else check_output(
 ['git','rev-parse','HEAD'],text=True,cwd=root).strip()
if not revision:raise SystemExit('The source revision pin is empty.')
params='?capture&film'+('&no-aa' if args.fast else '')+('&cached-shadow' if args.cached_shadow else '')
meta={
  'htmlSha256':sha256(html.read_bytes()).hexdigest(),
  'exporterSha256':sha256(Path(__file__).read_bytes()).hexdigest(),
  'revision':revision,
  'width':w,'height':h,'fps':args.fps,'quality':args.quality,'query':params,
  'backend':args.backend,'headed':args.headed,'platform':sys.platform,
}
frames=out/'frames'
if not args.smoke: frames.mkdir(exist_ok=True)
url=html.as_uri()+params
def wrote(path,blob):
 temp=path.with_name(f'{path.name}.{os.getpid()}.tmp')
 temp.write_bytes(b64decode(blob,validate=True))
 temp.replace(path)
def valid(p):
 if not p.is_file() or p.stat().st_size<64:return False
 with p.open('rb') as f:
  if f.read(2)!=b'\xff\xd8':return False
  f.seek(-2,os.SEEK_END)
  return f.read()==b'\xff\xd9'
with sync_playwright() as p:
 flags=['--disable-dev-shm-usage','--disable-gpu-vsync','--disable-frame-rate-limit']
 if args.backend=='swiftshader':
  flags+=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
 browser=p.chromium.launch(executable_path=args.browser,headless=not args.headed,
                           chromium_sandbox=sys.platform=='darwin',args=flags)
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=1)
 errors=[]
 page.on('pageerror',lambda error:errors.append(str(error)))
 page.goto(url)
 page.wait_for_function("()=>!!window.motionReview?.frame",timeout=30000)
 page.evaluate("async()=>{await document.fonts.load('600 30px \"Noto Serif CJK SC\"','水边有五团东西');await document.fonts.ready;}")
 info=page.evaluate('()=>motionReview.rendererInfo()')
 software=bool(re.search(r'swiftshader|llvmpipe|lavapipe|softpipe|software|microsoft basic render',
                         info['name'],re.I))
 if args.require_hardware and (software or not info['unmasked']):
  raise SystemExit(f'Hardware WebGL was not verified: {info}. Try --headed with system Chrome and hardware acceleration enabled.')
 meta.update(renderer=info,browserVersion=browser.version)
 tag=out/'PIN.json'
 if not tag.is_file():
  # Publish a complete pin atomically across simultaneous range launches.
  pending=out/f'.PIN.{os.getpid()}.tmp'
  try:
   pending.write_text(json.dumps(meta,indent=2)+'\n')
   try: os.link(pending,tag)
   except FileExistsError: pass
  finally:
   pending.unlink(missing_ok=True)
 if json.loads(tag.read_text())!=meta:
  raise RuntimeError('Render pin differs; use a new output directory, never mix versions.')
 duration=page.evaluate('()=>motionReview.duration')
 n=round(duration*args.fps)
 print(f"{w}x{h} / {args.fps}fps / {n} frames / {info['name']}",flush=True)
 then=monotonic()
 if args.smoke:
  data=[]
  for t,label in [(2.8,'title'),(18.208333,'strike'),(28.8,'peek'),(38.375,'hop'),(49.4,'fish'),(58.4,'fade')]:
   t=round(t*args.fps)/args.fps
   start=monotonic()
   values=page.evaluate('([t,q])=>({jpg:motionReview.frame(t,q),probe:motionReview.sample(t)})',[t,args.quality])
   wrote(out/f'{label}.jpg',values.pop('jpg'))
   data.append(values['probe'])
   print(f'{label:8} {t:7.3f}s · {monotonic()-start:.3f}s/frame',flush=True)
  (out/'PROBES.json').write_text(json.dumps(data,indent=2))
 else:
  a,b=args.frame_range or (0,n)
  if not 0<=a<b<=n:raise ValueError(f'Frame range must be inside 0..{n}')
  count=0
  for i in range(a,b):
   path=frames/f'{i:05d}.jpg'
   if valid(path):continue
   jpg=page.evaluate('([t,q])=>motionReview.frame(t,q)',[i/args.fps,args.quality])
   if errors:raise RuntimeError(errors)
   wrote(path,jpg)
   count+=1
   if count%24==0:print(f'index={i} t={i/args.fps:.3f}s · written={count} · {(monotonic()-then)/count:.3f}s/frame',flush=True)
  print(f'range {a}..{b}: {count} new frames, {monotonic()-then:.2f}s',flush=True)
 if errors:raise RuntimeError(errors)
 browser.close()
