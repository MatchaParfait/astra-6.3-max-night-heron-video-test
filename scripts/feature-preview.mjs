import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const source=await readFile('feature-previs.html','utf8');
const {outputFiles:[bundle]}=await build({entryPoints:['src/feature/previs.ts'],format:'iife',bundle:true,write:false,minify:true,target:'es2020',legalComments:'inline'});
const license=await readFile('node_modules/three/LICENSE','utf8');
const html=source.replace('<script type="module" src="/src/feature/previs.ts"></script>',
 ()=>'<script>'+bundle.text.replace(/<\/script/gi,'<\\/script')+'</script>');
await mkdir('artifacts',{recursive:true});
const suffix=process.argv.includes('--cleanup')?'R1c':process.argv.includes('--repair')?'R1b':'R1';
const content=html.replaceAll('整合 R1','整合 '+suffix);
await writeFile('artifacts/夜鹭-沿水-高画质整合-'+suffix+'.html',content+'\n<!-- '+license+' -->');
