/** CPU geometry audit. No GPU, no downsampled collision proxies, no runtime hooks. */
import {buildSync} from 'esbuild';
import {mkdirSync,writeFileSync,unlinkSync} from 'node:fs';
mkdirSync('artifacts',{recursive:true});
const out='artifacts/.egret-flight-mesh.mjs';
writeFileSync(out,buildSync({entryPoints:['scripts/egret-flight-mesh.ts'],platform:'node',format:'esm',bundle:true,write:false}).outputFiles[0].text);
try{await import('../'+out);}finally{unlinkSync(out);}
