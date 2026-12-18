import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const original=await readFile('alternate-shoal.html','utf8');
const license=await readFile('node_modules/three/LICENSE','utf8');
const {outputFiles:[bundle]}=await build({entryPoints:['src/reach/alternate-shoal.ts'],
 bundle:true,write:false,format:'iife',minify:true,legalComments:'inline',target:'es2020'});
const out='artifacts/alternate-shoal';
await mkdir(out,{recursive:true});
const html=original.replace('<script type="module" src="/src/reach/alternate-shoal.ts"></script>',
 ()=>'<script>'+bundle.text.replace(/<\/script/gi,'<\\/script>')+'</script>')+'\n<!-- '+license+' -->';
if(html===original)throw Error('Offline entry was not bundled.');
const path=out+'/沿水-掠水衔银-12秒AB.html';
await writeFile(path,html);
console.log(createHash('sha256').update(html).digest('hex'),path);
