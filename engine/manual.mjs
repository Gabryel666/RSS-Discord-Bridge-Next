import {readFile,writeFile,appendFile} from 'node:fs/promises';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {articleKey,validate,articleBlocked,sourceExcluded} from './core.mjs';
import {assertLedger,deliveryId,annotateStatus} from './delivery.mjs';
import {webhookUrl,sendArticle} from './discord.mjs';

export function manualTarget(config,state,{sourceId,key,destinationId,requestId}){
 if(validate(config).length||!state||!Array.isArray(state.articles))throw Error('Configuration ou journal invalide.');
 if(!/^[a-f0-9-]{36}$/i.test(requestId||''))throw Error('Demande invalide.');
 const article=state.articles.find(a=>a.sourceId===sourceId&&a.key===key&&articleKey(sourceId,a)===key);
 const source=config.sources.find(s=>s.id===sourceId);
 const dest=config.destinations.find(d=>d.id===destinationId&&d.enabled!==false);
 if(!article||!source||!dest)throw Error('Article ou salon indisponible.');
 if(articleBlocked(config,key)||sourceExcluded(source,article))throw Error('Publication bloquée par vos réglages.');
 const rule=config.rules.find(r=>r.enabled!==false&&r.destinationId===dest.id&&(r.sourceIds.includes(source.id)||source.collectionIds.some(id=>r.collectionIds.includes(id))));
 if(!rule)throw Error('Ce salon n’est pas affecté à ce flux.');
 const collection=config.collections.find(c=>source.collectionIds.includes(c.id)&&rule.collectionIds.includes(c.id))||config.collections.find(c=>source.collectionIds.includes(c.id));
 return {article,dest,source,style:collection?.style||{}};
}
export async function manualSend({config,state,ledger,input,secretName,webhook,checkpoint,imageLoader,imageLookup,send=fetch,now=()=>Date.now()}){
 assertLedger(ledger);
 const {article,dest,source,style}=manualTarget(config,state,input);
 if(secretName!==dest.secretName)throw Error('Secret du salon incorrect.');
 let url;try{url=webhookUrl(webhook);url.searchParams.set('wait','true');}catch{}
 const history=article.manualDeliveries||=[];
 if(history.some(e=>e.requestId===input.requestId))throw Error('Demande déjà exécutée. Vérifiez Discord.');
 const entry={requestId:input.requestId,destinationId:dest.id,status:'sending',updatedAt:new Date(now()).toISOString()};
 article.manualDeliveries=[...history,entry].slice(-20);
 if(!url){entry.status='failed';entry.reason='Lien Discord absent ou invalide.';await checkpoint({beforeSend:true});return entry;}
 const auto=ledger.entries[deliveryId(article.key,dest.id)];
 const previous=auto&&['pending','retry'].includes(auto.status)?structuredClone(auto):null;
 if(previous){auto.status='sending';auto.reason='Envoi manuel réservé.';auto.updatedAt=entry.updatedAt;}
 await checkpoint({beforeSend:true});
 let response;
 try{const result=await sendArticle({send,url,article,style,source,imageLoader,imageLookup});response=result.response;entry.imageDelivery=result.imageDelivery;}catch{}
 entry.status=response?.ok?'sent':!response||response.status===408||response.status>=500?'uncertain':'failed';
 entry.reason=entry.status==='sent'?'Article envoyé manuellement.':entry.status==='uncertain'?'Réponse inconnue, vérifiez Discord avant de renvoyer.':'Discord a refusé le message (HTTP '+response.status+').';
 entry.updatedAt=new Date(now()).toISOString();
 if(previous){
  if(entry.status==='failed')Object.assign(auto,previous);
  else{auto.status=entry.status;auto.imageDelivery=entry.imageDelivery;auto.reason=entry.reason;auto.updatedAt=entry.updatedAt;delete auto.article;}
 }
 await checkpoint();
 return entry;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  if(!process.env.GITHUB_ACTIONS)throw Error('Envoi réservé au workflow GitHub Actions.');
  const dir=process.argv[2];if(!dir)throw Error('Journal absent.');
  const read=async p=>JSON.parse(await readFile(p,'utf8'));
  const config=await read('config/live.json'),state=await read(join(dir,'status.json')),ledger=await read(join(dir,'delivery.json'));
  const input={sourceId:process.env.SOURCE_ID,key:process.env.ARTICLE_KEY,destinationId:process.env.DEST_ID,requestId:process.env.REQUEST_ID};
  const target=manualTarget(config,state,input);
  if(process.argv.includes('--prepare')){
   await appendFile(process.env.GITHUB_OUTPUT,'secret_name='+target.dest.secretName+'\n');
  }else{
   const git=(...args)=>execFileSync('git',['-C',dir,...args],{stdio:['ignore','pipe','pipe']});
   const initialMain=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
   const checkpoint=async({beforeSend=false}={})=>{
    if(beforeSend&&execFileSync('git',['ls-remote','origin','refs/heads/main'],{encoding:'utf8'}).split(/\s+/)[0]!==initialMain)throw Error('Configuration modifiée. Relancez depuis l’application.');
    annotateStatus(state,ledger);
    await writeFile(join(dir,'delivery.json'),JSON.stringify(ledger,null,2)+'\n');
    await writeFile(join(dir,'status.json'),JSON.stringify(state,null,2)+'\n');
    git('add','delivery.json','status.json');git('commit','-m','Update manual Discord delivery journal');git('push','origin','HEAD:runtime');
   };
   const result=await manualSend({config,state,ledger,input,secretName:process.env.SECRET_NAME,webhook:process.env.WEBHOOK_URL,checkpoint});
   console.log(result.reason);if(result.status!=='sent')process.exitCode=1;
  }
 }catch{console.error('Envoi manuel interrompu : vérifiez la configuration ou le journal avant de renvoyer.');process.exitCode=1;}
}
