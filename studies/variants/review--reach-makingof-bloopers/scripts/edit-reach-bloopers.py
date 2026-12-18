"""A private outtakes edit made only from rendered, archived model variants."""
from __future__ import annotations
import argparse, functools, hashlib, json, subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('output',type=Path)
p.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[2],
               help='Workspace containing the old, frozen sibling checkouts.')
a=p.parse_args()
root=a.root.resolve()
w,h,fps=1280,720,24
FONT='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
BOLD='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
color=(244,234,214,255)
gold=(226,191,135,255)
dim=(199,208,197,255)
bg=(18,25,27)
lookup={}
rows=[]
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def pinned(rel,expected):
    f=root/rel
    assert sha(f)==expected,rel
    return f
def load(rel):
    return json.loads((root/rel).read_text())
def add(folder,key,extension,manifest,source,version,t,visual='',lookup_key=None):
    path=root/folder/(key+extension)
    old=manifest[lookup_key or key]
    expected=old if isinstance(old,str) else old['sha']
    assert sha(path)==expected,path
    item={'file':str(path.relative_to(root)),'sha256':expected,'source':source,'selected_version':version,
          'original_t':t,'visual':visual}
    rows.append(item)
    lookup[len(rows)-1]=path
    return len(rows)-1

eg_src='762d8e336ec72db32ada5c6f45b91a829af211cd7e223cd41d1cd2709f1b8265'
eg='nightwatch3d-egret-liftoff-leg-clearance/artifacts'
pinned(eg+'/沿水-大白鹭起飞腿翼修复-8秒原机位AB.html',eg_src)
eg_folder=eg+'/leg-clearance-762d8e336e'
eg_record=load(eg_folder+'/proof.json')
assert eg_record['html']==eg_src
eg_seq=[]
for t in [279.080,279.100,279.110,279.133,279.167,279.200,279.233,279.240,279.267,279.300,
          279.333,279.367,279.400,279.500,279.530,279.570,279.600,279.680,280.080]:
    k=f'play-B-{t:.3f}'
    assert eg_record['frames'][k]['rig']['at']==t
    eg_seq.append(add(eg_folder,k,'.png',eg_record['frames'],eg_src,'B／首轮修腿翼，尾口仍错误',t,'原机位抽帧'))
ve='nightwatch3d-egret-ventral-leg-exit/artifacts/ventral-46d4b30ba8'
vr=load(ve+'/proof.json')
vkey='full-A-280.420'
assert vr['images'][vkey]['rig']['bird']['underTail'] is False and vr['images'][vkey]['rig']['at']==280.42
eg_hold=add(ve,vkey,'.png',vr['images'],eg_src,'A／仍为首修错误尾口',280.42,'与用户14:31反馈配准的2K原机位帧，剪辑仅裁切')

head_src='1c5d0e6fc60b2401d966813eda8f902fde1eab622d9f0b1a6100e4a68e4138f1'
he='nightwatch3d-juvenile-shore-shoulder/artifacts'
pinned(he+'/夜鹭-褐羽肩先送-11秒AB.html',head_src)
he_folder=he+'/shoulder-1c5d0e6fc6'
hr=load(he_folder+'/qa.json')
assert hr['sha256']==head_src
head_seq=[]
for t in [235.02,235.25,235.50,235.74,235.88,236.00,236.10,236.19]:
    head_seq.append(add(he_folder,f'b-{t:.2f}','.jpg',hr['frames'],head_src,'B／压肩但没有连动头',t,'旧版原机位抽帧'))
head_hold=add(he_folder,'b-native-236.19','.jpg',hr['frames'],head_src,'B／压肩但没有连动头',236.19,'2K原机位帧，剪辑仅裁切')

fish_src='04d12121530602e83d4c4c1f4493267160bc101af061b450db1cd9875a0a94bb'
pinned('nightwatch3d-juvenile-fishing-a3-reseat/artifacts/catch-a3b/沿水-A3b-捕鱼换夹对比-10秒.html',fish_src)
fi='nightwatch3d-juvenile-fishing-a3-mouth-clearance/artifacts/catch-a3-mouth/43e91ece40'
fr=load(fi+'/checks.json')
fish_seq=[]
for t in [53.60,53.84,54.08]:
    k=f'old-close-{t:06.2f}'
    entry=fr['frames'][k+'.png']
    assert entry['audit']['variant']=='a3b' and entry['time']==t
    fish_seq.append(add(fi,k,'.png',fr['frames'],fish_src,'A3b／修嘴前',t,'审查近裁，真实旧鱼和喙网格',k+'.png'))

FOCUS={
 'egret':(735,145,1439,541),
 'head':(210,175,1954,1156),
}
QUOTE={
 'egret':('它的腿直接从屁股那边穿过去了','14:31'),
 'head':('身体前倾了，但是脑袋位置没变','17:11'),
 'fish':('好像是从嘴里边穿模了','14:23'),
}
NAMES={'egret':'起飞','head':'起步','fish':'吞鱼'}
CHAPTER={'egret':'01','head':'02','fish':'03'}
TM={'egret':'04:40.42','head':'03:56.19','fish':'00:53.84'}
DUR=19.20
def label(d,xy,s,sz,color=color,bold=False):
    d.text(xy,s,font=ImageFont.truetype(BOLD if bold else FONT,sz,index=2),fill=color)

