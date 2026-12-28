import '../docs/collection-policy.js';
import '../docs/article-state.js';
export const articleBlocked=globalThis.RDBArticleState.blocked;
export const sourceExcluded=globalThis.RDBArticleState.sourceExcluded;
export const collectionInterval=globalThis.RDBPolicy.interval;
export const normalize = value => String(value ?? '').normalize('NFKC').toLocaleLowerCase('fr').trim();
export function canonicalUrl(value) {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) return '';
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_.*|fbclid|gclid)$/i.test(key)) url.searchParams.delete(key);
    }
    url.searchParams.sort();
    return url.href;
  } catch { return ''; }
}
export function articleKey(sourceId, article) {
  const url = canonicalUrl(article.link);
  if (url) return 'url:' + url;
  if (article.guid || article.id) return 'id:' + sourceId + ':' + (article.guid || article.id);
  return null;
}
export function matches(article, rule) {
  const field = rule.field || 'title';
  const hay = normalize(field === 'all' ? [article.title, article.description, ...(article.categories || [])].join(' ') : article[field]);
  const include = (rule.include || []).map(normalize).filter(Boolean);
  const exclude = (rule.exclude || []).map(normalize).filter(Boolean);
  if (exclude.some(term => hay.includes(term))) return false;
  return !include.length || (rule.match === 'all' ? include.every(term => hay.includes(term)) : include.some(term => hay.includes(term)));
}
export function validate(config) {
  const errors = [];
  if (config?.schemaVersion !== 1) errors.push('schemaVersion must be 1');
  for (const name of ['sources', 'collections', 'destinations', 'rules']) {
    if (!Array.isArray(config?.[name])) { errors.push(name + ' must be an array'); continue; }
    const ids = new Set();
    for (const item of config[name]) {
      if (!item || typeof item.id !== 'string' || !item.id || ids.has(item.id)) errors.push(name + ': invalid or duplicate id');
      else ids.add(item.id);
      if (typeof item?.name !== 'string' || !item.name.trim()) errors.push(name + ': missing name');
    }
  }
  if (errors.length) return errors;
  if(config.blockedArticles!==undefined&&(!Array.isArray(config.blockedArticles)||config.blockedArticles.length>10000||config.blockedArticles.some(k=>typeof k!=='string'||!k||k.length>4096)))errors.push('invalid blocked articles');
  const sourceIds = new Set(config.sources.map(x=>x.id));
  const collectionIds = new Set(config.collections.map(x=>x.id));
  const destIds = new Set(config.destinations.map(x=>x.id));
  for (const c of config.collections) if(c.intervalMinutes!==undefined&&(!Number.isInteger(c.intervalMinutes)||c.intervalMinutes<15||c.intervalMinutes>10080))errors.push(c.id+': invalid collection interval');
  for (const source of config.sources) {
    if(source.excludeUrl!==undefined&&(!Array.isArray(source.excludeUrl)||source.excludeUrl.length>50||source.excludeUrl.some(t=>typeof t!=='string'||!t.trim()||t.length>200)))errors.push(source.id+': invalid URL exclusions');
    if (!canonicalUrl(source.url)) errors.push(source.id + ': invalid feed URL');
    if (!Number.isInteger(source.intervalMinutes) || source.intervalMinutes < 15) errors.push(source.id + ': invalid interval');
    if (!Array.isArray(source.collectionIds) || source.collectionIds.some(x=>!collectionIds.has(x))) errors.push(source.id + ': unknown collection');
  }
  for (const d of config.destinations) {
    if (typeof d.secretName !== 'string' || !/^DISCORD_WEBHOOK_[A-Z0-9_]+$/.test(d.secretName)) errors.push(d.id + ': invalid secret reference');
    if ('webhook' in d || 'webhookUrl' in d) errors.push(d.id + ': webhook URLs forbidden in config');
  }
  for (const r of config.rules) {
    if (!destIds.has(r.destinationId)) errors.push(r.id + ': unknown destination');
    if (!Array.isArray(r.sourceIds) || r.sourceIds.some(x=>!sourceIds.has(x))) errors.push(r.id + ': unknown source');
    if (!Array.isArray(r.collectionIds) || r.collectionIds.some(x=>!collectionIds.has(x))) errors.push(r.id + ': unknown collection');
    if (!['auto','moderated','simulation'].includes(r.mode)) errors.push(r.id + ': invalid mode');
    if (!['title','description','all',undefined].includes(r.field)) errors.push(r.id + ': invalid filter field');
    if (!['any','all',undefined].includes(r.match)) errors.push(r.id + ': invalid match');
    for (const k of ['include','exclude']) if (r[k] !== undefined && (!Array.isArray(r[k]) || r[k].some(x=>typeof x !== 'string'))) errors.push(r.id + ': invalid ' + k);
  }
  return errors;
}
export function plan(config, itemsBySource, delivered = []) {
  const errors = validate(config);
  if (errors.length) throw new Error(errors.join('; '));
  const destinations = new Map(config.destinations.map(x=>[x.id,x]));
  const known = new Set(delivered), rows = [];
  const sources = [...config.sources].filter(x=>x.enabled !== false);
  for (const source of sources) {
    for (const article of itemsBySource[source.id] || []) {
      const key = articleKey(source.id, article);
      if (!key) continue;
      for (const rule of config.rules) {
        if (rule.enabled === false || (!rule.sourceIds.includes(source.id) && !source.collectionIds.some(id=>rule.collectionIds.includes(id)))) continue;
        const dest = destinations.get(rule.destinationId);
        if (!dest || dest.enabled === false) continue;
        const deliveryKey = JSON.stringify([key, dest.id]);
        const status = articleBlocked(config,key)||sourceExcluded(source,article)||!matches(article, rule) ? 'filtered' : known.has(deliveryKey) ? 'duplicate' : rule.mode === 'moderated' ? 'review' : 'preview';
        // Never publish here. A simulated or moderated route must not reserve a real delivery.
        rows.push({sourceId:source.id, ruleId:rule.id, destinationId:dest.id, title:article.title, link:canonicalUrl(article.link), deliveryKey, status, mode:rule.mode});
      }
    }
  }
  return rows;
}
