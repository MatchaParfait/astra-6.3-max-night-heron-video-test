"""Keep the actual 2K before/after frames external to the interactive page."""
from hashlib import sha256
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
from zipfile import ZipFile,ZIP_DEFLATED
import json,os
root=Path(__file__).resolve().parents[1]
folder=root/'artifacts'
a=folder/'outlet-original/281.00-2560.png'
b=folder/'outlet-qa/B-281-2k.png'
html=folder/'沿水-白鹭水口尺度-8秒对照.html'
proof=json.loads((folder/'outlet-qa/checks.json').read_text())
digest=sha256(html.read_bytes()).hexdigest()
assert proof['candidate']==digest and proof['checks']['offline']
assert proof['frames']['B-281-2k']['hash']==sha256(b.read_bytes()).hexdigest()
def font(n):
 return ImageFont.truetype(os.environ.get('OUTLET_CJK_FONT','/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'),n,index=2)
margin,gutter,w,h=28,20,960,540
board=Image.new('RGB',(2*margin+2*w+gutter,h+162),'#111b20')
draw=ImageDraw.Draw(board)
draw.text((margin,20),'白鹭与树',font=font(37),fill='#fff4dd')
draw.text((margin+210,33),'《沿水》04:41 · 同一机位，白鹭模型与浅滩位置不变',font=font(21),fill='#b7c4c1')
for i,(path,label) in enumerate([(a,'A · 原片'),(b,'B · 新尺度')]):
 x=margin+i*(w+gutter)
 photo=Image.open(path).convert('RGB')
 assert photo.size==(2560,1440)
 scaled=photo.resize((w,h),Image.Resampling.LANCZOS)
 board.paste(scaled,(x,112))
 draw.rectangle((x-1,111,x+w,112+h),outline='#50615e',width=1)
 draw.text((x,76),label,font=font(23),fill='#dfbf8c')
draw.text((margin,h+124),'B 用两株树和低灌分出层次。左侧水面留白不变。',font=font(20),fill='#b7c4c1')
image=folder/'沿水-04分41秒-原机位并排.png'
board.save(image,optimize=True)
target=folder/'沿水-白鹭水口尺度-审阅包.zip'
with ZipFile(target,'w',compression=ZIP_DEFLATED,compresslevel=6) as f:
 f.write(html,html.name);f.write(image,image.name)
 f.writestr('先看这里.txt',f'''《沿水》白鹭片尾的树与尺度

解压后双击 {html.name}，首次显示 B（新尺度）末帧。点「B · 新尺度」切回 A 原片，点「从 04:34.70 播放」看白鹭与两株树的倒影怎样先后入画。并排 PNG 可直接查看 04:41 同机位的原版和修改版。

本包是原片末尾的 8 秒无声对照，不是新完整版。未改白鹭高伸姿态、相对夜鹭体型、镜头、脚的位置、原浅床和声轨。用支持 WebGL 2 的浏览器离线打开。
HTML SHA-256：{digest}
''')
with ZipFile(target) as f:
 assert f.testzip() is None and len(f.namelist())==3
print('PORTABLE',target.stat().st_size,sha256(target.read_bytes()).hexdigest())
print('PAIR',image.stat().st_size,sha256(image.read_bytes()).hexdigest())
