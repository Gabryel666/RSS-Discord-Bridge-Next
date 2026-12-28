import {createHash} from 'node:crypto';
import {articleKey, plan, validate, articleBlocked, sourceExcluded} from './core.mjs';
import {webhookUrl, sendArticle} from './discord.mjs';

export const emptyDelivery = () => ({schemaVersion:1, entries:{}});
export const deliveryId = (key,destId) => createHash('sha256').update(JSON.stringify([key,destId])).digest('hex');
export function assertLedger(ledger) {
 if(ledger?.schemaVersion!==1||!ledger.entries||Array.isArray(ledger.entries)||typeof ledger.entries!=='object')throw Error('Journal de diffusion incompatible.');
}
function activeSince(config){
 if(config.settings?.publishEnabled!==true)return null;
 const n=Date.parse(config.settings.publishSince);return Number.isFinite(n)?n:null;
}
function route(config, article, destId){
 if(articleBlocked(config,articleKey(article.sourceId,article))||sourceExcluded(config.sources.find(s=>s.id===article.sourceId),article))return null;
 const since=activeSince(config);
 if(since===null||article.baseline||Date.parse(article.observedAt)<since)return null;
 if(article.publishedAt&&Date.parse(article.publishedAt)<since)return null;
 const found=plan(config,{[article.sourceId]:[article]}).find(r=>r.destinationId===destId&&r.mode==='auto'&&r.status==='preview'
 &&(!config.rules.find(rule=>rule.id===r.ruleId)?.publishSince||Date.parse(article.observedAt)>=Date.parse(config.rules.find(rule=>rule.id===r.ruleId).publishSince)));
 if(!found)return null;
 const source=config.sources.find(s=>s.id===article.sourceId), rule=config.rules.find(r=>r.id===found.ruleId);
 const collection=config.collections.find(c=>source.collectionIds.includes(c.id)&&rule.collectionIds.includes(c.id))||config.collections.find(c=>source.collectionIds.includes(c.id));
 return {found,source,style:collection?.style||{}};
}
export function enqueue(config,ledger,article){
 assertLedger(ledger);
 const key=articleKey(article.sourceId,article);
 if(!key)return;
 for(const d of config.destinations){
  if(!route(config,article,d.id))continue;
  const id=deliveryId(key,d.id);
  if(!Object.hasOwn(ledger.entries,id))ledger.entries[id]={destinationId:d.id,articleKey:key,article,status:'pending',attempts:0};
 }
}
export function destinationMatrix(config,ledger){
 assertLedger(ledger);
 if(activeSince(config)===null)return [];
 return config.destinations.filter(d=>d.enabled!==false&&Object.values(ledger.entries).some(e=>e.destinationId===d.id&&['pending','sending','retry'].includes(e.status))).map(d=>({id:d.id,secret:d.secretName}));
}
function setStatus(entry,status,reason,now){
 entry.status=status;entry.reason=reason;entry.updatedAt=new Date(now).toISOString();
 if(['sent','cancelled','uncertain','failed'].includes(status))delete entry.article;
}
export async function publishDestination({config,ledger,destinationId,secretName,webhook,checkpoint,state,imageLoader,imageLookup,send=fetch,now=()=>Date.now(),limit=10}){
 assertLedger(ledger);
 const errors=validate(config);if(errors.length)throw Error(errors.join('; '));
 if(activeSince(config)===null)return;
 const dest=config.destinations.find(d=>d.id===destinationId&&d.secretName===secretName&&d.enabled!==false);
 if(!dest)return;
 const pending=Object.values(ledger.entries).filter(e=>e.destinationId===destinationId&&['pending','sending','retry'].includes(e.status)).sort((a,b)=>String(a.article?.observedAt).localeCompare(String(b.article?.observedAt)));
 let url;try{url=webhookUrl(webhook);url.searchParams.set('wait','true')}catch{}
 let attempted=0;
 for(const e of pending){
  const time=now();
  if(e.status==='sending'){setStatus(e,'uncertain','Exécution interrompue après réservation, vérifier Discord.',time);await checkpoint();continue}
  const target=route(config,e.article,destinationId);
  if(!target){const blocked=articleBlocked(config,e.articleKey)||sourceExcluded(config.sources.find(s=>s.id===e.article?.sourceId),e.article);setStatus(e,'cancelled',blocked?'Publication bloquée par vos réglages.':'Affectation ou période de diffusion modifiée.',time);await checkpoint();continue}
  if(!url){e.reason='Webhook absent ou invalide. En attente de configuration.';await checkpoint();break}
  if(e.nextAttemptAt&&time<Date.parse(e.nextAttemptAt))continue;
  if(attempted>=limit)break;
  attempted++;
  // Persist the reservation BEFORE sending. Ambiguous results never auto-retry.
  e.attempts++;setStatus(e,'sending','Envoi réservé.',time);await checkpoint({beforeSend:true});
  let response;
  try{const article=state?.articles?.find(a=>a.sourceId===e.article.sourceId&&a.key===e.articleKey)||e.article;const result=await sendArticle({send,url,article,style:target.style,source:target.source,imageLoader,imageLookup});response=result.response;e.imageDelivery=result.imageDelivery;}
  catch{setStatus(e,'uncertain','Réponse Discord inconnue, vérifier le salon avant toute reprise.',now());await checkpoint();continue}
  if(response.ok){setStatus(e,'sent','Message accepté par Discord.',now());await checkpoint();continue}
  if(response.status===429){
    const seconds=Number(response.headers?.get('Retry-After'));
    e.nextAttemptAt=new Date(now()+Math.max(60000,Number.isFinite(seconds)?seconds*1000:0)).toISOString();
    setStatus(e,'retry','Limite Discord, nouvel essai prévu.',now());await checkpoint();break;
  }
  if(response.status>=500||response.status===408){
    setStatus(e,'uncertain','Réponse Discord ambiguë, vérifier le salon.',now());await checkpoint();continue;
  }
  if([401,403,404].includes(response.status)){
    e.nextAttemptAt=new Date(now()+30*60000).toISOString();
    setStatus(e,'retry','Webhook rejeté (HTTP '+response.status+'), configuration à vérifier.',now());await checkpoint();break;
  }
  setStatus(e,'failed','Publication refusée (HTTP '+response.status+').',now());await checkpoint();
 }
}
export function annotateStatus(state,ledger){
 for(const a of state.articles)for(const r of a.routes||[]){
  const e=ledger.entries[deliveryId(a.key,r.destinationId)];
  if(e&&r.status!=='filtered'){r.deliveryStatus=e.status;r.deliveryReason=e.reason||'';if(e.imageDelivery)r.imageDelivery=e.imageDelivery}
 }
}
