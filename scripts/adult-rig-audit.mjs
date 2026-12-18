import {build} from 'esbuild';
import {writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const out=await build({entryPoints:['src/adult-rig-audit.ts'],bundle:true,write:false,format:'iife',target:'es2020'});
await mkdir('artifacts',{recursive:true});
await writeFile('artifacts/adult-rig-audit.html','<meta charset="utf-8"><script>'+out.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'<\/script>');
