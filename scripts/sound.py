"""Mix actual field and foley recordings. All sources and licenses: SOUND-CREDITS.md."""
from pathlib import Path
from subprocess import check_output
import argparse, math, wave
import numpy as np

parser=argparse.ArgumentParser()
parser.add_argument("output",type=Path)
o=parser.parse_args().output
media=Path(__file__).resolve().parents[1]/'media'
R=48000; LENGTH=59
out=np.zeros((R*LENGTH,2),np.float32)
def read(name,start=0,length=None,low=75,high=9500,channels=2):
 cmd=['ffmpeg','-v','error','-threads','1','-ss',str(start),'-i',str(media/name)]
 if length: cmd+=['-t',str(length)]
 cmd+=['-af',f'highpass=f={low},lowpass=f={high}','-ar',str(R),'-ac',str(channels),'-f','f32le','pipe:1']
 return np.frombuffer(check_output(cmd),dtype=np.float32).reshape(-1,channels).copy()
def smooth(v):
 v=np.clip(v,0,1);return v*v*(3-2*v)
def into(when,p,level=1,pan=0,start_fade=.035,end_fade=.12,peak=None):
 dest=round(when*R); p=p[:len(out)-dest].copy()
 if not len(p):return
 t=np.arange(len(p),dtype=np.float32)/R
 p*= (smooth(t/start_fade)*smooth((len(t)/R-t)/end_fade))[:,None]
 if peak is not None: p*=peak/max(.0001,np.max(np.abs(p)))
 if p.shape[1]==1:
  gain=np.array([math.sqrt((1-pan)/2),math.sqrt((1+pan)/2)])
 else:
  gain=np.array([min(1,1-pan*.55),min(1,1+pan*.55)])
 out[dest:dest+len(t)]+=p*gain[None,:]*level
# The Hudson and Lake Ontario tracks are different real shores, not tiled noise.
bed=read('hudson-night.mp3',.3,56,96,7500)
into(0,bed,.86,0,.91,8.2)
into(47.7,read('hudson-night.mp3',30.7,12.3,96,7500),.85,.12,8.0,2.35)
into(0,read('water-rocks.ogg',49,59,110,2800),.28,-.10,3.6,3.15)
# Distinct actual call slices. One foreground syllable, the rest distant or off-screen.
into(4.08,read('heron-keller.mp3',.67,.68,160,2800,1),1,-.56,.042,.16,.106)
into(15.02,read('heron-salinas.mp3',8.14,.70,190,3000,1),1,.48,.09,.16,.058)
into(40.52,read('heron-keller.mp3',3.54,.77,160,4300,1),1,.34,.031,.19,.153)
into(54.12,read('heron-salinas.mp3',14.80,1.00,180,1900,1),1,-.62,.10,.26,.053)
# On contact, pan real splashes to the position of each bird.
into(17.90,read('little-splash.mp3',.10,.95,130,7700,1),1,-.26,.008,.13,.23)
into(38.02,read('short-splash.mp3',0,.55,90,5900,1),1,.30,.009,.09,.29)
into(44.36,read('little-splash.mp3',.22,.71,180,4700,1),1,.62,.021,.16,.039)
into(51.20,read('little-splash.mp3',.32,.55,210,6800,1),1,.87,.008,.13,.045)
# Foley made from five different contact excerpts of the pebble field recording.
for when,start,length,pk,pan in [
 (36.1,24.13,.43,.025,.42),
 (38.59,6.85,.32,.095,.25),
 (43.65,2.24,.23,.027,.55),
 (47.89,8.11,.26,.044,.56),
 (48.73,9.22,.27,.028,.65),
 (49.75,14.10,.24,.041,.74),
 (50.77,17.63,.25,.03,.83),
]:
 into(when,read('pebble-steps.mp3',start,length,210,3700,1),1,pan,.017,.071,pk)
# Fades still leave the final shore audible for a little longer than the actors.
t=np.arange(len(out),dtype=np.float32)/R
out*=(smooth(t/.78)*smooth((LENGTH-t)/2.3))[:,None]
out=np.tanh(1.15*out)*1.88
o.parent.mkdir(parents=True,exist_ok=True)
with wave.open(str(o),'wb') as f:
 f.setnchannels(2);f.setsampwidth(2);f.setframerate(R);f.writeframes(np.int16(np.clip(out,-1,1)*32767).tobytes())
print('Stereo, 48 kHz:',o)
