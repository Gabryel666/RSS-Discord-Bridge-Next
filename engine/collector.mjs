import {articleKey,validate,plan} from './core.mjs';
import {fetchFeed,fetchPageImage,chooseImage,probeImage} from './fetch-feed.mjs';

export const emptyState=()=>({schemaVersion:1,updatedAt:null,sources:{},articles:[],summary:{}});
const MAX_ARTICLES=500;
function safeError(e){
  const msg=String(e?.message||'Erreur de collecte');
  if(/^HTTP \d{3}$/.test(msg))return msg;
  if(/^(URL non autorisée|Adresse réseau privée|Délai de téléchargement|Flux trop volumineux|Encodage de réponse|Le document ne ressemble|Déclaration XML|Trop de redirections|Redirection sans destination|Résolution YouTube impossible)/.test(msg))return msg.slice(0,200);
  if(e?.code==='ENOTFOUND'||e?.code==='EAI_AGAIN')return 'Résolution DNS impossible';
  return 'Flux indisponible ou XML invalide';
}
export async function collect(config,previous=emptyState(),{fetcher=fetchFeed,now=new Date(),force=false,sourceId=null,onArticle=()=>{},imageFetcher=fetcher===fetchFeed?fetchPageImage:null,imageBudget=12,newImageBudget=40,imageProbe=fetcher===fetchFeed?probeImage:null,verificationBudget=4}={}){
  const errors=validate(config);if(errors.length)throw Error(errors.join('; '));
  if(!previous||previous.schemaVersion!==1||!Array.isArray(previous.articles)||!previous.sources)throw Error('État incompatible.');
  const state=structuredClone(previous), date=now.toISOString(), bySource=new Map(config.sources.map(s=>[s.id,s]));
  if(sourceId&&!bySource.has(sourceId))throw Error('Flux demandé introuvable.');
  state.articles=state.articles.filter(a=>bySource.has(a.sourceId));
  for(const a of state.articles){if(a.imageUrl&&!chooseImage([a.imageUrl],a.link)){a.imageUrl=null;a.imageSource=null;}}
  for(const id of Object.keys(state.sources))if(!bySource.has(id))delete state.sources[id];
  const queue=config.sources.filter(s=>{
    if(s.enabled===false||(sourceId&&s.id!==sourceId))return false;
    const due=globalThis.RDBPolicy.nextCheck(config,s,state.sources[s.id]);
    return force||due===null||+now>=due;
  });
  queue.sort((a,b)=>String(state.sources[a.id]?.lastImageLookup||'').localeCompare(String(state.sources[b.id]?.lastImageLookup||'')));
  const results=[];
  let remainingImages=imageBudget, remainingNewImages=newImageBudget;
  const existing=new Map(state.articles.map(a=>[JSON.stringify([a.sourceId,a.key]),a]));
  for(let offset=0;offset<queue.length;offset+=6)results.push(...await Promise.all(queue.slice(offset,offset+6).map(async(s)=>{
    const old=state.sources[s.id]||{};
    const same=old.url===s.url;
    const next={...(same?old:{}),name:s.name,url:s.url,lastCheck:date};
    try {
      const feed=await fetcher(same&&old.resolvedFeedUrl?old.resolvedFeedUrl:s.url,same&&old.parserVersion===3?{etag:old.etag,lastModified:old.lastModified}:{});
      if(!feed.notModified&&!Array.isArray(feed.items))throw Error('Flux invalide');
      Object.assign(next,{status:'ok',resolvedFeedUrl:feed.resolvedUrl||next.resolvedFeedUrl||s.url,parserVersion:3,lastSuccess:date,error:null,consecutiveErrors:0,lastResult:feed.notModified?'unchanged':'updated',etag:feed.etag||null,lastModified:feed.lastModified||null,feedTitle:feed.title||next.feedTitle||s.name});
      if(!feed.notModified){
        next.itemCount=feed.items.length;
        const dates=feed.items.map(a=>a.publishedAt).filter(Boolean).sort();
        next.lastArticleAt=dates.at(-1)||next.lastArticleAt||null;
      }
      // Prioritize new feed entries, then backfill known articles even on HTTP 304.
      // Failed lookups are retried at most weekly, with a small shared budget.
      const items=feed.notModified?[]:feed.items;
      const candidates=[...items,...state.articles.filter(a=>a.sourceId===s.id)].sort((a,b)=>Number(existing.has(JSON.stringify([s.id,articleKey(s.id,a)])))-Number(existing.has(JSON.stringify([s.id,articleKey(s.id,b)])))||String(a.imageLookupAt||'').localeCompare(String(b.imageLookupAt||'')));
      if(imageFetcher&&s.enrichImages!==false){
        let attempts=0;const attempted=new Set();
        for(const a of candidates){
          const key=articleKey(s.id,a), oldArticle=existing.get(JSON.stringify([s.id,key]));
          if(oldArticle?(attempts>=4||remainingImages<=0):remainingNewImages<=0)continue;
          if(!key||!a.link||a.imageUrl||oldArticle?.imageUrl||attempted.has(key)||Date.parse(oldArticle?.imageLookupAt||a.imageLookupAt)>+now-7*86400000)continue;
          attempted.add(key);if(oldArticle){attempts++;remainingImages--;}else remainingNewImages--;a.imageLookupAt=date;next.lastImageLookup=date;
          if(oldArticle)oldArticle.imageLookupAt=date;
          try{a.imageUrl=await imageFetcher(a.link)||null;a.imageLookupStatus=a.imageUrl?'found':'not-found';if(a.imageUrl){a.imageSource='article';if(oldArticle){oldArticle.imageUrl=a.imageUrl;oldArticle.imageSource='article';}}}catch{a.imageLookupStatus='unavailable';}
          if(oldArticle)oldArticle.imageLookupStatus=a.imageLookupStatus;
        }
      }
      if(!feed.notModified){next.feedKeys=items.map(a=>articleKey(s.id,a));next.imageCount=items.filter(a=>a.imageUrl||existing.get(JSON.stringify([s.id,articleKey(s.id,a)]))?.imageUrl).length;}
      else if(next.feedKeys)next.imageCount=next.feedKeys.filter(key=>key&&existing.get(JSON.stringify([s.id,key]))?.imageUrl).length;
      return {s,next,items:feed.notModified?[]:feed.items,first:!same||!old.lastSuccess};
    } catch(e){Object.assign(next,{status:'error',error:safeError(e),consecutiveErrors:(same?old.consecutiveErrors||0:0)+1,lastResult:'error'});return {s,next,items:[],first:false}}
  })));
  const keys=new Map(state.articles.map(a=>[JSON.stringify([a.sourceId,a.key]),a]));
  let added=0;
  for(const {s,next,items,first} of results){
    state.sources[s.id]=next;
    for(const a of items){
      const key=articleKey(s.id,a);if(!key)continue;
      const identity=JSON.stringify([s.id,key]);if(keys.has(identity)){const previous=keys.get(identity);if(a.imageUrl&&!(previous.imageSource==='article'&&previous.imageWidth>0&&previous.imageHeight>0)){if(previous.imageUrl!==a.imageUrl){delete previous.imageValidation;delete previous.imageWidth;delete previous.imageHeight;}previous.imageUrl=a.imageUrl;previous.imageSource=a.imageSource||'feed';}if(a.publishedAt)previous.publishedAt=a.publishedAt;continue;}
      added++;
      const routes=plan(config,{[s.id]:[a]}).map(r=>({destinationId:r.destinationId,ruleId:r.ruleId,status:r.status,mode:r.mode}));
      const entry={...a,imageSource:a.imageUrl?(a.imageSource||'feed'):null,key,sourceId:s.id,sourceName:s.name,observedAt:date,baseline:first&&s.firstSync==='future',routes};state.articles.push(entry);keys.set(identity,entry);if(!first)onArticle(entry);
    }
  }
  // Check a few stored illustrations independently from feed polling or article publication.
  // Never confuse a discovered URL with a verified image; preserve the URL for manual retry.
  if(imageProbe&&verificationBudget>0){
    const unverified=state.articles.filter(a=>(!sourceId||a.sourceId===sourceId)&&a.imageUrl&&bySource.get(a.sourceId)?.enabled!==false&&bySource.get(a.sourceId)?.enrichImages!==false&&(!a.imageValidation?.checkedAt||Date.parse(a.imageValidation.checkedAt)<=+now-7*86400000));
    unverified.sort((a,b)=>String(a.imageValidation?.checkedAt||'').localeCompare(String(b.imageValidation?.checkedAt||''))||String(a.observedAt||'').localeCompare(String(b.observedAt||'')));
    const chosen=[],sources=new Set();
    for(const a of unverified){if(!sources.has(a.sourceId)){chosen.push(a);sources.add(a.sourceId);}if(chosen.length>=verificationBudget)break;}
    if(chosen.length<verificationBudget)for(const a of unverified){if(!chosen.includes(a))chosen.push(a);if(chosen.length>=verificationBudget)break;}
    await Promise.all(chosen.map(async a=>{
      try{a.imageValidation={...await imageProbe(a.imageUrl),checkedAt:date};}
      catch{a.imageValidation={status:'unavailable',reason:'Téléchargement impossible ou adresse interdite',checkedAt:date};}
    }));
  }
  state.articles.sort((a,b)=>String(b.observedAt).localeCompare(String(a.observedAt))||String(b.publishedAt||'').localeCompare(String(a.publishedAt||'')));
  state.articles=state.articles.slice(0,MAX_ARTICLES);
  state.updatedAt=date;
  state.summary={checked:results.length,newArticles:added,stored:state.articles.length,active:config.sources.filter(s=>s.enabled!==false).length,errors:config.sources.filter(s=>s.enabled!==false&&state.sources[s.id]?.status==='error').length};
  return state;
}
