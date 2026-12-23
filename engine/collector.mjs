import {articleKey,validate,plan} from './core.mjs';
import {fetchFeed} from './fetch-feed.mjs';

export const emptyState=()=>({schemaVersion:1,updatedAt:null,sources:{},articles:[],summary:{}});
const MAX_ARTICLES=500;
function safeError(e){
  const msg=String(e?.message||'Erreur de collecte');
  if(/^HTTP \d{3}$/.test(msg))return msg;
  if(/^(URL non autorisée|Adresse réseau privée|Délai de téléchargement|Flux trop volumineux|Encodage de réponse|Le document ne ressemble|Déclaration XML|Trop de redirections|Redirection sans destination)/.test(msg))return msg.slice(0,200);
  if(e?.code==='ENOTFOUND'||e?.code==='EAI_AGAIN')return 'Résolution DNS impossible';
  return 'Flux indisponible ou XML invalide';
}
export async function collect(config,previous=emptyState(),{fetcher=fetchFeed,now=new Date(),force=false,onArticle=()=>{}}={}){
  const errors=validate(config);if(errors.length)throw Error(errors.join('; '));
  if(!previous||previous.schemaVersion!==1||!Array.isArray(previous.articles)||!previous.sources)throw Error('État incompatible.');
  const state=structuredClone(previous), date=now.toISOString(), bySource=new Map(config.sources.map(s=>[s.id,s]));
  state.articles=state.articles.filter(a=>bySource.has(a.sourceId));
  for(const id of Object.keys(state.sources))if(!bySource.has(id))delete state.sources[id];
  const queue=config.sources.filter(s=>s.enabled!==false&&(force||!state.sources[s.id]?.lastCheck||state.sources[s.id]?.url!==s.url||now-Date.parse(state.sources[s.id].lastCheck)>=s.intervalMinutes*60000));
  const results=[];
  for(let offset=0;offset<queue.length;offset+=6)results.push(...await Promise.all(queue.slice(offset,offset+6).map(async(s)=>{
    const old=state.sources[s.id]||{};
    const same=old.url===s.url;
    const next={...(same?old:{}),name:s.name,url:s.url,lastCheck:date};
    try {
      const feed=await fetcher(s.url,same&&old.parserVersion===2?{etag:old.etag,lastModified:old.lastModified}:{});
      if(!feed.notModified&&!Array.isArray(feed.items))throw Error('Flux invalide');
      Object.assign(next,{status:'ok',parserVersion:2,lastSuccess:date,error:null,etag:feed.etag||null,lastModified:feed.lastModified||null,feedTitle:feed.title||next.feedTitle||s.name});
      if(!feed.notModified){
        next.itemCount=feed.items.length;
        const dates=feed.items.map(a=>a.publishedAt).filter(Boolean).sort();
        next.lastArticleAt=dates.at(-1)||next.lastArticleAt||null;
      }
      return {s,next,items:feed.notModified?[]:feed.items,first:!same||!old.lastSuccess};
    } catch(e){Object.assign(next,{status:'error',error:safeError(e)});return {s,next,items:[],first:false}}
  })));
  const keys=new Map(state.articles.map(a=>[JSON.stringify([a.sourceId,a.key]),a]));
  let added=0;
  for(const {s,next,items,first} of results){
    state.sources[s.id]=next;
    for(const a of items){
      const key=articleKey(s.id,a);if(!key)continue;
      const identity=JSON.stringify([s.id,key]);if(keys.has(identity)){const previous=keys.get(identity);if(a.imageUrl)previous.imageUrl=a.imageUrl;if(a.publishedAt)previous.publishedAt=a.publishedAt;continue;}
      added++;
      const routes=plan(config,{[s.id]:[a]}).map(r=>({destinationId:r.destinationId,ruleId:r.ruleId,status:r.status,mode:r.mode}));
      const entry={...a,key,sourceId:s.id,sourceName:s.name,observedAt:date,baseline:first&&s.firstSync==='future',routes};state.articles.push(entry);keys.set(identity,entry);if(!first)onArticle(entry);
    }
  }
  state.articles.sort((a,b)=>String(b.observedAt).localeCompare(String(a.observedAt))||String(b.publishedAt||'').localeCompare(String(a.publishedAt||'')));
  state.articles=state.articles.slice(0,MAX_ARTICLES);
  state.updatedAt=date;
  state.summary={checked:results.length,newArticles:added,stored:state.articles.length,active:config.sources.filter(s=>s.enabled!==false).length,errors:config.sources.filter(s=>s.enabled!==false&&state.sources[s.id]?.status==='error').length};
  return state;
}
