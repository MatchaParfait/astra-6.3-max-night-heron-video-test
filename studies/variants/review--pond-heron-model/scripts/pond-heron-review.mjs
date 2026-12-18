import {build} from 'esbuild';
import {writeFile,readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const entry='src/pond-heron-review.ts';
const files=(await build({entryPoints:[entry],bundle:true,write:false,
  format:'iife',target:'es2020',minify:true,legalComments:'inline'})).outputFiles;
const [html,license]=await Promise.all([readFile('pond-heron-review.html','utf8'),readFile('node_modules/three/LICENSE','utf8')]);
const tag='<script type="module" src="/'+entry+'"></script>';
if(!html.includes(tag))throw Error('Missing offline entry marker');
const source=html.replace(tag,()=>'<script>'+files[0].text.replace(/<\/script/gi,'<\\/script')+'</script>')+
  '\n<!-- '+license+' -->';
const path='artifacts/沿水-池鹭头形-旧新对照.html';
await mkdir('artifacts',{recursive:true});
await writeFile(path,source);
console.log(path,Buffer.byteLength(source),createHash('sha256').update(source).digest('hex'));
