import {build} from 'esbuild';
import {writeFile,readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const swimTest=process.argv.includes('--swim-ab');
const juvenilePass=process.argv.includes('--juvenile-shore');
const complete=process.argv.includes('--complete');
const observation=process.argv.includes('--juvenile-observation');
const gazeCarried=observation||process.argv.includes('--juvenile-gaze-carried-clip');
const shoulder=gazeCarried||process.argv.includes('--juvenile-shoulder-clip');
const steadyHead=shoulder||process.argv.includes('--juvenile-steady-clip');
const couplingJuvenile=steadyHead||process.argv.includes('--juvenile-coupling-clip');
const referenceJuvenile=couplingJuvenile||process.argv.includes('--juvenile-reference-clip');
const lateJuvenile=referenceJuvenile||process.argv.includes('--juvenile-forward-clip');
const release35=lateJuvenile||complete||process.argv.includes('--r35');
const release34b=release35||process.argv.includes('--r34b');
const release34=release34b||process.argv.includes('--r34');
const release33=release34||process.argv.includes('--r33');
if(['--r33','--r34','--r34b','--r35','--complete','--juvenile-forward-clip','--juvenile-reference-clip','--juvenile-coupling-clip','--juvenile-steady-clip','--juvenile-shoulder-clip','--juvenile-gaze-carried-clip','--juvenile-observation'].filter(id=>process.argv.includes(id)).length>1)throw Error('Choose one version at a time.');
if(release33&&(swimTest||juvenilePass))throw new Error('Build the release and standalone comparisons separately.');
const integrated=release33||swimTest||juvenilePass||process.argv.includes('--r32');
const stalkFix=integrated||process.argv.includes('--stalk-fix');
const seekFix=stalkFix||process.argv.includes('--seek-fix');
const finish=seekFix||process.argv.includes('--finishing');
const includeAudio=finish&&!complete&&!lateJuvenile&&!process.argv.includes('--muted');
const screening=finish||process.argv.includes('--screening');
let text=await readFile('reach-previs.html','utf8');
if(screening)text=text.replace('data-release="spatial"','data-release="screening"')
 .replace('沿水 · 宽河段空间小样','沿水 · 宽河段审阅版')
 .replace('夜鹭 / 空间与接力预演','夜鹭 / 宽河段审阅版')
 .replace(/(<p class="note" id="release-note">).*?(<\/p>)/s,'$1可直接拖动进度，也可设为 3×。52 秒褐羽初见，82 秒宽水弯，2:04 桥岛慢放，3:30 成鸟伏走，4:16 原速短舞。当前为无声审阅版。$2');
if(finish)text=text.replace('沿水 · 宽河段审阅版',release33?'沿水 · 宽河段 R3.3':juvenilePass?'沿水 · R3.2 褐羽步态小样':stalkFix?'沿水 · 宽河段 R3.2':seekFix?'沿水 · 宽河段 R3.1':'沿水 · 宽河段 R3')
 .replace('夜鹭 / 宽河段审阅版','夜鹭 / 宽河段精修审阅')
 .replace('断网可看 · 无声','断网可看 · 默认静音')
 .replace('当前为无声审阅版。',includeAudio?'默认静音；可单独打开桥脚局部试听。':'此对照包不含桥脚试听音频。');
if(release33)text=text.replace('data-release="screening"','data-release="screening" data-cut="r33"')
 .replace('82 秒宽水弯，2:04 桥岛慢放，3:30 成鸟伏走','82 秒宽水弯，1:27 水弯浮游，2:04 桥岛慢放，3:13 褐羽，3:30 成鸟伏走');
if(release34)text=text.replace('data-cut="r33"','data-cut="r34"')
 .replace('沿水 · 宽河段 R3.3','沿水 · 宽河段 R3.4')
 .replace('夜鹭 / 宽河段精修审阅','夜鹭 / 宽河段 R3.4 候选')
 .replace('<nav id="chapters"', '<nav id="guest-marks" aria-label="新鸟定位" style="margin-bottom:10px" hidden><span style="font-size:12px;color:var(--gold)">偶遇</span></nav><nav id="chapters"')
 .replace(/(<p class="note" id="release-note">).*?(<\/p>)/s,'$1点击鸟名定位，拖动可回看。原镜头从桥脚浅滩沿水前行，最后停在远洲。默认静音，桥脚可单独试听。$2');
if(release34b)text=text.replace('data-cut="r34"','data-cut="r34b"')
 .replaceAll('宽河段 R3.4','宽河段 R3.4b')
 .replace('点击鸟名定位，拖动可回看。原镜头从桥脚浅滩沿水前行，最后停在远洲。','点鸟名从动作前播放，点定格查看同机位细节。')
 .replace('</style>',`#guest-marks[hidden]{display:none}#guest-marks>div{display:inline-flex;align-items:stretch}
 #guest-marks>div>button:first-child{color:#f4e7ce;border-radius:4px 0 0 4px;background:#22343a}
 #guest-marks>div>button+button{font-variant-numeric:tabular-nums;color:var(--dim);border-radius:0 4px 4px 0;margin-left:-1px}
 #guest-marks>div>button:hover{z-index:1;color:var(--gold)}</style>`);
if(release35)text=text.replace('data-cut="r34b"','data-cut="r35"')
 .replaceAll('宽河段 R3.4b','宽河段 R3.5');
if(lateJuvenile)text=text.replace('data-cut="r35"','data-cut="r35" data-study="juv-forward"')
 .replace(/<title>.*?<\/title>/,'<title>沿水 · 4:00 褐羽走姿对照</title>')
 .replace(/<header>.*?<\/header>/s,'<header><div><div class="label">沿水 / 亚成体步态</div><h1>褐羽 · 走时前倾</h1></div><p>原机位 · 11.2 秒<br>离线 · 无声动作小样</p></header>')
 .replace('<div class="player local-audio"','<div class="player"><button type="button" id="juvenile-forward-ab"></button></div><div class="player local-audio"')
 .replace(/(<p class="note" id="release-note">).*?(<\/p>)/s,'$1右岸近处的褐羽是亚成体。看 4:00 左右，留意胸和脚哪一个先走。默认修订 B，可在同一时刻切换 A；完整版与配乐不动。$2');
if(referenceJuvenile)text=text.replace('data-study="juv-forward"','data-study="juv-walk-reference"')
 .replace('沿水 · 4:00 褐羽走姿对照','沿水 · 褐羽实拍步相对照')
 .replace('褐羽 · 走时前倾','褐羽 · 踩稳，再跟上')
 .replace(/(<p class="note" id="release-note">).*?(<\/p>)/s,'$1看 4:00 左右：前脚踩实后，胸胯再跟过去。参考两条夜鹭实拍重排步子，镜头没动。可同刻切原版。$2');
if(couplingJuvenile)text=text.replace('data-study="juv-walk-reference"','data-study="juv-leg-coupling"')
 .replace('沿水 · 褐羽实拍步相对照','沿水 · 褐羽腿部连接对照')
 .replace('褐羽 · 踩稳，再跟上','褐羽 · 腹羽与腿接缝')
 .replace(/(<p class="note" id="release-note">).*?(<\/p>)/s,'$1右岸近处是褐羽。到 3:58.42 看靠镜一侧原来露出的腿根。A/B 用同一个步态；B 只改腿部接缝，不动脚印、时间和镜头。$2');
if(steadyHead)text=text.replace('data-study="juv-leg-coupling"','data-study="juv-steady-head"')
 .replace('沿水 · 褐羽腿部连接对照','沿水 · 褐羽稳头对照')
 .replace('褐羽 · 腹羽与腿接缝','褐羽 · 稳住视线')
 .replace(/(<p class="note" id="release-note">).*?(<\/p>)/s,'$1默认 B。看眼睛和喙尖，走过石沿时仍会低头。可在同一时刻切回 A，比较上版的走姿。$2');
if(shoulder)text=text.replace('data-study="juv-steady-head"','data-study="juv-shoulder"')
 .replace('沿水 · 褐羽稳头对照','沿水 · 褐羽换重对照')
 .replace('褐羽 · 稳住视线','褐羽 · 肩先送')
 .replace(/(<p class="note" id="release-note">).*?(<\/p>)/s,'$1到 3:56.19 看近岸褐羽的背线和尾巴。B 保留稳头，让胸肩先送、背线随之后两步过渡到较平；同帧可切回已认可的 A。$2');
if(gazeCarried)text=text.replace('data-study="juv-shoulder"','data-study="juv-gaze-carried"')
 .replace('沿水 · 褐羽换重对照','沿水 · 褐羽肩颈连动对照')
 .replace('褐羽 · 肩先送','褐羽 · 肩颈连动')
 .replace(/(<p class="note" id="release-note">).*?(<\/p>)/s,'$1点 3:56.19 看第一段换重。B 的头和颈跟着胸肩一起前倾，不再留在原处，也不随每步抖。A 是上次的「肩先送」。$2');
if(observation)text=text.replace('data-study="juv-gaze-carried"','data-study="juv-gaze-carried" data-observation="1"')
 .replace(/<title>.*?<\/title>/,'<title>沿水 · 同一帧，自由观察</title>')
 .replace(/<header>.*?<\/header>/s,'<header><div><div class="label">沿水 / 制作幕后 01</div><h1>同一帧，自由观察</h1></div><p>褐羽的第一步<br>11.2 秒 · 离线 3D</p></header>')
 .replace('<div id="screen"></div>','<div id="screen"><span id="observe-badge" aria-hidden="true">拖动接手</span></div>')
 .replace('</p>\n<div class="player"><button id="play">','</p>\n<div class="player observation" aria-label="镜头控制"><button type="button" id="observe-tour">▶ 三秒演示</button><button type="button" id="observe-hand" aria-pressed="false">自由观察</button><button type="button" id="observe-original">回导演镜头</button><span id="observe-status" role="status">导演镜头</span></div>\n<div class="player"><button id="play">')
 .replace(/<select id="rate".*?<\/select>/s,'<label class="rate">速度 <input id="rate" aria-label="播放速度" type="range" min="0.05" max="3" step="0.01" value="1"><output for="rate" id="rate-value">1×</output></label>')
 .replace(/<div class="player local-audio".*?<\/div>/s,'')
 .replace(/(<p class="note" id="release-note">).*?(<\/p>)/s,'$1从导演镜头走到 03:56.19，定住动作，镜头继续绕。你可以在任何一刻拖动画面接手。A / B 只换动作版本，不换视角；按「播放」可从定格继续走。$2')
 .replace('</style>',`#screen{position:relative}
 #observe-badge{position:absolute;z-index:1;bottom:12px;left:12px;padding:5px 8px;border-radius:4px;color:#e5d7bd;background:#132021e0;pointer-events:none;font-size:12px;font-variant-numeric:tabular-nums}
 canvas{touch-action:none;cursor:grab}canvas[data-dragging]{cursor:grabbing}
 button:focus-visible,canvas:focus-visible,input:focus-visible{outline:2px solid #d6bb8e;outline-offset:2px}
 .observation>button[aria-pressed="true"],#observe-tour{color:#fff3dc;border-color:#b59a74;background:#514738}
 #observe-status{color:var(--dim);font-size:12px;margin-left:auto}
 .rate{display:flex;align-items:center;gap:7px}.rate input{width:100px;min-width:0}.rate output{min-width:36px;color:var(--gold)}
 @media(max-width:660px){#observe-status{margin-left:0;width:100%}.rate{margin-top:2px}.player>output{min-width:88px}}
 </style>`);
if(swimTest)text=text.replace('沿水 · 宽河段 R3.2','沿水 · 浮游 A/B')
 .replace('夜鹭 / 宽河段精修审阅','夜鹭 / 浮游动作试演')
 .replace('<h1>沿水 · 宽河段</h1>','<h1>沿水 · 擦肩而过</h1>')
 .replace('<div class="player local-audio"','<div class="player"><button id="swim-ab" type="button"></button><button id="swim-replay" type="button">从 01:25.60 原速播放</button></div><div class="player local-audio"')
 .replace(/(<p class="note" id="release-note">).*?(<\/p>)/s,'$1留意 01:27–01:33 画面右侧。暂停后可在同一时码切换 A / B。泳姿根据文字试演，待原片核对。$2');
if(complete){
 const mix=await readFile(process.env.REACH_SOUND_MP3??'artifacts/full-river.mp3');
 const sha=createHash('sha256').update(mix).digest('hex');
 if(sha!=='59b312089917f41c9916c3e43ab6bc77674e90777e69f994bd41d1c1f962b34b')
  throw Error('Provide the reviewed 281s four-bird mix via REACH_SOUND_MP3');
 text=text.replace('data-cut="r35"','data-cut="complete"')
  .replace(/<title>.*?<\/title>/,'<title>沿水 · 夜鹭观察</title>')
  .replace(/<header>.*?<\/header>/s,'<header><div><div class="label">湿地观察 / 夜鹭</div><h1>沿水</h1></div><p>一镜到底 · 04:41<br>离线播放</p></header>')
  .replace(/<div class="player local-audio".*?<\/div>/s,`<div class="player river-sound">
 <button type="button" id="score-toggle" aria-pressed="false">静音</button><span role="status" id="score-status">河岸原声 · 随画面播放</span>
 <nav id="river-entries" aria-label="提前听声"><span>听声</span>
 <button type="button" data-sound-at="88">浅滩 · 01:28</button>
 <button type="button" data-sound-at="184">宽河 · 03:04</button>
 <button type="button" data-sound-at="257">水口 · 04:17</button></nav></div>`)
  .replace(/(<p class="note" id="release-note">).*?(<\/p>)/s,'$1点鸟名从动作前播放，点定格看细节。浅滩和水口，先闻其声，再见其形。$2')
  .replace('</style>',`.river-sound{font-size:12px;color:var(--dim);gap:10px}
 .river-sound>button{font-size:14px}#river-entries{margin-left:auto}
 #river-entries>span{color:var(--gold)}button:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
 @media(max-width:680px){#river-entries{width:100%;margin-left:0}}</style>`)
  .replace('<!-- LOCAL_BRIDGE_SOUND -->',()=>`<audio id="river-track" preload="auto" src="data:audio/mpeg;base64,${mix.toString('base64')}"></audio>`);
 if(!text.includes('id="river-track"')||text.includes('id="local-audio"')||text.includes('id="bridge-audio-asset"')
  ||!text.includes('id="score-toggle"'))throw Error('The full cut must have only one audio source.');
}
if(includeAudio){
 const path=process.env.REACH_BRIDGE_WAV??'artifacts/reach-bridge-field/bridge-field-local.wav';
 const bytes=await readFile(path);
 const hash=createHash('sha256').update(bytes).digest('hex');
 if(hash!=='af27eb0e3b25952896b7136a98cab9c80243fd8f4169ba2accfa0143bc667ca6')
  throw new Error('Unexpected audio; use the reviewed and credited 123.100–130.200 bridge excerpt.');
 text=text.replace('<!-- LOCAL_BRIDGE_SOUND -->',`<details><summary>桥脚试听的录音来源（仅此段）</summary>
 <p>岸水：Dsw4 <a href="https://commons.wikimedia.org/wiki/File:Water_on_Rocks.ogg">Water on Rocks</a>（<a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>，本片裁切、均衡、声像及淡化）；水点：Joao_Janz <a href="https://freesound.org/people/Joao_Janz/sounds/478704/">Small Water Splash 1_2</a>、qubodup <a href="https://freesound.org/people/qubodup/sounds/737233/">Small Water Splash</a>（CC0）；草石触点：LukaCafuka <a href="https://freesound.org/people/LukaCafuka/sounds/752867/">Walking on pebbles and grass</a>（CC0）。草石声是湿苇碰木的代理，未配假翅声或鸟鸣，并非现场同期声。</p></details>
 <script type="application/x-nightwatch-wave" id="bridge-audio-asset" data-from="123.100" data-until="130.200">${bytes.toString('base64')}</script>`);
}
const {outputFiles:[bundle]}=await build({entryPoints:['src/reach/previs.ts'],bundle:true,write:false,format:'iife',minify:true,legalComments:'inline',target:'es2020'});
const license=await readFile('node_modules/three/LICENSE','utf8');
const html=text.replace('<script type="module" src="/src/reach/previs.ts"></script>',()=>'<script>'+bundle.text.replace(/<\/script/gi,'<\\/script')+'</script>');
await mkdir('artifacts',{recursive:true});
const output=observation?'artifacts/夜鹭-幕后-褐羽自由观察台.html':gazeCarried?'artifacts/夜鹭-褐羽肩颈连动-11秒AB.html':shoulder?'artifacts/夜鹭-褐羽肩先送-11秒AB.html':steadyHead?'artifacts/夜鹭-褐羽稳头-11秒AB.html':couplingJuvenile?'artifacts/夜鹭-褐羽腿部接缝修复-同镜AB.html':referenceJuvenile?'artifacts/夜鹭-褐羽实拍步相-11秒对照.html':lateJuvenile?'artifacts/夜鹭-褐羽4分钟走姿-同镜AB.html':complete?'artifacts/夜鹭-沿水-完整版.html':
  release35?'artifacts/夜鹭-沿水-宽河段-R3.5候选版.html':
  release34b?'artifacts/夜鹭-沿水-宽河段-R3.4b候选版.html':
  release34?'artifacts/夜鹭-沿水-宽河段-R3.4候选版.html':
  release33?'artifacts/夜鹭-沿水-宽河段-R3.3审阅版.html':
  swimTest?'artifacts/夜鹭-沿水-浮游动作-原速AB.html':
  juvenilePass?'artifacts/夜鹭-沿水-R3.2褐羽步态审阅.html':
  integrated?'artifacts/夜鹭-沿水-宽河段-R3.2审阅版.html':
  stalkFix?'artifacts/夜鹭-沿水-宽河段-R3.2伏走修订.html':
  finish?(includeAudio?(seekFix?'artifacts/夜鹭-沿水-宽河段-R3.1审阅版.html':'artifacts/夜鹭-沿水-宽河段-R3审阅版.html'):'artifacts/夜鹭-沿水-宽河段-R3画面对照.html'):
  screening?'artifacts/夜鹭-沿水-宽河段-R2审阅版.html':'artifacts/夜鹭-宽河段-空间与接力预演.html';
await writeFile(output,html+'\n<!-- '+license+' -->');
