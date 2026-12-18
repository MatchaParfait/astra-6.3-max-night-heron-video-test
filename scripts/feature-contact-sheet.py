"""Compile a sheet of unaltered offline browser proof frames, not film renders."""
import os
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

suffix='R1c' if os.environ.get('FEATURE_CLEANUP') else 'R1b' if os.environ.get('FEATURE_REPAIR') else 'R1'
root=Path('artifacts')/('feature-'+suffix.lower()+'-qa')
frames=[
 ('林冠 / 岸线',2.2),('浅滩 / 喙触水',42.0),('泥岸 / 低姿踱步',66.0),
 ('桥桩 / 对眼',87.02),('桥脚 / 过桥前抖翅',119.1),('内湾 / 取枝',153.0),
 ('窄坎 / 过石',188.8 if suffix!='R1' else 185.0),('新水口 / 收束',231.6),
]
font_path=Path('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc')
big=ImageFont.truetype(str(font_path),32,index=2)
caption=ImageFont.truetype(str(font_path),19,index=2)
pad=26
frame_width=640
frame_height=360
out=Image.new('RGB',(2*frame_width+3*pad,4*(frame_height+50)+88),(16,25,27))
draw=ImageDraw.Draw(out)
draw.text((pad,18),'沿水 / 高画质视觉整合 '+suffix,font=big,fill=(232,231,218))
draw.text((pad,61),'八个地理位置的离线实帧 · 无声审片，非最终电影',font=caption,fill=(172,186,180))
for i,(label,at) in enumerate(frames):
    path=root/f'{at:06.2f}.jpg'
    with Image.open(path) as f:
        shot=f.convert('RGB').resize((frame_width,frame_height),Image.Resampling.LANCZOS)
    x=pad+(i%2)*(frame_width+pad)
    y=102+(i//2)*(frame_height+50)
    out.paste(shot,(x,y))
    draw.text((x,y+frame_height+8),f'{at:06.2f}  {label}',font=caption,fill=(221,222,212))
out.save(f'artifacts/夜鹭-沿水-八场审片图-{suffix}.jpg',quality=88,optimize=True)
