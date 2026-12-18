import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const original=await readFile('shoal-macro.html','utf8');
const license=await readFile('node_modules/three/LICENSE','utf8');
const {outputFiles:[bundle]}=await build({entryPoints:['src/reach/shoal-macro.ts'],
 bundle:true,write:false,format:'iife',minify:true,legalComments:'inline',target:'es2020'});
const out='artifacts/shoal-macro';
await mkdir(out,{recursive:true});
const html=original.replace('<script type="module" src="/src/reach/shoal-macro.ts"></script>',
 ()=>'<script>'+bundle.text.replace(/<\/script/gi,'<\\/script>')+'</script>')+'\n<!-- '+license+' -->';
if(html===original)throw Error('Offline entry was not bundled.');
const path=out+'/沿水-水珠子弹时间-12秒AB.html';
await writeFile(path,html);
console.log(createHash('sha256').update(html).digest('hex'),path);
