import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const original=await readFile('fishing-cut-a.html','utf8');
const license=await readFile('node_modules/three/LICENSE','utf8');
const {outputFiles:[bundle]}=await build({entryPoints:['src/reach/fishing-cut-a.ts'],bundle:true,write:false,format:'iife',minify:true,legalComments:'inline',target:'es2020'});
const target='artifacts/catch-a';
await mkdir(target,{recursive:true});
const compiled=original.replace('<script type="module" src="/src/reach/fishing-cut-a.ts"></script>',()=>'<script>'+bundle.text.replace(/<\/script/gi,'<\\/script')+'</script>')+'\n<!-- '+license+' -->';
const path=target+'/沿水-A-浅滩捕鱼-同镜10秒.html';
await writeFile(path,compiled);
console.log(createHash('sha256').update(compiled).digest('hex'),path);
