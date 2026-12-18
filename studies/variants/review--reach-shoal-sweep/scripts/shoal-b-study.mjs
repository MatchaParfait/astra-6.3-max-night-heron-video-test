import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const original=await readFile('shoal-b-study.html','utf8');
const license=await readFile('node_modules/three/LICENSE','utf8');
const {outputFiles:[bundle]}=await build({entryPoints:['src/reach/shoal-b-study.ts'],bundle:true,write:false,format:'iife',minify:true,legalComments:'inline',target:'es2020'});
const target='artifacts';
await mkdir(target,{recursive:true});
const compiled=original.replace('<script type="module" src="/src/reach/shoal-b-study.ts"></script>',()=>'<script>'+bundle.text.replace(/<\/script/gi,'<\\/script')+'</script>')+'\n<!-- '+license+' -->';
const path=target+'/沿水-B-褐羽喙下探水-10秒同镜对照.html';
await writeFile(path,compiled);
console.log(createHash('sha256').update(compiled).digest('hex'),path);
