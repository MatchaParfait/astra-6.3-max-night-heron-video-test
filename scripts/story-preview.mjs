// Assemble a zero-network interactive scene; never render a video here.
import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
const options=process.argv.slice(2);
const hasAudio=options.indexOf('--audio');
const audio=hasAudio===-1?null:resolve(options[hasAudio+1]);
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const {outputFiles:[{text}]}=await build({
  entryPoints:['src/story-edit.ts'],format:'iife',bundle:true,minify:true,
  write:false,target:'es2020',legalComments:'inline',
});
const credits=audio?(await readFile('docs/SOUND-CREDITS.md','utf8'))
  .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'):'';
const body=(await readFile('story-edit.html','utf8')).replace(
  '<p id="notice" role="status"></p>',
  '<p id="notice" role="status"></p>'+(credits?
    '<details id="credits"><summary>录音来源与署名</summary><pre>'+credits+'</pre></details>':''));

const license=await readFile('node_modules/three/LICENSE','utf8');
const types={'.mp3':'audio/mpeg','.m4a':'audio/mp4','.ogg':'audio/ogg','.wav':'audio/wav'};
const type=audio?types[extname(audio).toLowerCase()]:undefined;
if(audio&&!type)throw new Error('Use an MP3, AAC/M4A, Ogg or WAV sound mix');
const track=audio?'<audio id="story-audio" preload="auto" src="data:'+type+';base64,'+
 ((await readFile(audio)).toString('base64'))+'"></audio>':'';
const html=body.replace('<script type="module" src="/src/story-edit.ts"></script>',
  ()=>track+'<script>'+text.replace(/<\/script/gi,'<\\/script')+'</script>');
await mkdir('artifacts',{recursive:true});
await writeFile('artifacts/夜鹭-104秒细节版-离线预览.html',html+'\n<!-- '+license+' -->');
