"""Extend only the near-frozen water interval in the confirmed noncommercial mix."""
from __future__ import annotations
import hashlib,json,math,shutil,subprocess,sys
from pathlib import Path
import numpy as np
root=Path(__file__).resolve().parents[1]
sound=root.parent/'nightwatch-river-sound'
mix_root=sound/'full-r34-night-v3-passage'
base=Path(sys.argv[1]) if len(sys.argv)>1 else mix_root/'mix/夜鹭-沿水-V3-画外声候选-非商业.mp3'
donor=sound/'full-r34/stem-delivery/00-环境-试听分轨.mp3'
credits=mix_root/'沿水-V3-画外三鸟-独立署名与许可.txt'
out=root/'artifacts';out.mkdir(exist_ok=True)
hashfile=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
sha=hashfile(base)
assert sha=='e416fe1044fce64d3f3be036670243aa00f12f00e71e2c551e7a3cfa343318f7'
sr=48000
def sample(seconds):return round(seconds*sr)
def decode(p):
 return np.frombuffer(subprocess.check_output(['ffmpeg','-nostdin','-v','error','-i',str(p),'-vn','-ac','2','-ar',str(sr),'-f','f32le','-']),'<f4').reshape(-1,2)
# Exact c4f keep-speed start and regained-speed end.
speed=[(5.674,1),(5.810,.055),(6.520,.025),(7.130,.0165),(10.480,.0165),(11.400,.038),(12.400,.112),(12.870,1)]
start=46.8+speed[0][0]
old_end=start+sum((b-a)*(u+v)/2 for ((a,u),(b,v)) in zip(speed,speed[1:]))
new_end=46.8+speed[-1][0]
difference=new_end-old_end
assert abs(difference-6.6665375)<1e-10
a,b,c=sample(start),sample(old_end),sample(new_end)
source=decode(base)
ambient=decode(donor)
assert len(source)==sample(281)
bed_start=sample(52.365)
bed=ambient[bed_start:bed_start+c-a].copy()
fade=sample(.18);assert len(bed)>fade*2
rms=lambda x:math.sqrt(float(np.mean(x.astype(np.float64)**2)))
left=rms(source[a-fade:a]);right=rms(source[b:b+fade])
orig=rms(bed)
assert all(n>0 for n in (left,right,orig))
g0=min(2.2,max(.4,left/orig));g1=min(2.2,max(.4,right/orig))
bed*=np.linspace(g0,g1,len(bed),dtype=np.float32)[:,None]
weight=(.5-.5*np.cos(np.linspace(0,math.pi,fade,dtype=np.float32)))[:,None]
bed[:fade]=source[a:a+fade]*(1-weight)+bed[:fade]*weight
bed[-fade:]=bed[-fade:]*(1-weight)+source[b-fade:b]*weight
remapped=np.concatenate([source[:a],bed,source[b:]])
assert np.array_equal(remapped[:a],source[:a])
assert np.array_equal(remapped[c:],source[b:])
assert abs(len(remapped)/sr-(281+difference))<=1/sr
file=out/'沿水-导演轨-非商业.mp3'
subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-f','f32le','-ar',str(sr),'-ac','2','-i','-','-c:a','libmp3lame','-q:a','2','-map_metadata','-1',str(file)],
 input=remapped.astype('<f4').tobytes(),check=True)
encoded=decode(file)
assert len(encoded)==len(remapped)
positions=[0,7.12,31.08,52.1,123.1,195,232.13,279.1]
metrics={}
for t in positions:
 i=sample(t);j=i+(c-b if i>=b else 0);n=min(sample(1),len(source)-i,a-i if i<a else len(source)-i)
 assert n>0
 x=source[i:i+n];y=encoded[j:j+n]
 snr=20*math.log10(max(1e-12,rms(x))/max(1e-12,rms(y-x)))
 assert snr>15,(t,snr)
 metrics[str(t)]={'screen':j/sr,'validated_snr_db':round(snr,2)}
notes=out/'沿水-声场署名与许可-非商业.txt';shutil.copyfile(credits,notes)
with notes.open('a',encoding='utf-8') as f:
 f.write('\n\n本版导演轨：完整沿用确认的 V3，唯一剪接区在原片 52.474–53.00346 秒；用同一原授权环境分轨的近岸背景声补足水滴近停顿，保留原入水音，后面原混音整体同步顺延约 6.66654 秒，未再叠加声音或变更许可。片中不显示许可字卡。\n')
report={'source_sha':sha,'ambience_sha':hashfile(donor),'score_sha':hashfile(file),'credits_sha':hashfile(notes),'bytes':file.stat().st_size,
 'source_insert':[start,old_end],'screen_insert':[start,new_end],'outside_splice_exact_before_reencoding':True,
 'crossfade':fade/sr,'samples':len(remapped),'duration':len(remapped)/sr,'runtime':281+difference,
 'native_map_before_after_pre_encode_bit_exact':True,'spots':metrics,'peak_dbfs':20*math.log10(float(np.max(np.abs(encoded))))}
(out/'导演声场映射.qa.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps(report,ensure_ascii=False),flush=True)
