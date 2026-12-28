import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {publishDestination,annotateStatus,assertLedger} from './delivery.mjs';
const dir=process.argv[2];
if(!dir||!process.env.GITHUB_ACTIONS)throw Error('Publication réservée au workflow GitHub Actions.');
const file=join(dir,'delivery.json'),statusFile=join(dir,'status.json');
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const config=await read('config/live.json'), ledger=await read(file),state=await read(statusFile);
assertLedger(ledger);
const git=(...args)=>execFileSync('git',['-C',dir,...args],{stdio:['ignore','pipe','pipe']});
const initialMain=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
async function checkpoint({beforeSend=false}={}){
 if(beforeSend){
  const latest=execFileSync('git',['ls-remote','origin','refs/heads/main'],{encoding:'utf8'}).split(/\s+/)[0];
  if(latest!==initialMain)throw Error('Configuration modifiée, nouvelle collecte nécessaire.');
 }
 annotateStatus(state,ledger);
 await writeFile(file,JSON.stringify(ledger,null,2)+'\n');
 await writeFile(statusFile,JSON.stringify(state,null,2)+'\n');
 git('add','delivery.json','status.json');
 if(!git('diff','--cached','--name-only').toString().trim())return;
 git('commit','-m','Update Discord delivery journal');
 // No network send can occur until its reservation is durably pushed.
 git('push','origin','HEAD:runtime');
}
try{
 await publishDestination({config,ledger,state,destinationId:process.env.DEST_ID,secretName:process.env.SECRET_NAME,webhook:process.env.WEBHOOK_URL,checkpoint});
 console.log('Journal de diffusion mis à jour.');
}catch{console.error('Diffusion interrompue : vérifier le journal GitHub ; aucune reprise aveugle.');process.exitCode=1}
