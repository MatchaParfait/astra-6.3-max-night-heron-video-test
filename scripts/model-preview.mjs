// Bundle the preview as a single private local document: no external requests.
import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const out=await build({entryPoints:['src/review-plumage.ts'],format:'iife',bundle:true,minify:true,write:false,target:'es2020',legalComments:'inline'});
const text=out.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const base=await readFile('plumage.html','utf-8');
const license=await readFile('node_modules/three/LICENSE','utf-8');
const doc=base.replace('<script type="module" src="/src/review-plumage.ts"></script>',()=>'<script>'+text+'</script>');
await mkdir('artifacts',{recursive:true});
await writeFile('artifacts/夜鹭-自然版三维审查.html',doc+"\n<!-- "+license+" -->");
