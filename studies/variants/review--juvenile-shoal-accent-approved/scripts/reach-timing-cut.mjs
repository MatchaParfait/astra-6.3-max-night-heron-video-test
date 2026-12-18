import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const original=await readFile('timing-cut.html','utf8');
const license=await readFile('node_modules/three/LICENSE','utf8');
const {outputFiles:[bundle]}=await build({entryPoints:['src/reach/timing-cut.ts'],bundle:true,write:false,format:'iife',minify:true,legalComments:'inline',target:'es2020'});
const target='artifacts/timing-pass';
await mkdir(target,{recursive:true});
const compiled=original.replace('<script type="module" src="/src/reach/timing-cut.ts"></script>',()=>'<script>'+bundle.text.replace(/<\/script/gi,'<\\/script')+'</script>')+'\n<!-- '+license+' -->';
const path=target+'/沿水-褐羽浅滩一点-7.6秒同镜对照.html';
await writeFile(path,compiled);
console.log(createHash('sha256').update(compiled).digest('hex'),path);
