import {readFile,writeFile,rename,mkdir} from 'node:fs/promises';
import {dirname} from 'node:path';
import {collect,emptyState} from './collector.mjs';
const configPath=process.argv[2]||'config/live.json',statePath=process.argv[3]||'runtime/status.local.json';
const config=JSON.parse(await readFile(configPath,'utf8'));
let previous;
try{previous=JSON.parse(await readFile(statePath,'utf8'))}catch(e){if(e.code==='ENOENT')previous=emptyState();else throw e}
const state=await collect(config,previous,{force:process.argv.includes('--force')});
await mkdir(dirname(statePath),{recursive:true});
await writeFile(statePath+'.tmp',JSON.stringify(state,null,2)+'\n');
await rename(statePath+'.tmp',statePath);
console.log(JSON.stringify(state.summary));
