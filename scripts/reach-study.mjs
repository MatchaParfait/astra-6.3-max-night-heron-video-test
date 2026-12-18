import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const [data]=(await build({entryPoints:['src/reach/study.ts'],bundle:true,write:false,
  format:'iife',target:'es2020',minify:true,legalComments:'inline'})).outputFiles;
const source=await readFile('reach-study.html','utf8');
const output=resolve(process.argv[2]??'expanded-reach-study.html');
const page=source.replace('<script type="module" src="/src/reach/study.ts"></script>',
  ()=>'<script>'+data.text.replace(/<\/script/gi,'<\\/script')+'</script>');
await writeFile(output,page);
console.log(output);
