/** Single-file, muted geometry review on the delivered camera. */
import {build} from 'esbuild';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const shell=await readFile('reach-previs.html','utf8');
const {outputFiles:[js]}=await build({entryPoints:['src/reach/previs.ts'],bundle:true,write:false,format:'iife',minify:true,legalComments:'inline',target:'es2020'});
const license=await readFile('node_modules/three/LICENSE','utf8');
const page=shell.replace('data-release="spatial"','data-release="screening" data-cut="egret-takeoff"')
 .replace(/<title>.*?<\/title>/,'<title>沿水 · 白鹭离水</title>')
 .replace(/<header>.*?<\/header>/s,'<header><div><div class="label">沿水 / 片尾对照</div><h1>白鹭离水</h1></div><p>原机位 · 04:33–04:41<br>断网可看 · 无声对照</p></header>')
 .replace(/<div class="player local-audio".*?<\/div>/s,`<nav id="outlet-compare" aria-label="同一时刻对照">
 <button type="button" id="outlet-option" aria-pressed="true">B · 起飞（切 A）</button>
 <button type="button" id="outlet-again">从 04:33 播放</button>
 <button type="button" id="outlet-mark">04:39.24 定格</button></nav>`)
 .replace(/<p class="note" id="release-note">.*?<\/p>/s,'<p class="note" id="outlet-note"></p>')
 .replace('<nav id="chapters" aria-label="观察点"></nav>','')
 .replace('<!-- LOCAL_BRIDGE_SOUND -->','')
 .replace('<script type="module" src="/src/reach/previs.ts"></script>',()=>'<script>'+js.text.replace(/<\/script/gi,'<\\/script')+'</script>');
await mkdir('artifacts',{recursive:true});
await writeFile('artifacts/沿水-大白鹭浅水起飞-8秒原机位AB.html',page+'\n<!-- '+license+' -->');
