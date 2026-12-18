import {build} from 'esbuild';
import {writeFile,readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const screening=process.argv.includes('--screening');
let text=await readFile('reach-previs.html','utf8');
if(screening)text=text.replace('data-release="spatial"','data-release="screening"')
 .replace('沿水 · 宽河段空间小样','沿水 · 宽河段审阅版')
 .replace('夜鹭 / 空间与接力预演','夜鹭 / 宽河段审阅版')
 .replace(/(<p class="note" id="release-note">).*?(<\/p>)/s,'$1可直接拖动进度，也可设为 3×。52 秒褐羽初见，82 秒宽水弯，2:04 桥岛慢放，3:30 成鸟伏走，4:16 原速短舞。当前为无声审阅版。$2');
const {outputFiles:[bundle]}=await build({entryPoints:['src/reach/previs.ts'],bundle:true,write:false,format:'iife',minify:true,legalComments:'inline',target:'es2020'});
const license=await readFile('node_modules/three/LICENSE','utf8');
const html=text.replace('<script type="module" src="/src/reach/previs.ts"></script>',()=>'<script>'+bundle.text.replace(/<\/script/gi,'<\\/script')+'</script>');
await mkdir('artifacts',{recursive:true});
await writeFile(screening?'artifacts/夜鹭-沿水-宽河段-R2审阅版.html':'artifacts/夜鹭-宽河段-空间与接力预演.html',html+'\n<!-- '+license+' -->');
