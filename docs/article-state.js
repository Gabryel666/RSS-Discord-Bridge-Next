/* Shared article publication state for both the dashboard and the collection engine. */
(function(root){
 const blocked=(config,key)=>!!key&&Array.isArray(config?.blockedArticles)&&config.blockedArticles.includes(key);
 const normalize=value=>String(value??'').normalize('NFKC').toLocaleLowerCase('fr').trim();
 const terms=value=>(Array.isArray(value)?value:[]).filter(v=>typeof v==='string'&&v.trim());
 function sourceReason(source,article){
  const u=terms(source?.excludeUrl).find(t=>String(article?.link||'').toLowerCase().includes(t.trim().toLowerCase()));
  if(u)return 'Adresse exclue : '+u;
  const categories=terms(article?.categories).map(normalize);
  const excludes=terms(source?.excludeCategories),includes=terms(source?.includeCategories);
  const excluded=excludes.find(t=>categories.includes(normalize(t)));
  if(excluded)return 'Catégorie exclue : '+excluded;
  if(includes.length&&!includes.some(t=>categories.includes(normalize(t))))return 'Catégorie requise : '+includes.join(' ou ');
  return '';
 }
 const sourceExcluded=(source,article)=>!!sourceReason(source,article);
 function ruleReason(article,rule){
  const field=rule.field||'title',hay=normalize(field==='all'?[article.title,article.description,...(article.categories||[])].join(' '):article[field]);
  const exclude=terms(rule.exclude),include=terms(rule.include),excluded=exclude.find(t=>hay.includes(normalize(t)));
  if(excluded)return 'Mot exclu : '+excluded;
  if(include.length&&!(rule.match==='all'?include.every(t=>hay.includes(normalize(t))):include.some(t=>hay.includes(normalize(t)))))return 'Mot requis : '+include.join(rule.match==='all'?' et ':' ou ');
  return '';
 }
 function editorial(config,source,article){
  if(blocked(config,article.key))return {status:'blocked',reason:'Publication bloquée manuellement'};
  const sourceFilter=sourceReason(source,article);
  if(sourceFilter)return {status:'excluded',reason:sourceFilter,scope:'source'};
  if(!source||source.enabled===false)return {status:'inactive',reason:'Flux indisponible ou suspendu'};
  const routes=(config.rules||[]).filter(r=>r.enabled!==false&&((r.sourceIds||[]).includes(source.id)||(source.collectionIds||[]).some(id=>(r.collectionIds||[]).includes(id)))&&(config.destinations||[]).some(d=>d.id===r.destinationId&&d.enabled!==false));
  if(!routes.length)return {status:'inactive',reason:'Aucun salon actif'};
  const byDestination=new Map();
  for(const r of routes){const reasons=byDestination.get(r.destinationId)||[];reasons.push(ruleReason(article,r));byDestination.set(r.destinationId,reasons);}
  const rejected=[...byDestination].filter(([,reasons])=>reasons.every(Boolean)).map(([destinationId,reasons])=>({destinationId,reason:[...new Set(reasons)].join(' · ')}));
  if(rejected.length===byDestination.size)return {status:'excluded',reason:[...new Set(rejected.map(r=>r.reason))].join(' · '),scope:'route',rejected};
  return {status:'eligible',reason:'',rejected};
 }
 function knownCategories(articles,sourceId){
  const result=new Map();
  for(const a of articles||[])if(a.sourceId===sourceId)for(const category of terms(a.categories)){const key=normalize(category),old=result.get(key);result.set(key,{name:old?.name||category,count:(old?.count||0)+1});}
  return [...result.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'fr'));
 }
 function summary(article){
  const events=[...(article.routes||[]).filter(r=>r.deliveryStatus).map(r=>({destinationId:r.destinationId,status:r.deliveryStatus})),...(article.manualDeliveries||[])];
  const sent=new Set(events.filter(e=>e.status==='sent').map(e=>e.destinationId));
  const pending=events.some(e=>['pending','sending','retry'].includes(e.status)&&!sent.has(e.destinationId));
  const uncertain=events.some(e=>e.status==='uncertain'&&!sent.has(e.destinationId));
  const failed=events.some(e=>e.status==='failed'&&!sent.has(e.destinationId));
  if(sent.size)return {label:'Publié · '+sent.size+' salon'+(sent.size===1?'':'s')+(pending?' · en cours':''),status:'sent',sent:sent.size};
  if(uncertain)return {label:'À vérifier dans Discord',status:'uncertain',sent:0};
  if(pending)return {label:'Publication en cours',status:'pending',sent:0};
  if(failed)return {label:'Échec de publication',status:'failed',sent:0};
  return {label:'Non publié',status:'not-sent',sent:0};
 }
 root.RDBArticleState={blocked,sourceExcluded,sourceReason,ruleReason,editorial,knownCategories,summary};
})(globalThis);
