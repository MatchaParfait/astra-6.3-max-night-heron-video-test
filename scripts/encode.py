"""Encode a complete frame sequence and keep recording credits in metadata."""
from pathlib import Path
from subprocess import run
import argparse
a=argparse.ArgumentParser();a.add_argument('directory',type=Path);a.add_argument('--fps',type=int,default=24)
a.add_argument('--duration',type=float,default=59); a.add_argument('--audio-start',type=float,default=0)
args=a.parse_args()
root=args.directory.resolve()
n=round(args.fps*args.duration)
missing=[i for i in range(n) if not (root/'frames'/f'{i:05d}.jpg').is_file()]
if missing: raise RuntimeError(f'Missing {len(missing)} rendered frames; first indices {missing[:8]}.')
credits=(Path(__file__).resolve().parents[1]/'docs'/'SOUND-CREDITS.md').read_text()
notes='Audio: edited field recordings. Credits and licenses:\n'+credits
cmd=['ffmpeg','-hide_banner','-loglevel','warning','-y','-framerate',str(args.fps),'-start_number','0','-i',str(root/'frames'/'%05d.jpg')]
if args.audio_start:cmd+=['-ss',str(args.audio_start)]
cmd += ['-i',str(root/'sound.wav'),'-t',str(args.duration),'-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart','-metadata','title=水边有五团东西 | A Riverbank Comedy','-metadata','comment='+notes,str(root/'night-watch.mp4')]
run(cmd,check=True)
