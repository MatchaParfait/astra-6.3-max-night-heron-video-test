// Standalone private preview. No uploaded assets or third-party URLs.
import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const {outputFiles:[{text}]}=await build({
  entryPoints:['src/blockout.ts'],format:'iife',bundle:true,minify:true,
  write:false,target:'es2020',legalComments:'inline',
});
const body=await readFile('blockout.html','utf8');
const license=await readFile('node_modules/three/LICENSE','utf8');
const html=body.replace('<script type="module" src="/src/blockout.ts"></script>',
  ()=>'<script>'+text.replace(/<\/script/gi,'<\\/script')+'</script>');
await mkdir('artifacts',{recursive:true});
await writeFile('artifacts/夜鹭-河岸走位审查.html',html+'\n<!-- '+license+' -->');
