"""Cut and pan licensed project recordings. No synthesized inputs."""
import argparse
from functools import lru_cache
import json
from pathlib import Path
from subprocess import check_output
import sys
import wave
import numpy as np
from scipy.signal import butter,sosfilt

R=48000
spec=json.load(sys.stdin)
start,end=spec['origin'],spec['end']
count=round((end-start)*R)
root=Path(__file__).resolve().parents[1]
out=root/'artifacts'/'reach-bridge-field'
out.mkdir(parents=True,exist_ok=True)
sec=start+np.arange(count)/R
parser=argparse.ArgumentParser()
parser.add_argument('--media',type=Path,default=root/'media')
args=parser.parse_args()

# filename, source start, source duration, HP, LP, target mono peak dBFS
# The continuous bed is additionally equalized by RMS and a smooth gain.
clips={
 'wet-fibre-wood-proxy':('pebble-steps.mp3',22.708,.113,230,3810,-16.6),
 'first-water':('little-splash.mp3',.126,.133,360,7010,-26.4),
 'second-water':('short-splash.mp3',.344,.091,590,5970,-32.5),
 'foot-on-stone':('pebble-steps.mp3',24.548,.142,157,2690,-23.9),
}
def smooth(x):
    x=np.clip(x,0.,1.)
    return x*x*(3-2*x)
def db(x):return 20*np.log10(max(np.abs(x),1e-12))
def rms(x):return np.sqrt(np.mean(x*x))
@lru_cache(maxsize=None)
def raw(name,channels):
    data=check_output(['ffmpeg','-nostdin','-v','fatal','-i',str(args.media/name),
      '-ar',str(R),'-ac',str(channels),'-f','f32le','pipe:1'])
    return np.frombuffer(data,'<f4').reshape(-1,channels).astype(np.float64)
def excerpt(name,a,n,lo,hi,channels):
    part=raw(name,channels)[round(a*R):round(a*R)+n]
    if len(part)!=n:raise ValueError(f'Incomplete source clip {name} {a}')
    return sosfilt(butter(2,[lo,hi],fs=R,btype='bandpass',output='sos'),part,axis=0)
def edges(x,head,tail):
    t=np.arange(len(x))/R
    f=smooth(t/head)*smooth(((len(x)-1)/R-t)/tail)
    return x*f[:,None]

fx=np.zeros((count,2),np.float64)
events=[]
for row in spec['cue']:
    f,a,d,lo,hi,pk=clips[row['id']]
    seg=edges(excerpt(f,a,round(d*R),lo,hi,1),.0037,.050)
    gain=10**(pk/20)/max(np.max(np.abs(seg)),1e-8)
    pan=np.sqrt(np.array([(1-row['pan'])/2,(1+row['pan'])/2]))
    data=seg*gain*pan[None,:]
    index=round((row['time']-start)*R)
    fx[index:index+len(seg)]+=data
    peak=index+np.unravel_index(np.argmax(np.abs(data)),data.shape)[0]
    events.append(dict(row,source=f,sourceStart=a,sourceDuration=d,highPassHz=lo,lowPassHz=hi,
        gainDb=float(db(gain)),peakDbfs=float(db(np.max(np.abs(data)))),onsetSample=index,peakFilm=start+peak/R))

far=excerpt('water-rocks.ogg',40.65,count,120,3340,2)
m=np.mean(far,axis=1,keepdims=True)
far=.91*far+.09*m
level=10**(-35/20)/rms(far)
# Do not change the recording's pitch/speed for the high-speed picture cue.
fall=smooth((sec-124.72)/.52)*(1-smooth((sec-127.84)/.74))
bed=edges(far*level*(10**(-4.1*fall/20))[:,None],.27,.60)
mixed=fx+bed
wing=round((spec['confirms']['mainWingSilent']-start)*R)
assert not np.any(fx[wing-8000:wing+8000]), 'No direct sound is permitted on the wing cue'
assert abs(spec['confirms']['mainWingSilent']-127.356)<.0001
assert abs(spec['confirms']['foot']-127.8876)<.0001
summary={}
for name,data in [('bridge-field-dry',fx),('bridge-field-water',bed),('bridge-field-local',mixed)]:
    assert np.isfinite(data).all() and np.max(np.abs(data))<.6
    with wave.open(str(out/(name+'.wav')),'wb') as f:
        f.setnchannels(2);f.setsampwidth(2);f.setframerate(R)
        f.writeframes(np.round(data*32767).astype('<i2').tobytes())
    summary[name]=dict(peakDbfs=float(db(np.max(np.abs(data)))),rmsDbfs=float(db(rms(data))))
stats=dict(spec,sampleRate=R,sampleCount=count,events=events,mixes=summary,
    bed=dict(source='water-rocks.ogg',sourceStart=40.65,sourceDuration=count/R,
      gainDb=float(db(level)),attenuationDb=-4.1,highPassHz=120,lowPassHz=3340))
(out/'cue-sheet.json').write_text(json.dumps(stats,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({'confirm':spec['confirms'],'events':events,'mixes':summary},ensure_ascii=False,indent=2))