@functools.lru_cache(maxsize=24)
def plate(i,kind,focus=False):
    with Image.open(lookup[i]) as im:
        I=im.convert('RGB')
    if focus and kind in FOCUS:
        f=I.width/2560
        I=I.crop(tuple(round(x*f) for x in FOCUS[kind]))
    return ImageOps.fit(I,(w,h),method=Image.Resampling.LANCZOS)

@functools.lru_cache(maxsize=24)
def card(i,kind,focus=False,quote=False,key=None):
    I=plate(i,kind,focus).convert('RGBA')
    top=Image.new('RGBA',I.size,(0,0,0,0));d=ImageDraw.Draw(top)
    for y in range(112):
        d.line((0,y,w,y),fill=(14,20,22,round(130*(1-y/112)**1.5)))
    d.line((44,40,73,40),fill=gold,width=2)
    label(d,(84,24),f'《沿水》  翻车花絮   {CHAPTER[kind]} / {NAMES[kind]}',20,dim)
    time_text=key or (TM[kind]+'  ·  旧版定格' if focus else '旧版抽帧')
    f=ImageFont.truetype(FONT,19,index=2)
    d.text((round(w-43-d.textlength(time_text,font=f)),24),time_text,font=f,fill=dim)
    if quote:
        words,stamp=QUOTE[kind]
        d.rounded_rectangle((44,559,1236,673),radius=15,fill=(17,24,26,232),
                            outline=(130,124,97,211),width=1)
        d.line((65,585,65,641),fill=gold,width=3)
        label(d,(85,572),'审片原话  '+stamp,17,gold)
        label(d,(82,600),'「'+words+'」',32,color,True)
    return Image.alpha_composite(I,top).convert('RGB')

@functools.lru_cache(maxsize=1)
def endcard():
    I=Image.new('RGB',(w,h),bg);d=ImageDraw.Draw(I)
    d.line((78,306,114,306),fill=gold[:3],width=2)
    label(d,(130,280),'《沿水》  翻车花絮',37,color,True)
    label(d,(133,355),'三段均为当时的旧版实帧',22,dim)
    return I

def step(seq,u):
    return seq[min(len(seq)-1,max(0,int(u*len(seq))))]

def edit(t):
    if t<1.62:
        return card(step(eg_seq,t/1.62),'egret')
    if t<5.60:
        return card(eg_hold,'egret',True,t>=2.11)
    if t<7.70:
        return card(step(head_seq,(t-5.60)/2.10),'head')
    if t<11.42:
        return card(head_hold,'head',True,t>=8.12)
    if t<12.82:
        i=step(fish_seq,(t-11.42)/1.40)
        return card(i,'fish',False,False,'旧版近裁 · 抽帧')
    if t<17.80:
        return card(fish_seq[1],'fish',True,t>=13.20,'00:53.84  ·  旧版近裁回看')
    return endcard()

a.output.parent.mkdir(parents=True,exist_ok=True)
path=a.output.with_suffix('.partial.mp4')
image_count=round(DUR*fps)
cmd=['ffmpeg','-nostdin','-hide_banner','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24',
      '-video_size',f'{w}x{h}','-framerate',str(fps),'-i','-','-an',
      '-vf','scale=out_range=limited:out_color_matrix=bt709,format=yuv420p','-c:v','libx264',
      '-profile:v','high','-preset','fast','-crf','19','-threads','4','-movflags','+faststart',
      '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',str(path)]
with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
    for i in range(image_count):
        proc.stdin.write(edit(i/fps).tobytes())
    proc.stdin.close()
    assert proc.wait()==0
path.replace(a.output)
subprocess.run(['ffmpeg','-nostdin','-v','error','-xerror','-i',str(a.output),'-map','0:v:0','-f','null','-'],check=True)
probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(a.output)]))
streams=probe['streams']
assert len(streams)==1 and streams[0]['codec_name']=='h264'
v=streams[0]
assert (v['width'],v['height'],v['r_frame_rate'],int(v['nb_frames']))==(w,h,f'{fps}/1',image_count)
qa={'sha256':sha(a.output),'bytes':a.output.stat().st_size,'size':[w,h], 'codec':'h264',
    'encoded_fps':fps,'total_frames':image_count, 'duration':float(v['duration']),'audio':False,'decode':'pass',
    'capture':'既有断网画布实帧作序列／定格；非连续光流、无重渲错误或伪造截图',
    'quotes':QUOTE,'archive_rows':rows,'cut_points':[0,5.60,11.42,17.80,19.20]}
a.output.with_suffix('.qa.json').write_text(json.dumps(qa,ensure_ascii=False,indent=2))
print({k:qa[k] for k in ('sha256','bytes','size','codec','encoded_fps','total_frames','duration','decode')},flush=True)
