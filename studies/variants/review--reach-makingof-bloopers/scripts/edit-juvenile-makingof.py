"""Assemble verified WebGL frames into a silent, Chinese-captioned MP4."""
from __future__ import annotations
import argparse
import functools
import hashlib
import json
import subprocess
from pathlib import Path

from PIL import Image,ImageDraw,ImageFont,ImageOps

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('frames',type=Path)
p.add_argument('outfile',type=Path)
p.add_argument('--width',type=int)
p.add_argument('--encoding-fps',type=int)
p.add_argument('--plate',action='store_true',help='Generate four edit-composition stills only, using captured samples.')
a=p.parse_args()
frames=a.frames.resolve()
meta=json.loads((frames/'settings.json').read_text())
chunks=meta['parts']
size=meta['size']
fps=meta['fps']
a.encoding_fps=a.encoding_fps or fps
w=a.width or size[0]
h=w*9//16
assert w%16==0
layout=w/1920
OUT=Image.Resampling.LANCZOS
FONT='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
BOLD='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
FALLBACK='/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc'
assert Path(FONT).exists() and Path(BOLD).exists()
if not Path(FALLBACK).exists():FALLBACK=BOLD
def px(x):return round(x*layout)
def ls(seq):return tuple(px(x) for x in seq)
def font(size,bold=False,serif=False):
    return ImageFont.truetype(FALLBACK if serif else BOLD if bold else FONT,px(size),index=2)
soft=(240,230,207,255)
dim=(216,219,205,255)
gold=(214,186,136,255)
dark=(15,24,27,255)
paper=(226,229,215,255)

@functools.lru_cache(maxsize=12)
def raw(kind,n):
    path=frames/f'{kind}{n:03}.jpg'
    if not path.exists() and a.plate:
        substitutes=sorted(frames.glob(f'{kind}[0-9][0-9][0-9].jpg')) or sorted(frames.glob('b[0-9][0-9][0-9].jpg'))
        path=min(substitutes,key=lambda q:abs(int(q.stem[1:])-n))
    with Image.open(path) as im:
        assert list(im.size)==size,(path,im.size)
        return im.convert('RGB').copy()

def frame(kind,progress,resize=True):
    n=round(chunks[kind]['count']*max(0,min(1,progress)))
    im=raw(kind,n)
    return im.resize((w,h),OUT) if resize else im

def draw_text(draw,xy,line,sz,bold=False,serif=False,fill=paper):
    draw.text(ls(xy),line,font=font(sz,bold,serif),fill=fill)

@functools.lru_cache(maxsize=14)
def top_and_bottom(title,sub,stage):
    mask=Image.new('RGBA',(w,h),(0,0,0,0))
    draw=ImageDraw.Draw(mask)
    for y in range(px(216)):
        draw.line((0,y,w,y),fill=(9,16,18,round(113*(1-y/px(216))**1.45)))
    near=px(230)
    for dy in range(near):
        draw.line((0,h-near+dy,w,h-near+dy),fill=(9,16,18,round(158*(dy/near)**1.48)))
    draw.line(ls((81,68,113,68)),fill=gold,width=max(1,px(2)))
    draw_text(draw,(132,50),'《沿水》  制作幕后',24,fill=soft)
    if stage:
        f=font(23)
        x=w-px(82)-draw.textlength(stage,font=f)
        draw.text((round(x),px(51)),stage,font=f,fill=dim)
    if title=='片头':
        draw_text(draw,(84,866),'同一帧，换个机位',61,True,True)
        draw_text(draw,(87,956),'褐羽的第一步',27,fill=dim)
    elif title:
        draw_text(draw,(85,926),title,47,True)
        if sub:draw_text(draw,(86,996),sub,24,fill=dim)
    return mask

def full(kind,progress,title='',sub='',stage=''):
    if not (title or sub or stage):return frame(kind,progress)
    return Image.alpha_composite(frame(kind,progress).convert('RGBA'),top_and_bottom(title,sub,stage)).convert('RGB')

@functools.lru_cache(maxsize=1)
def book():
    im=Image.new('RGB',(w,h),dark[:3])
    dr=ImageDraw.Draw(im)
    draw_text(dr,(84,50),'《沿水》  制作幕后',23,fill=gold)
    draw_text(dr,(86,140),'A   旧版',28,True,fill=dim)
    draw_text(dr,(996,140),'B   新版',28,True,fill=gold)
    draw_text(dr,(996,917),'头颈随胸肩一起前倾',34,True)
    dr.line(ls((85,1001,1835,1001)),fill=(80,83,77),width=max(px(2),1))
    return im

def twin(progress):
    im=book().copy()
    dr=ImageDraw.Draw(im)
    stamp=f'03:{55.02+1.17*min(1,max(0,progress)):05.2f}'
    f=font(25)
    dr.text((w-px(84)-round(dr.textlength(stamp,font=f)),px(71)),stamp,font=f,fill=soft)
    for letter,x in (('a',86),('b',995)):
        im.paste(ImageOps.fit(frame(letter,progress,False),ls((838,620)),method=OUT,centering=(.40,.48)),ls((x,207)))
        dr.rectangle(ls((x-1,206,x+838,827)),outline=(118,132,126),width=max(px(1),1))
    return im

