// Run from any directory. The resulting review is self-contained and makes no requests.
import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const entry='src/review-great-egret.ts';
const out=await build({entryPoints:[entry],format:'iife',bundle:true,minify:true,write:false,target:'es2020',legalComments:'inline'});
const code=out.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const base=await readFile('great-egret.html','utf-8');
const license=await readFile('node_modules/three/LICENSE','utf-8');
const doc=base.replace('<script type="module" src="/'+entry+'"></script>',()=>'<script>'+code+'</script>\n<!-- '+license+' -->');
if(doc===base)throw new Error('The Great Egret entry point was not found.');
await mkdir('artifacts',{recursive:true});
const target='artifacts/沿水-大白鹭-伸颈观察.html';
await writeFile(target,doc);
console.log(target, Buffer.byteLength(doc),createHash('sha256').update(doc).digest('hex'));
