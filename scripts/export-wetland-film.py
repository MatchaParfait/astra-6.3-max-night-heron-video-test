#!/usr/bin/env python3
"""Convert the standalone 沿水 file to a local, deterministic MP4.

Requires Python 3, the playwright Python package, a local Chrome/Chromium
and FFmpeg on PATH. It never connects to a website or changes the source.
Example: python3 export-wetland-film.py "沿水-导演完整版与湿地漫游-离线.html"
"""
from __future__ import annotations
import argparse
import base64
import hashlib
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
try:
    from playwright.sync_api import sync_playwright
except ImportError:
    raise SystemExit("缺少 Python Playwright。请在本机安装 playwright；运行导出时不需要联网。")

def chrome_option(value: str | None) -> dict:
    if value: return {'executable_path':value}
    binary=os.environ.get('CHROMIUM_PATH')
    if binary: return {'executable_path':binary}
    paths=[
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        '/Applications/Chromium.app/Contents/MacOS/Chromium',
        '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
        '/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser',
    ]
    for env in ('ProgramFiles','ProgramFiles(x86)','LOCALAPPDATA'):
        if home:=os.environ.get(env):
            paths.extend(str(Path(home)/p) for p in [
                'Google/Chrome/Application/chrome.exe','Microsoft/Edge/Application/msedge.exe'])
    for path in paths:
        if Path(path).is_file():return {'executable_path':path}
    # If there is no system browser, allow an already installed Playwright Chromium.
    return {}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('html',type=Path)
    p.add_argument('--out',type=Path,default=Path('沿水-导演完整版-本机导出.mp4'))
    p.add_argument('--width',type=int,default=2560)
    p.add_argument('--fps',type=int,default=60)
    p.add_argument('--start',type=float,default=0)
    p.add_argument('--end',type=float)
    p.add_argument('--chrome',help='选填：本机 Chrome 或 Chromium 可执行文件路径')
    p.add_argument('--software',action='store_true',help='图形驱动不可用时以软件 WebGL 重试；更慢')
    p.add_argument('--overwrite',action='store_true')
    args=p.parse_args()
    source=args.html.resolve();outfile=args.out.resolve()
    if not source.is_file():raise SystemExit('找不到 HTML，请把路径放在双引号里。')
    if outfile.suffix.lower()!='.mp4':raise SystemExit('输出文件需要使用 .mp4 后缀。')
    if outfile.exists() and not args.overwrite:raise SystemExit('输出已存在。请改用 --out，或明确选择 --overwrite。')
    if not 320<=args.width<=2560 or args.width%16 or not 1<=args.fps<=120:
        raise SystemExit('--width 需为 320–2560 的 16 的倍数，--fps 为 1–120。')
    if not math.isfinite(args.start) or args.start<0 or (args.end is not None and not math.isfinite(args.end)):
        raise SystemExit('起止时间需要是有限的展示秒。')
    if not shutil.which('ffmpeg') or not shutil.which('ffprobe'):raise SystemExit('请先在本机 PATH 中安装 ffmpeg 和 ffprobe。')
    width=args.width;height=width//16*9
    html=source.read_bytes()
    embedded=re.search(rb'<audio\b[^>]*\bid="river-track"[^>]*\bsrc="data:audio/mpeg;base64,([A-Za-z0-9+/=]+)"',html)
    if not embedded:raise SystemExit('找不到导演音轨。请用最终的单文件 HTML，而不是早期的无声样片。')
    flags=['--disable-dev-shm-usage','--enable-unsafe-swiftshader']
    if args.software:flags+=['--use-gl=angle','--use-angle=swiftshader']
    outfile.parent.mkdir(parents=True,exist_ok=True)
    partial=outfile.with_name('.'+outfile.stem+'-未完成.mp4')
    if partial.exists():raise SystemExit('发现同名未完成文件。请换 --out 或检查后重命名该旧文件。')
    with tempfile.TemporaryDirectory(prefix='wetland-export-') as td,sync_playwright() as playwright:
        score=Path(td)/'inline-score.mp3'
        score.write_bytes(base64.b64decode(embedded.group(1),validate=True))
        try:
            browser=playwright.chromium.launch(args=flags,**chrome_option(args.chrome))
        except Exception as e:
            raise SystemExit(f'无法启动本机 Chrome/Chromium；可加 --chrome 指定本机程序。\n{e}')
        page=browser.new_page(offline=True,viewport={'width':max(980,width),'height':760})
        page.set_default_timeout(180000)
        errors=[];requests=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        page.on('request',lambda req:requests.append(req.url) if req.url.startswith(('http:','https:')) else None)
        page.goto(source.as_uri()+'?export=1',wait_until='commit')
        page.wait_for_function('()=>!!window.wetlandExplorer?.renderFrame||document.querySelector("#notice")?.textContent.startsWith("需要支持")')
        if errors:raise RuntimeError(errors)
        full=page.evaluate('()=>wetlandExplorer.inspect().filmDuration')
        prev=None
        finish=full if args.end is None else min(full,args.end)
        if finish<=args.start:raise SystemExit('结束时间必须大于起点，并在影片范围内。')
        frames=math.ceil((finish-args.start)*args.fps-1e-8)
        secs=frames/args.fps
        filt=f'atrim=start={args.start:.9f}:duration={secs:.9f},asetpts=PTS-STARTPTS,apad=pad_dur=0.10'
        cmd=['ffmpeg','-nostdin','-v','error','-xerror','-y','-f','image2pipe','-c:v','png','-framerate',str(args.fps),'-i','-',
            '-i',str(score),'-map','0:v:0','-map','1:a:0','-af',filt,
            '-vf','scale=out_range=limited:out_color_matrix=bt709,format=yuv420p',
            '-c:v','libx264','-profile:v','high','-crf','16','-preset','fast','-threads','6','-movflags','+faststart',
            '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
            '-c:a','aac','-b:a','224k','-t',f'{secs:.9f}',str(partial)]
        print(f'开始导出 {width}×{height} / {args.fps} 帧，{frames} 帧，场景由文件独立渲染。',flush=True)
        ff=None
        try:
            ff=subprocess.Popen(cmd,stdin=subprocess.PIPE)
            for i in range(frames):
                t=args.start+i/args.fps
                frame=page.evaluate('([t,w])=>wetlandExplorer.renderFrame(t,w)',[t,width])
                if abs(frame['at']-t)>1e-7 or frame['size']!=[width,height]:
                    raise RuntimeError(f'第 {i} 帧时码或画布大小不符')
                if (prev is not None and not frame['source']>prev) or errors or requests:
                    if abs(frame['source']-(prev or 0))>1e-10 or errors or requests:
                        raise RuntimeError(f'第 {i} 帧：源时钟倒退或非离线错误：{errors}, {requests}')
                prev=frame['source']
                ff.stdin.write(base64.b64decode(frame['png'].split(',',1)[1]))
                if (i+1)%max(1,args.fps*2)==0 or i in (0,frames-1):print(f'{i+1}/{frames}',flush=True)
            ff.stdin.close()
            if ff.wait():raise RuntimeError('ffmpeg 编码失败。')
            probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(partial)]))['streams']
            video=next(q for q in probe if q['codec_type']=='video')
            audio=next(q for q in probe if q['codec_type']=='audio')
            assert video['width']==width and video['height']==height and video['r_frame_rate']==f'{args.fps}/1'
            assert int(video['nb_frames'])==frames and float(audio['duration'])>0
            subprocess.run(['ffmpeg','-nostdin','-v','error','-xerror','-i',str(partial),'-f','null','-'],check=True)
            partial.replace(outfile)
        except BaseException:
            if ff is not None:
                if ff.stdin and not ff.stdin.closed:ff.stdin.close()
                if ff.poll() is None:ff.terminate()
                ff.wait()
            partial.unlink(missing_ok=True)
            raise
        finally:
            browser.close()
    print(json.dumps({'file':str(outfile),'size':[width,height],'fps':args.fps,'frames':frames,
                      'audio':True,'start':args.start,'duration':secs,
                      'offline_download_sha256':hashlib.sha256(html).hexdigest()},ensure_ascii=False),flush=True)
if __name__=='__main__':main()
