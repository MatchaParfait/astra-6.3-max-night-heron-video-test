import {build} from 'esbuild';
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname} from 'node:path';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const dry=process.argv.includes('--dry');
const out=process.argv.slice(2).find(a=>!a.startsWith('--'))??(dry?'artifacts/沿水-湿地漫游-单文件.html':'artifacts/沿水-导演完整版与湿地漫游-离线.html');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const input=await readFile('wetland-explorer.html','utf8');
const {outputFiles:[bundle]}=await build({entryPoints:['src/reach/explorer/main.ts'],bundle:true,write:false,format:'iife',minify:true,legalComments:'inline',target:'es2020'});
const license=await readFile('node_modules/three/LICENSE','utf8');
let html=input.replace('<script type="module" src="/src/reach/explorer/main.ts"></script>',()=>'<script>'+bundle.text.replace(/<\/script/gi,'<\\/script')+'</script>')+'\n<!-- '+license+' -->';
if(!dry){
 const [score,report,credits,guide]=await Promise.all([
  readFile('artifacts/沿水-导演轨-非商业.mp3'),readFile('artifacts/导演声场映射.qa.json','utf8').then(JSON.parse),
  readFile('artifacts/沿水-声场署名与许可-非商业.txt'),readFile('scripts/export-wetland-film.py'),
 ]);
 if(report.score_sha!==hash(score)||report.credits_sha!==hash(credits)||Math.abs(report.runtime-287.6665375)>1e-7)
  throw Error('Expected precisely mapped V3 and attribution text');
 html=html.replace('<!-- INLINE_DIRECTOR_SCORE -->',
  ()=>`<audio id="river-track" preload="auto" data-sha256="${hash(score)}" src="data:audio/mpeg;base64,${score.toString('base64')}"></audio>`)
 .replace('id="export-guide"',()=>`id="export-guide" href="data:application/octet-stream;base64,${guide.toString('base64')}"`)
 .replace('id="credits-link"',()=>`id="credits-link" href="data:text/plain;charset=utf-8;base64,${credits.toString('base64')}"`);
}else html=html.replace('id="export-guide"','id="export-guide" hidden').replace('id="credits-link"','id="credits-link" hidden');
if(/<(?:link|script|iframe|audio|video|img)\b[^>]*(?:src|href)=["']https?:/i.test(html))throw Error('Unexpected external dependency.');
if(Buffer.byteLength(html)>=20*1024*1024)throw Error('Single-file upload size limit.');
await mkdir(dirname(out),{recursive:true});
await writeFile(out,html);
console.log(JSON.stringify({path:out,bytes:Buffer.byteLength(html),sha256:hash(html),audio:!dry}));
