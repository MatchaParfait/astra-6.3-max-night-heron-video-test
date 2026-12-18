import {build} from 'esbuild';
import {writeFile,readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const entry='src/reach/shelduck-review.ts';
const {outputFiles:[bundle]}=await build({entryPoints:[entry],bundle:true,write:false,
  format:'iife',target:'es2020',minify:true,legalComments:'inline'});
const html=await readFile('shelduck-review.html','utf8');
const license=await readFile('node_modules/three/LICENSE','utf8');
const source=html.replace('<script type="module" src="/'+entry+'"></script>',
  ()=>'<script>'+bundle.text.replace(/<\/script/gi,'<\\/script')+'</script>')+'\n<!-- '+license+' -->';
if(source.includes('type="module"'))throw Error('Entry point must be inlined');
await mkdir('artifacts',{recursive:true});
const output='artifacts/沿水-赤麻鸭过河-独立小样.html';
await writeFile(output,source);
console.log(output,Buffer.byteLength(source),createHash('sha256').update(source).digest('hex'));
