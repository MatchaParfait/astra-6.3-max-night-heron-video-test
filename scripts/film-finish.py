"""Check and mux the full numbered frame set with the original credited field audio."""
from argparse import ArgumentParser
import json
from pathlib import Path
from subprocess import run, check_output
p=ArgumentParser()
p.add_argument('render',type=Path)
p.add_argument('--audio',type=Path)
p.add_argument('--out',type=Path,required=True)
p.add_argument('--compact',action='store_true',help='Use two-pass 2.35 Mbps video for a chat-friendly MP4.')
q=p.parse_args()
root=q.render.resolve(); output=q.out.resolve()
pin=json.loads((root/'PIN.json').read_text())
fps=pin['fps']; n=59*fps; seq=root/'frames'
def valid(path):
 if not path.is_file() or path.stat().st_size<64:return False
 with path.open('rb') as f:
  if f.read(2)!=b'\xff\xd8':return False
  f.seek(-2,2)
  return f.read()==b'\xff\xd9'
missing=[i for i in range(n) if not valid(seq/f'{i:05d}.jpg')]
if missing:raise SystemExit(f'{len(missing)} frames absent/incomplete; first indices: {missing[:12]}')
output.parent.mkdir(parents=True,exist_ok=True)
base=['ffmpeg','-hide_banner','-loglevel','warning','-y','-framerate',str(fps),'-i',str(seq/'%05d.jpg')]
v=['-t','59','-c:v','libx264','-preset','fast','-pix_fmt','yuv420p']
pas=[]
if q.compact:
 v+=['-b:v','2350k']
 pas=['-passlogfile',str(root/'twopass')]
 run(base+v+pas+['-pass','1','-an','-f','null','/dev/null'],check=True)
 pas+=['-pass','2']
else:v+=['-crf','17']
audio=[]
meta=['-metadata','title=水边有五团东西 | A Riverbank Comedy']
if q.audio:
 base+=['-i',str(q.audio.resolve())]
 audio=['-map','0:v:0','-map','1:a:0','-c:a','aac','-b:a','160k']
 credits=(Path(__file__).resolve().parents[1]/'docs/SOUND-CREDITS.md').read_text()
 meta+=['-metadata','comment=Audio: edited field recordings. Credits and licenses:\n'+credits]
temp=output.with_name(output.stem+'.pending.mp4')
run(base+v+pas+audio+meta+['-movflags','+faststart',str(temp)],check=True)
probe=json.loads(check_output(['ffprobe','-v','error','-count_frames','-show_entries',
 'format=duration,size:stream=codec_type,codec_name,width,height,r_frame_rate,nb_read_frames,channels',
 '-of','json',str(temp)],text=True))
vid=next(s for s in probe['streams'] if s['codec_type']=='video')
assert int(vid['nb_read_frames'])==n,(vid,n)
assert (vid['width'],vid['height'])==(pin['width'],pin['height']),(vid,pin)
rate_n,rate_d=map(int,vid['r_frame_rate'].split('/'))
assert rate_n==fps*rate_d,(vid,fps)
assert abs(float(probe['format']['duration'])-59)<.05,probe['format']
if q.audio:assert any(s['codec_type']=='audio' and s['channels']==2 for s in probe['streams'])
run(['ffmpeg','-v','error','-xerror','-i',str(temp),'-f','null','-'],check=True)
temp.replace(output)
print(json.dumps(probe,indent=2,ensure_ascii=False))
