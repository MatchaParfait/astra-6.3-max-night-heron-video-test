import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const original=(await readFile('fishing-cut-a.html','utf8')).replace('<main>','<main data-trial="a3">')
 .replaceAll('捕鱼试镜 A · 无声','捕鱼试镜 A3b · 无声')
 .replace('原版 · 点水','A2 · 已确认')
 .replace('A · 捕鱼','A3b · 早一点夹稳')
 .replace('>抬喙<','>转鱼前<');
const license=await readFile('node_modules/three/LICENSE','utf8');
const {outputFiles:[bundle]}=await build({entryPoints:['src/reach/fishing-cut-a.ts'],bundle:true,write:false,format:'iife',minify:true,legalComments:'inline',target:'es2020'});
const target='artifacts/catch-a3b';
await mkdir(target,{recursive:true});
const compiled=original.replace('<script type="module" src="/src/reach/fishing-cut-a.ts"></script>',()=>'<script>'+bundle.text.replace(/<\/script/gi,'<\\/script')+'</script>')+'\n<!-- '+license+' -->';
const path=target+'/沿水-A3b-捕鱼换夹对比-10秒.html';
await writeFile(path,compiled);
console.log(createHash('sha256').update(compiled).digest('hex'),path);
