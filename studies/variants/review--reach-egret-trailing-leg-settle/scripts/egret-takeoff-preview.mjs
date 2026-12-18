/** Single-file, muted geometry review on the delivered camera. */
import {build} from 'esbuild';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const trail=process.argv.includes('--trail-compare');
const ventral=trail||process.argv.includes('--ventral-compare');
const clearance=ventral||process.argv.includes('--leg-compare');
const title=trail?'大白鹭起飞 · 逐渐伸腿':ventral?'大白鹭起飞 · 腹尾接腿':clearance?'大白鹭起飞 · 腿翼修复':'白鹭离水';
const shell=await readFile('reach-previs.html','utf8');
const {outputFiles:[js]}=await build({entryPoints:['src/reach/previs.ts'],bundle:true,write:false,format:'iife',minify:true,legalComments:'inline',target:'es2020'});
const license=await readFile('node_modules/three/LICENSE','utf8');
const page=shell.replace('data-release="spatial"',`data-release="screening" data-cut="${trail?'egret-trail-compare':ventral?'egret-ventral-compare':clearance?'egret-leg-compare':'egret-takeoff'}"`)
 .replace(/<title>.*?<\/title>/,`<title>沿水 · ${title}</title>`)
 .replace(/<header>.*?<\/header>/s,`<header><div><div class="label">沿水 / 片尾对照</div><h1>${title}</h1></div><p>原机位 · 04:33–04:41<br>断网可看 · 无声对照</p></header>`)
 .replace(/<div class="player local-audio".*?<\/div>/s,`<nav id="outlet-compare" aria-label="同一时刻对照">
 <button type="button" id="outlet-option" aria-pressed="true">${clearance?"B · 修正后":"B · 起飞"}（切 A）</button>
 <button type="button" id="outlet-again">从 04:33 ${clearance?"原速回播":"播放"}</button>
 <button type="button" id="outlet-mark">${clearance?'04:41.00 末帧':'04:39.24 定格'}</button>
 ${ventral?'<button type="button" id="outlet-kick">04:40.42 对照帧</button>':clearance?'<button type="button" id="outlet-kick">04:39.24 刚离水</button>':''}</nav>`)
 .replace(/<p class="note" id="release-note">.*?<\/p>/s,'<p class="note" id="outlet-note"></p>')
 .replace('<nav id="chapters" aria-label="观察点"></nav>','')
 .replace('<!-- LOCAL_BRIDGE_SOUND -->','')
 .replace('<script type="module" src="/src/reach/previs.ts"></script>',()=>'<script>'+js.text.replace(/<\/script/gi,'<\\/script')+'</script>');
await mkdir('artifacts',{recursive:true});
await writeFile('artifacts/'+(trail?'沿水-大白鹭渐伸拖腿-8秒原机位AB.html':ventral?'沿水-大白鹭离水腹尾修复-8秒原机位AB.html':clearance?'沿水-大白鹭起飞腿翼修复-8秒原机位AB.html':'沿水-大白鹭浅水起飞-8秒原机位AB.html'),page+'\n<!-- '+license+' -->');
