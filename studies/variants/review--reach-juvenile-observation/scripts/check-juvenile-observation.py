"""Check actual offline controls and frames; no simulated models or video."""
from __future__ import annotations

import base64
import hashlib
import json
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

film=Path(sys.argv[1]).resolve()
gold=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else None
digest=lambda b:hashlib.sha256(b).hexdigest()
key=digest(film.read_bytes())
out=film.parent/('observation-'+key[:10])
out.mkdir(exist_ok=True)
report={'sha256':key,'frames':{},'events':{},'errors':[],'external':[]}
IN,HOLD=235.02,236.19
clock="""(()=>{let now=1000,q=[];
  Object.defineProperty(performance,'now',{value:()=>now});
  requestAnimationFrame=f=>q.push(f);
  window.pump=n=>{now=n;const cur=q;q=[];cur.forEach(f=>f(n));return reachObservation.read()};
})()"""

def pump(ms):
    return p.evaluate('ms=>pump(ms)',ms)

def press(s):
    p.evaluate('s=>document.querySelector(s).click()',s)

def seek(t):
    p.evaluate("""t=>{const slider=document.querySelector('#scrub');
                slider.value=t;slider.dispatchEvent(new Event('input'));}""",t)

def rate(n):
    p.evaluate("""n=>{const slider=document.querySelector('#rate');
                slider.value=n;slider.dispatchEvent(new Event('input'));}""",n)

def image(fmt='png'):
    data=p.evaluate('f=>document.querySelector("canvas").toDataURL("image/"+f,.96)',fmt)
    return base64.b64decode(data.split(',')[1])

def record(name,state,save=True):
    report['events'][name]=state
    if not save: return
    b=image()
    (out/(name+'.png')).write_bytes(b)
    report['frames'][name]=digest(b)
    print(name,report['frames'][name][:12],flush=True)

def near(a,b,eps=1e-9):
    assert abs(a-b)<eps,(a,b)

def world_same(a,b):
    for k in ['t','variant','root','head','bill','feet']:
        assert a[k]==b[k],(k,a[k],b[k])

def view_same(a,b):
    for k in ['eye','rotation','fov','view','projection']:
        assert a[k]==b[k],(k,a[k],b[k])

with sync_playwright() as w:
    binary=os.getenv('CHROMIUM_PATH',str(Path(__file__).resolve().parents[2]/'.render-tools/runtime/chromium'))
    browser=w.chromium.launch(executable_path=binary,args=['--use-gl=angle','--use-angle=swiftshader',
                                                           '--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
    p=browser.new_page(offline=True,viewport={'width':352,'height':760});p.set_default_timeout(90000)
    p.add_init_script(clock)
    p.on('pageerror',lambda x:report['errors'].append(str(x)))
    p.on('console',lambda x:report['errors'].append(x.text) if x.type=='error' else None)
    p.on('request',lambda x:report['external'].append(x.url) if x.url.startswith(('http:','https:')) else None)
    p.goto(film.as_uri()+'?audit',wait_until='commit')
    p.wait_for_function('()=>!!window.reachObservation&&document.querySelector("canvas").width===768',polling=100)
    assert p.locator('video').count()==0
    cx,cy=175,184
    start=pump(1000);near(start['t'],IN);assert start['mode']=='director' and start['variant']=='B'
    record('01-original-lead',start)
    press('#observe-tour');lead=pump(2000)
    assert lead['mode']=='lead';near(lead['t'],236.02)
    record('02-lead-early',lead)
    p.mouse.move(cx,cy);p.mouse.down()
    hand=pump(2010);assert hand['mode']=='free';world_same(hand,lead);view_same(hand,lead)
    p.mouse.up()
    p.mouse.move(cx,cy);press('#observe-original');back=pump(2100)
    world_same(lead,back);view_same(lead,back)

    press('#observe-tour');record('03-tour-restart',pump(2100),False)
    stop=pump(3270);assert stop['mode']=='sweep';near(stop['t'],HOLD);assert stop['view']==stop['director']
    record('04-freeze-director',stop)
    if gold:
        assert digest(image('jpeg'))==digest((gold/'b-236.19.jpg').read_bytes()),'Default director B differs from approved canvas.'
    middle=pump(3790);near(middle['yaw'],9*3.141592653589793/180);world_same(stop,middle)
    record('05-sweep-09deg',middle)
    assert report['frames']['04-freeze-director']!=report['frames']['05-sweep-09deg']
    p.mouse.move(cx,cy);p.mouse.down()
    hand=pump(3800);assert hand['mode']=='free';world_same(hand,middle);view_same(hand,middle)
    record('06-handoff-no-motion',hand)
    assert report['frames']['05-sweep-09deg']==report['frames']['06-handoff-no-motion']
    p.mouse.move(cx-52,cy-12,steps=2);p.mouse.up()
    side=pump(3840);world_same(hand,side);assert side['view']!=hand['view']
    record('07-observer-other-side',side)
    present=pump(15840);world_same(side,present);view_same(side,present)
    p.mouse.wheel(0,-120)
    p.wait_for_timeout(80);zoomed=pump(15900)
    assert zoomed['scale']<side['scale'];world_same(side,zoomed)
    record('08-observer-zoom',zoomed)
    press('#juvenile-forward-ab');a=pump(15930)
    assert a['variant']=='A' and a['head']!=zoomed['head'] and a['feet']==zoomed['feet']
    view_same(zoomed,a);near(a['t'],HOLD)
    record('09-observer-a',a)
    press('#juvenile-forward-ab');b=pump(15960);world_same(zoomed,b);view_same(zoomed,b)
    press('#observe-original');restored=pump(16000)
    world_same(stop,restored);view_same(stop,restored)
    record('10-return-same-frame',restored)
    assert report['frames']['04-freeze-director']==report['frames']['10-return-same-frame']

    press('#observe-tour');pump(16000)
    full0=pump(17170);world_same(stop,full0)
    full=pump(18210);near(full['yaw'],18*3.141592653589793/180);assert full['mode']=='free'
    record('11-auto-complete-18deg',full)
    world_same(stop,full)
    press('#play');pump(18210);manual_play=pump(18410);near(manual_play['t'],236.39)
    assert manual_play['playing'] and manual_play['head']!=full['head']
    view_same(full,manual_play)

    press('#observe-original');seek(IN);rate(.05);st=pump(18500);press('#play')
    extreme=pump(41900);near(extreme['t'],HOLD);near(extreme['rate'],.05);assert extreme['mode']=='director'
    assert digest(image())==report['frames']['04-freeze-director']
    seek(IN);rate(3);pump(42000);press('#play');extreme=pump(42390)
    near(extreme['t'],HOLD);near(extreme['rate'],3)
    assert digest(image())==report['frames']['04-freeze-director']

    p.set_viewport_size({'width':1280,'height':875})
    p.wait_for_function('()=>document.querySelector("canvas").width===2560',polling=100)
    seek(HOLD);native=pump(43000)
    record('12-native-2k-director',native)
    press('#observe-hand');record('13-native-2k-handoff',pump(43100))
    assert report['frames']['12-native-2k-director']==report['frames']['13-native-2k-handoff']
    p.mouse.move(586,350);p.mouse.down();p.mouse.move(480,349,steps=2);p.mouse.up()
    record('14-native-2k-orbit',pump(43300))
    p.screenshot(path=str(out/'ui.png'),full_page=True)
    browser.close()

assert report['errors']==report['external']==[],report
(out/'qa.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print('PASS: deterministic lead, real-frame orbit, uninterrupted control, same-frame restoration, A/B, rate, 2K, offline',flush=True)
