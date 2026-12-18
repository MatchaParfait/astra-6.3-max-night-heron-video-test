"""Exercise the actual opt-in PCM through the single-file player, offline."""
import base64
import hashlib
import io
import json
import os
import re
import wave
from pathlib import Path
from playwright.sync_api import sync_playwright

cwd=Path.cwd()
artifact=Path(os.environ.get('REACH_HTML',str(cwd/'artifacts/夜鹭-沿水-宽河段-R3审阅版.html'))).resolve()
match=re.search(rb'<script type="application/x-nightwatch-wave" id="bridge-audio-asset" data-from="123.100" data-until="130.200">([A-Za-z0-9+/=]+)</script>',artifact.read_bytes())
assert match, 'No expected embedded audio body and clock'
pcm=base64.b64decode(match.group(1))
audio_hash=hashlib.sha256(pcm).hexdigest()
assert audio_hash=='af27eb0e3b25952896b7136a98cab9c80243fd8f4169ba2accfa0143bc667ca6'
with wave.open(io.BytesIO(pcm)) as body:
    assert (body.getframerate(),body.getnchannels(),body.getsampwidth(),body.getnframes())==(48000,2,2,340800)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH',str(cwd.parent/'.render-tools/runtime/chromium')),
        args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader',
              '--disable-dev-shm-usage','--autoplay-policy=user-gesture-required'])
    page=browser.new_page(viewport={'width':1280,'height':960},offline=True)
    page.bring_to_front()
    external,errors=[],[]
    page.on('request',lambda req:external.append(req.url) if req.url.startswith(('http://','https://')) else None)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
    page.goto(artifact.as_uri()+'?pose-only=1',wait_until='commit',timeout=180000)
    page.wait_for_function('()=>!!window.reachReview',timeout=180000)
    page.wait_for_function('()=>document.querySelector("canvas").width===2560')
    assert page.evaluate('()=>[document.querySelector("canvas").width,document.querySelector("canvas").height]')==[2560,1440]
    probe=lambda: page.evaluate('reachReview.audio()')
    marks=[]
    def quiet(label):
        page.wait_for_function('()=>!reachReview.audio().active&&reachReview.audio().rms<1e-5',timeout=5000)
        a=probe();marks.append((label,a))
        assert a['rms']<1e-5,a
    def seek(t):
        page.locator('#scrub').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("input"));}',t)
    def audible(label,speed=1):
        page.wait_for_function('(r)=>{const a=reachReview.audio();return a.active&&a.rms>.00025&&a.rate===r}',
            arg=speed,timeout=7000)
        a=probe();marks.append((label,a))
        assert a['rms']>.00025,a
        return a
    control=page.get_by_role('button',name=re.compile('桥脚试听：'))
    quiet('file open; no context or audio')
    assert not probe()['buffered'] and probe()['contextState'] is None
    seek(124.30)
    page.get_by_role('button',name='播放',exact=True).click()
    page.wait_for_timeout(170)
    quiet('default off while film plays')
    assert not probe()['enabled']
    control.click()
    a=audible('first explicit opt-in during the scene')
    assert 1.15<=a['offset']<=3.30,a
    seek(124.60)
    quiet('seeking stops the previous sound immediately')
    assert probe()['enabled']
    page.get_by_role('button',name='播放',exact=True).click()
    a=audible('play from a backward seek')
    assert abs(a['offset']-1.50)<.09,a
    page.locator('#rate').select_option('3')
    audible('switch to 3x with no 1x voice left',3)
    control.click()
    quiet('explicit off during 3x playback')
    assert not probe()['enabled'] and probe()['buffered']
    page.get_by_role('button',name='暂停',exact=True).click()
    seek(122.50)
    control.click()
    page.get_by_role('button',name='播放',exact=True).click()
    audible('3x enters the bridge from before its sound window',3)
    page.get_by_role('button',name='暂停',exact=True).click()
    quiet('pause clears the output')
    seek(130.30)
    page.get_by_role('button',name='播放',exact=True).click()
    quiet('silent after the local scene, despite opt-in')
    page.get_by_role('button',name='新水口',exact=True).click()
    quiet('jump to later chapter')
    assert not external and not errors,(external,errors)
    print(json.dumps({'html':hashlib.sha256(artifact.read_bytes()).hexdigest(),'audio':audio_hash,'cases':marks,
        'requestErrors':external,'pageErrors':errors},ensure_ascii=False,indent=2))
    browser.close()
