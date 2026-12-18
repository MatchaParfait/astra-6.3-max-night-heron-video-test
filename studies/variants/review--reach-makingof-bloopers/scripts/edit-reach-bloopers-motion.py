"""Assemble the honest moving-only outtakes, captioned over continuing action."""
from __future__ import annotations
import argparse, functools, hashlib, json, subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('frames',type=Path);p.add_argument('outfile',type=Path)
p.add_argument('--include',default='egret,breath,mech,head,fish')
a=p.parse_args()
folder=a.frames.resolve()
cfg=json.loads((folder/'plan.json').read_text())
w,h=cfg['size']
fps=cfg['fps']
parts=[x for x in a.include.split(',') if x]
config=cfg['scenes']
total=sum(config[k]['frames'] for k in parts)
assert w%16==0 and h%2==0
cjk='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
bold='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
gold=(231,195,143,255);white=(248,238,217,255);grey=(226,226,214,255)
R=Image.Resampling.LANCZOS
sha=lambda path:hashlib.sha256(path.read_bytes()).hexdigest()

def smooth(x):
    x=max(0,min(1,x))
    return x*x*(3-2*x)

def crop(k,im,u):
    # This is an editorial crop of each individual moving frame. It does
    # not substitute a moving crop for actual movement or retime the rig.
    if k=='egret':
        # Anchor track matched to this old flight's body path, no pose edits.
        f=smooth(u)
        r=.62-.26*f
        cx=.648-.35*(u**1.28)
        cy=.402-.165*f
    elif k=='mech':
        r=.73;cx=.63;cy=.52
    elif k=='head':
        r=.88;cx=.46;cy=.51
    else:
        return im
    ww,hh=round(w*r),round(h*r)
    x=max(0,min(w-ww,round(w*cx-ww/2)))
    y=max(0,min(h-hh,round(h*cy-hh/2)))
    return im.crop((x,y,x+ww,y+hh)).resize((w,h),R)

@functools.lru_cache(maxsize=26)
def font(f,size):
    return ImageFont.truetype(f,max(12,round(size*w/960)),index=2)

@functools.lru_cache(maxsize=45)
def captions(k,number,shown):
    local=config[k]
    scale=w/960
    sf=lambda n:round(n*scale)
    rc=lambda v:tuple(sf(x) for x in v)
    p=Image.new('RGBA',(w,h),(0,0,0,0))
    d=ImageDraw.Draw(p)
    for y in range(sf(85)):
        d.line((0,y,w,y),fill=(11,17,20,round(123*(1-y/sf(85))**1.45)))
    d.line(rc((30,28,52,28)),fill=gold,width=max(1,sf(2)))
    heading={'mech':'普通步态','head':'起步'}.get(k,local['name'])
    d.text(rc((62,16)),f'《沿水》  翻车花絮   {number:02d} / {heading}',font=font(cjk,15),fill=grey)
    t='旧版实播' if k!='fish' else '旧版动作 · 近裁画面'
    ff=font(cjk,13)
    d.text((w-sf(31)-round(d.textlength(t,font=ff)),sf(18)),t,font=ff,fill=grey)
    if shown:
        quote='「'+local['quote']+'」'
        big=font(bold,27)
        right=sf(80)+round(d.textlength(quote,font=big))
        d.rounded_rectangle((sf(28),h-sf(79),min(w-sf(30),right),h-sf(24)),radius=sf(9),
          fill=(19,24,26,230),outline=(145,133,98,233),width=max(1,sf(1)))
        d.line((sf(45),h-sf(65),sf(45),h-sf(38)),fill=gold,width=max(1,sf(2)))
        d.text((sf(54),h-sf(72)),quote,font=big,fill=white)
    return p

