import {readFile,writeFile,rename,mkdir} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {collect,emptyState} from './collector.mjs';
import {collectionRequest} from './collection-request.mjs';
import {enqueue,emptyDelivery,assertLedger,annotateStatus,destinationMatrix} from './delivery.mjs';
const configPath=process.argv[2]||'config/live.json',statePath=process.argv[3]||'runtime/status.local.json';
const config=JSON.parse(await readFile(configPath,'utf8'));
const durable=process.argv.includes('--delivery');
const ledgerPath=join(dirname(statePath),'delivery.json');
async function load(path,fallback){try{return JSON.parse(await readFile(path,'utf8'))}catch(e){if(e.code==='ENOENT')return fallback;throw e}}
async function save(path,data){await mkdir(dirname(path),{recursive:true});await writeFile(path+'.tmp',JSON.stringify(data,null,2)+'\n');await rename(path+'.tmp',path)}
const previous=await load(statePath,emptyState()),ledger=durable?await load(ledgerPath,emptyDelivery()):emptyDelivery();
assertLedger(ledger);
const request=collectionRequest({event:process.env.GITHUB_EVENT_NAME||'',forceInput:process.env.FORCE_COLLECTION,sourceInput:process.env.COLLECTION_SOURCE_ID,args:process.argv.slice(4)});
const state=await collect(config,previous,{...request,onArticle:a=>{if(durable)enqueue(config,ledger,a)}});
if(durable){annotateStatus(state,ledger);await save(ledgerPath,ledger)}
await save(statePath,state);
if(durable&&process.env.GITHUB_OUTPUT){
 const matrix=destinationMatrix(config,ledger);
 const {appendFile}=await import('node:fs/promises');
 await appendFile(process.env.GITHUB_OUTPUT,'destinations='+JSON.stringify(matrix)+'\n'+'has_destinations='+String(matrix.length>0)+'\n');
}
console.log(JSON.stringify(state.summary));
