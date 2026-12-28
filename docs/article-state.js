/* Shared article publication state for both the dashboard and the collection engine. */
(function(root){
 const blocked=(config,key)=>!!key&&Array.isArray(config?.blockedArticles)&&config.blockedArticles.includes(key);
 const sourceExcluded=(source,article)=>Array.isArray(source?.excludeUrl)&&source.excludeUrl.some(term=>typeof term==='string'&&term.trim()&&String(article?.link||'').toLowerCase().includes(term.trim().toLowerCase()));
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
 root.RDBArticleState={blocked,sourceExcluded,summary};
})(globalThis);
