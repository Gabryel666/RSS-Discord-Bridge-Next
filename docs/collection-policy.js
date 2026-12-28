(function(root){
 const interval=(config,source)=>{
  const choices=(source.collectionIds||[]).map(id=>config.collections.find(c=>c.id===id)?.intervalMinutes).filter(n=>Number.isInteger(n)&&n>=15);
  return choices.length?Math.min(...choices):source.intervalMinutes||config.settings?.defaultIntervalMinutes||30;
 };
 const nextCheck=(config,source,health)=>{
  const checked=Date.parse(health?.lastCheck);
  return health?.url===source.url&&Number.isFinite(checked)?checked+interval(config,source)*60000:null;
 };
 const signature=r=>JSON.stringify([r.destinationId,r.enabled!==false,r.mode,r.field||'title',r.match||'any',r.include||[],r.exclude||[],r.publishSince||null]);
 // Consolidate only truly identical single-source rules; heterogeneous legacy configurations remain intact.
 function consolidate(config){
  for(const c of config.collections){
   const members=config.sources.filter(s=>s.collectionIds.length===1&&s.collectionIds[0]===c.id);
   if(!members.length)continue;
   if(c.intervalMinutes==null&&members.every(s=>s.intervalMinutes===members[0].intervalMinutes))c.intervalMinutes=members[0].intervalMinutes;
   const bySource=members.map(s=>config.rules.filter(r=>r.collectionIds.length===0&&r.sourceIds.length===1&&r.sourceIds[0]===s.id));
   if(config.rules.some(r=>r.collectionIds.includes(c.id)))continue;
   const sig=bySource.map(rs=>rs.map(signature).sort().join('\n'));
   if(!sig[0]||!sig.every(x=>x===sig[0]))continue;
   const remove=new Set(bySource.flat().map(r=>r.id));
   config.rules=config.rules.filter(r=>!remove.has(r.id));
   for(const r of bySource[0])config.rules.push({...r,name:c.name+' → '+(config.destinations.find(d=>d.id===r.destinationId)?.name||r.destinationId),sourceIds:[],collectionIds:[c.id]});
  }
  return config;
 }
 root.RDBPolicy={interval,nextCheck,consolidate};
})(globalThis);