curves={}
timepoints={}
trace=[]
for k in parts:
    s=config[k];n=s['frames']
    observed=[];hashes=[];motion=[];camera=[]
    finished=json.loads((folder/k/'finished.json').read_text())
    assert finished['pinned_html']==s['sha'] and not finished['errors'] and not finished['external']
    for i in range(n):
        stem=folder/k/f'{i:04}'
        row=json.loads(stem.with_suffix('.json').read_text())
        assert row['source_sha']==s['sha'] and row['size']==[w,h]
        t=row['source_time']
        q=s['source'][0]+(s['source'][1]-s['source'][0])*i/n
        assert abs(t-q)<=1e-8 and abs(row['state']['at']-t)<1e-6
        hh=sha(stem.with_suffix('.jpg'))
        assert row['sha256']==hh and (not hashes or hashes[-1]!=hh),(k,i,'duplicated raw video sample')
        if k=='breath':assert row['state']['shotKey']=='catch' and row['state']['revised']
        if k=='fish':assert row['state']['variant']=='a3b'
        if 'view' in row['state']:camera.append(row['state']['view'])
        observed.append(t);hashes.append(hh)
    if k=='breath':
        assert len(camera)==n and len({tuple(x) for x in camera})>n*.95
    assert len(set(hashes))==n,(k,'reused camera image')
    timepoints[k]=(observed[0],observed[-1])
    curves[k]={'fps':fps,'frames':n,'first_source':observed[0],'last_source':observed[-1],
               'between_source_frames':(s['source'][1]-s['source'][0])/n,
               'continuous_source_t':True,'raw_unique_frames':n,
               'camera_states':len({str(x) for x in camera}),
               'archive_sha256':s['sha'],'selected_version':s['revision'],'quote':s['quote'],'chat_time':s['said']}
    start=sum(t['frames'] for t in trace)/fps
    quote_i=round(s['quote_at']*fps)
    trace.append(dict(scene=k,frames=n,at=start,ends=start+n/fps,quote_at=start+quote_i/fps,quote_source=observed[quote_i]))

a.outfile.parent.mkdir(parents=True,exist_ok=True)
temp=a.outfile.with_suffix('.partial.mp4')
cmd=['ffmpeg','-nostdin','-v','error','-hide_banner','-y','-f','rawvideo','-pix_fmt','rgb24',
    '-video_size',f'{w}x{h}','-framerate',str(fps),'-i','-','-an',
    '-vf','scale=out_range=limited:out_color_matrix=bt709,format=yuv420p',
    '-c:v','libx264','-profile:v','high','-preset','fast','-crf','17','-threads','4','-movflags','+faststart',
    '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',str(temp)]
with subprocess.Popen(cmd,stdin=subprocess.PIPE) as ff:
    for number,k in enumerate(parts,1):
        s=config[k];n=s['frames'];quote_i=round(s['quote_at']*fps)
        for i in range(n):
            with Image.open(folder/k/f'{i:04}.jpg') as im:
                im=crop(k,im.convert('RGB'),i/n)
            frame=Image.alpha_composite(im.convert('RGBA'),captions(k,number,i>=quote_i)).convert('RGB')
            ff.stdin.write(frame.tobytes())
        print(f'Assembled {k}: {n} individually rendered source frames',flush=True)
    ff.stdin.close()
    assert ff.wait()==0
temp.replace(a.outfile)

ffmpeg_md5=subprocess.check_output(['ffmpeg','-nostdin','-v','error','-xerror','-i',str(a.outfile),'-map','0:v:0','-f','framemd5','-']).decode()
decoded=[z.rsplit(',',1)[-1].strip() for z in ffmpeg_md5.splitlines() if z and not z.startswith('#')]
assert len(decoded)==total
dup=[i+1 for i,(x,y) in enumerate(zip(decoded,decoded[1:])) if x==y]
assert not dup,dup
probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(a.outfile)]))
assert len(probe['streams'])==1
v=probe['streams'][0]
assert (v['codec_name'],v['width'],v['height'],v['r_frame_rate'],int(v['nb_frames']))==('h264',w,h,f'{fps}/1',total)
report={'sha256':sha(a.outfile),'size':[w,h],'bytes':a.outfile.stat().st_size,'fps':fps,'frames':total,
         'duration':float(v['duration']),'audio':False,'decoded_contiguous_frames':len(decoded),'duplicate_adjacent_decoded':dup,
         'rendering':'真实旧版逐时重放；无停帧字卡、无补帧、无画面重用、无静图冒充',
         'source_curves':curves,'edits':trace}
a.outfile.with_suffix('.qa.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps({k:report[k] for k in ('sha256','size','bytes','fps','frames','duration','decoded_contiguous_frames')},
                 ensure_ascii=False),flush=True)
