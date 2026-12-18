"""Offline checks for the 02:55 study. Flags:
   --act draws anchor frames. --rig samples fixed 60Hz positions.
   --play verifies UI rate, seek, replay (pose only, does not benchmark GPU).
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
from hashlib import sha256
from base64 import b64decode
from time import monotonic
import os,json,sys
root=Path(__file__).resolve().parents[1]
clip=root/'artifacts/沿水-褐羽草隙一瞥-12秒原机位AB.html'
digest=sha256(clip.read_bytes()).hexdigest()
out=root/'artifacts'/('study-'+digest[:10]);out.mkdir(parents=True,exist_ok=True)
note={'html':digest,'network':[],'errors':[]}
def save(filename='qa'):
 (out/(filename+'.json')).write_text(json.dumps(note,ensure_ascii=False,indent=1))
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH',str(root.parent/'.render-tools/runtime/chromium')),
  args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
 pg=b.new_page(offline=True,viewport={'width':724,'height':650})
 pg.on('pageerror',lambda e:note['errors'].append(str(e)[:300]))
 pg.on('console',lambda e:note['errors'].append(e.text[:300]) if e.type=='error' else None)
 pg.on('request',lambda e:note['network'].append(e.url[:150]) if e.url.startswith(('http:','https:')) else None)
 pg.goto(clip.as_uri()+'?audit&review&pose-only',wait_until='commit',timeout=150000)
 pg.wait_for_function("()=>window.midStudy?.sample!==undefined||document.querySelector('#notice')?.textContent.includes('WebGL')",timeout=180000)
 pg.wait_for_function("()=>document.querySelector('canvas')?.width===688",timeout=20000)
 print(digest, 'Ready',note['errors'],flush=True)
 assert not note['network'] and not note['errors']
 if '--play' in sys.argv:
  pg.set_default_timeout(35000)
  phase=[]
  def read():
   return pg.evaluate("""()=>{const a=midStudy.read();return [a.at,a.revised,a.playing,document.querySelector('#time').value]}""")
  def state(label):
   val=read();phase.append([label,val]);print(label,val,flush=True);return val
  assert state('start')[:3]==[170,True,False]
  pg.click('#play')
  beginning=monotonic()
  pg.wait_for_function("()=>midStudy.read().at>=174.2")
  assert state('1x')[2]
  pg.wait_for_function("()=>!midStudy.read().playing")
  note['seconds1x']=round(monotonic()-beginning,3)
  assert state('end')[0]==182
  pg.click('#old')
  pg.select_option('#rate','3')
  pg.click('#play')
  pg.wait_for_function("()=>midStudy.read().at>172&&midStudy.read().at<182")
  assert state('replay3')[1:3]==[False,True]
  pg.click('#rev');pg.click('#play')
  assert state('pause')[1:3]==[True,False]
  pg.click('[data-at="174.7"]')
  assert state('blink')[0]==174.7
  pg.click('#old')
  assert state('A')[0]==174.7
  pg.click('#rev')
  pg.evaluate("""()=>{const s=document.querySelector('#scrub');s.value='172.05';s.dispatchEvent(new Event('input'))}""")
  assert state('seek')[0]==172.05
  pg.click('#replay')
  beginning=monotonic()
  pg.wait_for_function('()=>!midStudy.read().playing')
  note['seconds3x']=round(monotonic()-beginning,3)
  assert state('3xend')[0]==182
  note['transport']=phase;save('play')
 if '--act' in sys.argv:
  pairs={}
  for t in [172.,175.,174.7,179.,170.,170.96,171.32,171.65,172.7,173.5,174.36,174.6,174.8,175.45,176.,177.5,179.54,181.,182.]:
   for revised in ([True,False] if t in [172.,175.,179.] else [True]):
    key=('B' if revised else 'A')+str(t)
    state,png=pg.evaluate("""([t,alt])=>[midStudy.sample(t,alt,true),document.querySelector('canvas').toDataURL()]""",[t,revised])
    data=b64decode(png.split(',')[1])
    (out/(key+'.png')).write_bytes(data)
    original=root/'artifacts/original'/f'{t}.png'
    match=original.read_bytes()==data if original.exists() else None
    pairs[key]=dict(state=state,sha=sha256(data).hexdigest(),match=match)
    if not revised or t==170: assert match is not False, key
    print(key,match,flush=True)
    note['pairs']=pairs
    save('frames')
 if '--rig' in sys.argv:
  result=pg.evaluate("""()=>{const result={count:0,headChange:0,blinkFrames:[],feetDiff:0,tipChange:0,shoulder:0,maxTurn:0,maxJump:0,oldYaw:0,oldPitch:0};
  const onScreen=v=>v.every(x=>x>=-1&&x<=1);
  for(let i=0;i<210;i++){
    const t=167+i/60,a=midStudy.sample(t,false,false);
    if(onScreen(a.tip)&&!result.firstTip)result.firstTip=t;
    if(onScreen(a.head)&&!result.firstHead)result.firstHead=t;
    if(result.firstTip&&result.firstHead)break;
  }
  let last=null;
  for(const t of [52.1,88.76,155.18,168,169.95,...Array.from({length:721},(_,i)=>170+i/60),182.05,183,185.8,186.9,191,193.12,195,197,198.64,201.48,235,240,246,275,281]){
    const a=midStudy.sample(t,false,false),b=midStudy.sample(t,true,false);
    const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    if(!eq(a.view,b.view)||a.fov!==b.fov||!eq(a.cast.slice(0,4),b.cast.slice(0,4))||!eq(a.cast[4][0],b.cast[4][0])||a.feet.length!==2||!eq(a.feet,b.feet))throw Error('Contact or outside cast changed: '+t);
    if((t<=170||t>=182)&&!eq({...a,revised:true},b))throw Error('Outside changed: '+t);
    const dist=(a,b)=>Math.hypot((a[0]-b[0])*344,(a[1]-b[1])*193.5);
    if(t>=170&&t<=182){
     result.headChange=Math.max(result.headChange,dist(a.head,b.head));
     result.tipChange=Math.max(result.tipChange,dist(a.tip,b.tip));
     result.shoulder=Math.max(result.shoulder,Math.abs(a.shoulder-b.shoulder));
     result.maxTurn=Math.max(result.maxTurn,Math.abs(b.yaw));
     result.oldYaw=Math.max(result.oldYaw,Math.abs(a.yaw));
     result.oldPitch=Math.max(result.oldPitch,Math.abs(a.pitch-.08762));
     if(last)result.maxJump=Math.max(result.maxJump,Math.abs(b.yaw-last.yaw));
     if(b.blink>.87)result.blinkFrames.push(t);
     last=b;
    }
    ++result.count;
  }
  return result}""")
  print(result,flush=True);note['rig']=result;save('rig')
  assert result['maxJump']<.05 and 3<=len(result['blinkFrames'])<=9
  assert result['maxTurn']>.25 and result['tipChange']>15 and result['shoulder']>.075
 assert not note['errors'] and not note['network'],note
 b.close()
