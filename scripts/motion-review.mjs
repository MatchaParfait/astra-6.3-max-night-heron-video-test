// Standalone private preview. No uploaded assets or third-party URLs.
import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const {outputFiles:[{text}]}=await build({
  entryPoints:['src/motion-review.ts'],format:'iife',bundle:true,minify:true,
  write:false,target:'es2020',legalComments:'inline',
});
const film=process.argv.includes('--film');
const review=await readFile('motion-review.html','utf8');
const body=film?review.replace('<html lang="zh-CN">','<html lang="zh-CN" data-view="film">')
  .replaceAll('合场动作审查','59 秒离线预览').replace('03 / MOTION REVIEW','59 s / OFFLINE PREVIEW'):review;
const license=await readFile('node_modules/three/LICENSE','utf8');
const html=body.replace('<script type="module" src="/src/motion-review.ts"></script>',
  ()=>'<script>'+text.replace(/<\/script/gi,'<\\/script')+'</script>');
await mkdir('artifacts',{recursive:true});
await writeFile(film?'artifacts/夜鹭-59秒离线预览.html':'artifacts/夜鹭-合场动作审查.html',html+'\n<!-- '+license+' -->');
