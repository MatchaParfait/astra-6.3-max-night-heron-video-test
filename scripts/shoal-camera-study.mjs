import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const safe=process.argv.includes('--safe');
if(safe){
 const physics=await readFile('src/reach/shoal-catch-a.ts','utf8');
 if(!physics.includes('mouthSafe'))throw Error('Use the verified catch source before producing the final camera study.');
}
const original=(await readFile('shoal-camera-study.html','utf8'))
 .replace('<main>',safe?'<main data-trial="safe">':'<main data-trial="composition">')
 .replace('沿水　/　贴水捕鱼 · 运镜试镜',safe?'沿水　/　运镜对照 · 无声':'沿水　/　构图内测 · 暂用 A3b');
const license=await readFile('node_modules/three/LICENSE','utf8');
const {outputFiles:[bundle]}=await build({entryPoints:['src/reach/shoal-camera-study.ts'],
 bundle:true,write:false,format:'iife',minify:true,legalComments:'inline',target:'es2020'});
const out='artifacts/shoal-camera';
await mkdir(out,{recursive:true});
const html=original.replace('<script type="module" src="/src/reach/shoal-camera-study.ts"></script>',
 ()=>'<script>'+bundle.text.replace(/<\/script/gi,'<\\/script>')+'</script>')+'\n<!-- '+license+' -->';
const path=out+(safe?'/沿水-贴水捕鱼-运镜AB-10秒.html':'/构图占位-不交付-A3b.html');
await writeFile(path,html);
console.log(createHash('sha256').update(html).digest('hex'),path);
