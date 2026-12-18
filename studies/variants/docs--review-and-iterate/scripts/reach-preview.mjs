import {build} from 'esbuild';
import {writeFile,readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const integrated=process.argv.includes('--r32');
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
if(finish)text=text.replace('沿水 · 宽河段审阅版',stalkFix?'沿水 · 宽河段 R3.2':seekFix?'沿水 · 宽河段 R3.1':'沿水 · 宽河段 R3')
 .replace('夜鹭 / 宽河段审阅版','夜鹭 / 宽河段精修审阅')
 .replace('断网可看 · 无声','断网可看 · 默认静音')
 .replace('当前为无声审阅版。',includeAudio?'默认静音；可单独打开桥脚局部试听。':'此对照包不含桥脚试听音频。');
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
const output=integrated?'artifacts/夜鹭-沿水-宽河段-R3.2审阅版.html':
  stalkFix?'artifacts/夜鹭-沿水-宽河段-R3.2伏走修订.html':
  finish?(includeAudio?(seekFix?'artifacts/夜鹭-沿水-宽河段-R3.1审阅版.html':'artifacts/夜鹭-沿水-宽河段-R3审阅版.html'):'artifacts/夜鹭-沿水-宽河段-R3画面对照.html'):
  screening?'artifacts/夜鹭-沿水-宽河段-R2审阅版.html':'artifacts/夜鹭-宽河段-空间与接力预演.html';
await writeFile(output,html+'\n<!-- '+license+' -->');
