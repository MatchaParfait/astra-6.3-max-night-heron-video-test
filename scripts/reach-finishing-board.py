"""An evidence sheet, composed from browser frames without retouching."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

cwd=Path.cwd()
frames=cwd/'artifacts/r3-check/frames'
old_cut=cwd.parent/'nightwatch3d-expanded-reach/artifacts/reach-c-proof'
old_extra=cwd.parent/'nightwatch3d-independent-screening/review-out/r2e'
fontfile='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
large=ImageFont.truetype(fontfile,33,index=2)
head=ImageFont.truetype(fontfile,18,index=2)
small=ImageFont.truetype(fontfile,16,index=2)
canvas=Image.new('RGB',(1300,1256),(16,29,32))
d=ImageDraw.Draw(canvas)
d.text((28,18),'沿水 · R3 精修前后',font=large,fill=(234,240,221))
d.text((29,65),'不是补长：4:44 → 4:41。实帧对照，左 R2 / 右 R3；最后一行是新结尾的两拍。',font=small,fill=(190,208,192))
pairs=[
 (old_cut/'164.00.jpg','2:44 旧 · 鱼腹和暗苇贴在一起'),
 (frames/'164.00.jpg','2:44 新 · 实际水窗把喙、夹点和银腹分开'),
 (old_extra/'native-270.50.jpg','4:30.50 旧 · 浅水底在边缘截断'),
 (frames/'270.50.jpg','4:30.50 新 · 岸脚退入深水，不再留下直条'),
 (frames/'274.35.jpg','4:34.35 新 · 先看淹没石唇与近水'),
 (frames/'281.00.jpg','4:41 新 · 斜抬到外水后停机位，不继续放大'),
]
for i,(path,title) in enumerate(pairs):
    with Image.open(path) as im:
        frame=im.convert('RGB').resize((608,342),Image.Resampling.LANCZOS)
    x=28+i%2*636
    y=94+i//2*381
    canvas.paste(frame,(x,y))
    d.text((x,y+346),title,font=head,fill=(212,226,206))
canvas.save(cwd/'artifacts/夜鹭-R3-鱼窗与河口实帧对比.jpg',quality=91,optimize=True)