DECK=[(2.00,'b',None,'','',''),
      (2.24,'b',1,'动作暂停 · 镜头继续','','03:56.19'),
      (3.28,'o',None,'动作暂停 · 镜头继续','','03:56.19'),
      (4.94,'m',None,'动作暂停 · 镜头继续','','03:56.19'),
      (6.23,'m',1,'','',''),
      (7.78,'b',1,'','',''),
      (11.55,'ab',1,'','',''),
      (12.35,'b',1,'','',''),
      (13.05,'r',None,'','',''),
      (14.48,'r',1,'','',''),
      (15.23,'fade',None,'','','')]
duration=DECK[-1][0]

def at(t):
    last=0
    for end,kind,pos,title,sub,stage in DECK:
        if t<end or end==duration:
            v=(t-last)/(end-last) if pos is None else pos
            if kind=='fade':
                return Image.blend(frame('r',1),Image.new('RGB',(w,h)),v*v*(3-2*v))
            return twin(v) if kind=='ab' else full(kind,v,title,sub,stage)
        last=end
    assert False

if a.plate:
    a.outfile.mkdir(parents=True,exist_ok=True)
    for i,t in enumerate((0,2.9,5.6,11.5),1):
        at(t).save(a.outfile/f'layout-{i}.jpg',quality=93)
    raise SystemExit(0)

def row(group,i):
    key=frames/f'{group}{i:03}'
    data=json.loads(key.with_suffix('.json').read_text())
    assert hashlib.sha256(key.with_suffix('.jpg').read_bytes()).hexdigest()==data['sha256']
    return data

def same_world(a,b):
    for k in ('t','root','head','bill','feet'):
        assert a['state'][k]==b['state'][k],k

# Verify the exact pictures/context that establish the viewer's effect:
# 03:56.19 at the original camera, then 18º, then the honest live drag.
hold=row('b',chunks['b']['count'])
start_orbit=row('o',0)
end_orbit=row('o',chunks['o']['count'])
start_manual=row('m',0)
side=row('m',chunks['m']['count'])
for shot in (start_orbit,end_orbit,start_manual,side,row('r',0)):same_world(hold,shot)
assert hold['state']['view']==start_orbit['state']['view']==row('r',0)['state']['view']
assert end_orbit['state']['view']==start_manual['state']['view']
assert hold['sha256']==start_orbit['sha256']==row('r',0)['sha256']
assert end_orbit['sha256']==start_manual['sha256'] and side['sha256']!=end_orbit['sha256']
left=row('a',chunks['a']['count'])
assert left['state']['feet']==hold['state']['feet'] and left['state']['view']==hold['state']['view']
assert left['state']['head']!=hold['state']['head']
for group,spec in chunks.items():
    for i in range(1 if spec.get('only_last') else 0,spec['count']+1):row(group,i)

a.outfile.parent.mkdir(parents=True,exist_ok=True)
part=a.outfile.with_suffix('.partial.mp4')
cmd=['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24',
     '-video_size',f'{w}x{h}','-framerate',str(fps),'-i','-','-an','-vf',f'fps={a.encoding_fps},scale=out_range=limited:out_color_matrix=bt709,format=yuv420p',
     '-c:v','libx264','-profile:v','high','-preset','fast','-crf','19','-threads','4','-movflags','+faststart',
     '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',str(part)]
n=round(duration*fps)
with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
    for i in range(n):
        proc.stdin.write(at(i/fps).tobytes())
        if i%fps==0: print(f'Edit: {i/fps:.0f}/{duration:.1f}s',flush=True)
    proc.stdin.close()
    if proc.wait()!=0:raise RuntimeError('ffmpeg encoding failed')
part.replace(a.outfile)

# Full decode, not just file existence. Save the exact encode properties.
subprocess.run(['ffmpeg','-nostdin','-v','error','-xerror','-i',str(a.outfile),'-map','0:v:0','-f','null','-'],check=True)
info=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(a.outfile)]))
streams=info['streams']
assert len(streams)==1 and streams[0]['codec_name']=='h264'
v=streams[0]
assert (v['width'],v['height'],v['r_frame_rate'])==(w,h,f'{a.encoding_fps}/1')
report={'source':meta,'encoded':{k:v[k] for k in ('codec_name','width','height','r_frame_rate','duration','pix_fmt','nb_frames')},
        'bytes':a.outfile.stat().st_size,'sha256':hashlib.sha256(a.outfile.read_bytes()).hexdigest(),
        'audio':False,'decode':'pass','cuts':DECK,
        'same_frozen_world':True,'return_same_render':True,'unchanged_A_B_film_camera':True}
a.outfile.with_suffix('.qa.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps(report['encoded'],ensure_ascii=False),report['sha256'],report['bytes'],flush=True)
