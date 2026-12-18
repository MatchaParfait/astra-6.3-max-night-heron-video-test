import {build} from 'esbuild';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));

const source=await readFile('adult-action-review.html','utf8');
const {outputFiles:[bundle]}=await build({entryPoints:['src/feature/review-adult-action.ts'],
  format:'iife',bundle:true,write:false,minify:true,target:'es2020',legalComments:'inline'});
const license=await readFile('node_modules/three/LICENSE','utf8');
const html=source.replace('<script type="module" src="/src/feature/review-adult-action.ts"></script>',
  ()=>'<script>'+bundle.text.replace(/<\/script/gi,'<\\/script')+'</script>');
await mkdir('artifacts',{recursive:true});
await writeFile('artifacts/夜鹭-伏走与骤舞-离线动作小样.html',html+'\n<!-- '+license+' -->');
