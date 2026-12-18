"""Offline consecutive crowd-outtakes frames from five exact frozen browsers."""
from __future__ import annotations
import argparse, base64, fcntl, hashlib, json, os, time
from contextlib import contextmanager
from pathlib import Path
from playwright.sync_api import sync_playwright

S=Path(__file__).resolve().parents[2]
SPECS={
 'egret':{
  'path':'nightwatch3d-egret-liftoff-leg-clearance/artifacts/沿水-大白鹭起飞腿翼修复-8秒原机位AB.html',
  'sha':'762d8e336ec72db32ada5c6f45b91a829af211cd7e223cd41d1cd2709f1b8265',
  'revision':'5c6917c / B 首修尾口未修','source':[278.98,280.92],'ready':'!!window.reachReview?.takeoff',
  'query':'outlet-audit=1','variant':'#outlet-option','variant_pressed':True,
  'name':'起飞','quote':'它的腿直接从屁股那边穿过去了','quote_at':1.52,'said':'14:31',
  'screen':3.06,
 },
 'mech':{
  'path':'nightwatch3d-juvenile-motion-alternative/artifacts/夜鹭-褐羽方案B-6秒同镜对照.html',
  'sha':'40e8bb7a90378e3aa92e9880d9af891cd84cb76f76ce84b0658856c5d8cb4196',
  'revision':'01bfa0b / B 边走边看（不是 R3.3 A）','source':[190.93,194.00],'ready':'!!window.reachReview',
  'variant':'#young-compare','variant_pressed':True,
  'name':'重型机甲','quote':'感觉像是重型机甲在走路','quote_at':.89,'said':'09:38',
  'screen':3.11,
 },
 'breath':{
  'path':'nightwatch3d-reach-waiting-cast/artifacts/waiting-cuts/沿水-回钩-松肩换气-短样.html',
  'sha':'4ec6803de46149c9344d5954d8e7eeb2cf0a58fe80b216f9bf7dde864f806929',
  'revision':'ae12690 / B 首送松肩换气，非后来的松肩重排','source':[152.18,155.20],'ready':'!!window.idleCut',
  'variant':'#rev','variant_pressed':True,
  'name':'松肩换气','quote':'我都没看出来他动在哪','quote_at':.90,'said':'11:58',
  'screen':3.08,
 },
 'head':{
  'path':'nightwatch3d-juvenile-shore-shoulder/artifacts/夜鹭-褐羽肩先送-11秒AB.html',
  'sha':'1c5d0e6fc60b2401d966813eda8f902fde1eab622d9f0b1a6100e4a68e4138f1',
  'revision':'c709b1a / B 胸肩前倾、头未联动','source':[234.90,237.76],'ready':'!!window.reachReview',
  'variant':'#juvenile-forward-ab','variant_pressed':True,
  'name':'肩先送','quote':'身体前倾了，但是脑袋位置没变','quote_at':1.05,'said':'17:11',
  'screen':3.08,
 },
 'fish':{
  'path':'nightwatch3d-juvenile-fishing-a3-mouth-clearance/artifacts/catch-a3-mouth/沿水-褐羽捕鱼-喙部修正版-10秒.html',
  'sha':'43e91ece40b6666a95bce6832bbb456f83544aa5e18c359c042ce97818269a7f',
  'revision':'dd93afc 的精确 A（旧 A3b fe8a380）审查近裁；不是默认修正版 B',
  'source':[52.94,55.08],'ready':'!!window.fishingCut',
  'variant':'#old','variant_pressed':True,
  'name':'吞鱼','quote':'好像是从嘴里边穿模了','quote_at':.83,'said':'14:23',
  'screen':3.17,
 },
}
CLOCK="""(()=>{
 let now=1000,q=[];
 Object.defineProperty(performance,'now',{value:()=>now});
 window.requestAnimationFrame=fn=>q.push(fn);
 window.pump=n=>{now=n;const queued=q;q=[];for(const fn of queued)fn(now);return n};
})()"""
BEGIN="""([k,t,sel,pressed])=>{
 const $=id=>document.getElementById(id);
 const s=$('scrub'),button=document.querySelector(sel);
 if(!s||!button)throw Error("control missing: "+k);
 if((button.getAttribute('aria-pressed')==='true')!==pressed)button.click();
 s.step='any';s.value=String(t);s.dispatchEvent(new Event('input'));
 if(k!=='fish')$('play').click();
 return {variant:button.getAttribute('aria-pressed'),min:+s.min,max:+s.max};
}"""
GRAB="""([k,t,elapsed])=>{
 let data=null;
 if(k==='fish')data=fishingCut.sample(t,false,true,true);
 else {
   pump(elapsed);
   if(k==='breath')data=idleCut.read();
   if(k==='egret')data={...reachReview.takeoff(),outlet:reachReview.outlet()};
 }
 const canvas=document.querySelector('canvas'),at=+document.getElementById('scrub').value;
 let state={at};
 if(k==='fish')state={at:data.at,variant:data.variant,held:data.held,view:data.view};
 if(k==='breath')state={at:data.at,shotKey:data.shotKey,revised:data.revised,view:data.view,cast:data.cast};
 if(k==='egret')state={at:data.at,active:data.bird.active,refined:data.bird.refined,view:data.outlet.camera};
 return {jpeg:canvas.toDataURL('image/jpeg',.94),state,size:[canvas.width,canvas.height]};
}"""
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('out',type=Path);p.add_argument('--width',type=int,default=960);p.add_argument('--fps',type=int,default=18)
    p.add_argument('--scenes',default=','.join(SPECS));p.add_argument('--batch',type=int,default=6)
    args=p.parse_args()
    w=args.width;h=w*9//16
    assert w%16==0 and 16<=args.fps<=30
    out=args.out.resolve();out.mkdir(parents=True,exist_ok=True)
    scenes=[x for x in args.scenes.split(',') if x]
    for k,s in SPECS.items():
        s['frames']=round(s['screen']*args.fps)
    manifest={'size':[w,h],'fps':args.fps,'scenes':SPECS}
    saved=out/'plan.json'
    if saved.exists():assert json.loads(saved.read_text())==manifest
    else:saved.write_text(json.dumps(manifest,ensure_ascii=False,indent=2))

    @contextmanager
    def lease():
        with open(os.getenv('NIGHTWATCH_RENDER_LOCK','/tmp/nightwatch3d-chromium.lock'),'a') as lock:
            fcntl.flock(lock,fcntl.LOCK_EX)
            try:yield
            finally:fcntl.flock(lock,fcntl.LOCK_UN)

    start=time.monotonic()
    with sync_playwright() as pw:
        chrom=Path(os.getenv('CHROMIUM_PATH',str(S/'.render-tools/runtime/chromium')))
        with lease():
            browser=pw.chromium.launch(executable_path=str(chrom) if chrom.is_file() else None,args=[
              '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
              '--disable-dev-shm-usage','--hide-scrollbars','--disable-background-timer-throttling'])
        for k in scenes:
            s=SPECS[k];src=S/s['path']
            assert hashlib.sha256(src.read_bytes()).hexdigest()==s['sha'],str(src)
            # Skip completed clips; an interrupted job can resume after its last frame.
            dest=out/k;dest.mkdir(exist_ok=True)
            todo=[i for i in range(s['frames']) if not ((dest/f'{i:04}.jpg').exists() and (dest/f'{i:04}.json').exists())]
            if not todo:continue
            errors=[];network=[]
            print(f'{k} queued: {len(todo)} moving frames, {w}x{h}',flush=True)
            with lease():
                page=browser.new_page(offline=True,viewport={'width':w+4,'height':h+128})
                page.set_default_timeout(90000);page.add_init_script(CLOCK)
                page.on('pageerror',lambda e:errors.append(str(e)))
                page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
                page.on('request',lambda req:network.append(req.url) if req.url.startswith(('http:','https:')) else None)
                page.goto(src.as_uri()+'?audit&review&'+s.get('query',''),wait_until='commit')
                page.wait_for_selector('#screen canvas',state='attached')
                page.add_style_tag(content=f'body{{margin:0;padding:0}} main{{width:{w+2}px;max-width:none;margin:0}} #screen{{width:{w+2}px}}')
                page.wait_for_function(f'()=>({s["ready"]})&&document.querySelector("canvas")?.width==={w}',polling=100)
                assert page.locator('video').count()==0
                t0,t1=s['source']
                boot=page.evaluate(BEGIN,[k,t0,s['variant'],s['variant_pressed']])
                assert boot['variant']=='true' and boot['min']<=t0<t1<=boot['max'],(k,boot)
                assert not errors and not network,{'errors':errors,'network':network}
            prev=None
            if todo[0]>0:
                f=dest/f'{todo[0]-1:04}.json'
                if f.exists():prev=json.loads(f.read_text())['sha256']
            for i0 in range(0,len(todo),args.batch):
                t_last=time.monotonic()
                with lease():
                    for i in todo[i0:i0+args.batch]:
                        t=t0+(t1-t0)*i/s['frames']
                        q=page.evaluate(GRAB,[k,t,1000+(t-t0)*1000])
                        assert abs(q['state']['at']-t)<1e-6,(k,i,t,q['state']['at'])
                        if k=='fish':assert q['state']['variant']=='a3b'
                        if k=='egret':assert q['state']['active'] and q['state']['refined']
                        if k=='breath':assert q['state']['revised']
                        assert q['size']==[w,h]
                        assert not errors and not network,(k,errors,network)
                        frame=base64.b64decode(q.pop('jpeg').split(',',1)[1])
                        sh=hashlib.sha256(frame).hexdigest()
                        assert sh!=prev,(k,i,'duplicated actual render')
                        prev=sh
                        q.update(sha256=sh,source_time=t,selected=s['revision'],source_sha=s['sha'])
                        (dest/f'{i:04}.jpg').write_bytes(frame)
                        (dest/f'{i:04}.json').write_text(json.dumps(q,ensure_ascii=False,separators=(',',':')))
                print(f'{k} {todo[min(i0+args.batch,len(todo))-1]+1}/{s["frames"]} frames · {time.monotonic()-t_last:.1f}s',flush=True)
                # Release for the other production tasks on each short render burst.
                time.sleep(.20)
            with lease():
                page.close()
            (dest/'finished.json').write_text(json.dumps({'errors':errors,'external':network,'pinned_html':s['sha'],
              'movie_clock':'sequential replay' if k!='fish' else 'consecutive exact A3b review-close times'},
              ensure_ascii=False,indent=2))
            print(f'Done {k}: no network or page error, {s["frames"]} frames',flush=True)
        browser.close()
    print(f'Render complete {time.monotonic()-start:.1f}s',flush=True)

if __name__=='__main__':main()
