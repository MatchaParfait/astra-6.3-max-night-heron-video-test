"""Compose actual new and old proof stills; do not synthesize comparison renders."""
import os
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
cwd=Path.cwd()
new=Path(os.environ.get('REACH_PROOF_DIR',str(cwd/'artifacts/reach-final-proof')))
old=cwd.parent/'nightwatch3d-independent-screening/review-out/cut'
fontfile='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
font=ImageFont.truetype(fontfile,18,index=2)
title=ImageFont.truetype(fontfile,31,index=2)
small=ImageFont.truetype(fontfile,16,index=2)
dst=Image.new('RGB',(1298,1244),(16,30,34))
d=ImageDraw.Draw(dst)
d.text((28,17),'沿水 · 宽河段三维对比',font=title,fill=(228,237,220))
d.text((29,62),'左上旧 R1c，其余为同一份 R2 审阅版的实际离线截图。尺寸以实际岸线测量为准。',font=small,fill=(182,198,186))
panels=[
 (old/'133.00.jpg','旧 R1c 2:13 · 桥、窄岸与邻近角色'),
 (new/'141.00.jpg','新 R2 2:21 · 实桥连接孤岛，越过它才到另一侧水面'),
 (new/'082.00.jpg','新 R2 1:22 · 水弯无近鸟，实体两岸间约 28–31 场景单位'),
 (new/'052.12.jpg','新 R2 0:52 · 保留孤浅滩，只让褐羽先和观众见面'),
 (new/'195.20.jpg','新 R2 3:15 · 隔沟远见心形冠，给视线一个交接处'),
 (new/'217.00.jpg','新 R2 3:37 · 同一成鸟侧前伏走，不与褐羽并行'),
]
for i,(f,label) in enumerate(panels):
    with Image.open(f) as img:
        panel=img.convert('RGB').resize((608,342),Image.Resampling.LANCZOS)
    x=28+(i%2)*636; y=98+(i//2)*378
    dst.paste(panel,(x,y))
    d.text((x,y+345),label,font=font,fill=(217,226,211))
dst.save(cwd/'artifacts/夜鹭-宽河段-真实空间对照.jpg',quality=89,optimize=True)
