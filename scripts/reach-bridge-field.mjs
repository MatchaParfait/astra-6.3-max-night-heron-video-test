import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const {outputFiles:[module]}=await build({absWorkingDir:process.cwd(),entryPoints:['scripts/reach-bridge-field-cues.ts'],
 bundle:true,platform:'node',format:'esm',write:false,treeShaking:true});
const {FIELD}=await import('data:text/javascript;base64,'+Buffer.from(module.text).toString('base64'));
execFileSync(process.env.PYTHON??'python',['scripts/mix-reach-bridge-field.py',...process.argv.slice(2)],
 {input:JSON.stringify(FIELD),stdio:['pipe','inherit','inherit']});
