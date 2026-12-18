import {build} from 'esbuild';
import {writeFile,readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const swimTest=process.argv.includes('--swim-ab');
const juvenilePass=process.argv.includes('--juvenile-shore');
const release35=process.argv.includes('--r35');
const release34b=release35||process.argv.includes('--r34b');
const release34=release34b||process.argv.includes('--r34');
const release33=release34||process.argv.includes('--r33');
if(['--r33','--r34','--r34b','--r35'].filter(id=>process.argv.includes(id)).length>1)throw Error('Choose one version at a time.');
if(release33&&(swimTest||juvenilePass))throw new Error('Build the release and standalone comparisons separately.');
const integrated=release33||swimTest||juvenilePass||process.argv.includes('--r32');
const stalkFix=integrated||process.argv.includes('--stalk-fix');
const seekFix=stalkFix||process.argv.includes('--seek-fix');
const finish=seekFix||process.argv.includes('--finishing');
const includeAudio=finish&&!process.argv.includes('--muted');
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
if(swimTest)text=text.replace('沿水 · 宽河段 R3.2','沿水 · 浮游 A/B')
 .replace('夜鹭 / 宽河段精修审阅','夜鹭 / 浮游动作试演')
 .replace('<h1>沿水 · 宽河段</h1>','<h1>沿水 · 擦肩而过</h1>')
 .replace('<div class="player local-audio"','<div class="player"><button id="swim-ab" type="button"></button><button id="swim-replay" type="button">从 01:25.60 原速播放</button></div><div class="player local-audio"')
 .replace(/(<p class="note" id="release-note">).*?(<\/p>)/s,'$1留意 01:27–01:33 画面右侧。暂停后可在同一时码切换 A / B。泳姿根据文字试演，待原片核对。$2');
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
const output=release35?'artifacts/夜鹭-沿水-宽河段-R3.5候选版.html':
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
