// UI-only publishing controls. Legacy route modes stay readable in the engine.
(function(root){
  function eligibleRules(config){
    const activeSources=config.sources.filter(s=>s.enabled!==false);
    const salons=new Set(config.destinations.filter(d=>d.enabled!==false).map(d=>d.id));
    return config.rules.filter(r=>r.enabled!==false&&salons.has(r.destinationId)&&activeSources.some(s=>
      r.sourceIds.includes(s.id)||s.collectionIds.some(id=>r.collectionIds.includes(id))));
  }
  function status(config){
    const rules=eligibleRules(config), configured=rules.length;
    const auto=rules.filter(r=>r.mode==='auto').length;
    const enabled=config.settings?.publishEnabled===true;
    return {configured,auto,enabled,started:enabled&&auto>0&&auto===configured,partial:enabled&&auto>0&&auto<configured};
  }
  function start(config, now=new Date().toISOString()){
    const s=status(config);
    if(!s.configured)return false;
    config.settings??={};
    if(!s.enabled||!s.auto)config.settings.publishSince=now;
    config.settings.publishEnabled=true;
    // The operator explicitly chose to start publishing to the selected salons.
    for(const r of config.rules){
      if(r.enabled===false||r.mode==='auto')continue;
      r.mode='auto';r.publishSince=now;
    }
    return true;
  }
  function pause(config){config.settings??={};config.settings.publishEnabled=false}
  function beforeChangingDestinations(config){
    // v0.4.0-alpha.2 could say "active" while all routes were simulations.
    // Do not accidentally start sending while merely editing a source.
    if(config.settings?.publishEnabled===true&&!status(config).auto)pause(config);
  }
  function routeMode(previous, now=new Date().toISOString()){
    return {mode:'auto',...(previous?.mode==='auto'?{}:{publishSince:now})};
  }
  root.RDBDelivery={status,start,pause,beforeChangingDestinations,routeMode};
})(globalThis);
