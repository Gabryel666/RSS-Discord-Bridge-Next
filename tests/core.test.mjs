import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {canonicalUrl,articleKey,matches,validate,plan} from '../engine/core.mjs';
import {migrate} from '../engine/migrate.mjs';
const config=JSON.parse(await readFile(new URL('../config/example.json',import.meta.url)));
test('canonical links remove trackers but retain meaningful parameters',()=>assert.equal(canonicalUrl('https://example.org/a?utm_source=x&v=2#top'),'https://example.org/a?v=2'));
test('unsupported URL and missing identity',()=>{assert.equal(canonicalUrl('javascript:alert(1)'),'');assert.equal(articleKey('s',{}),null)});
test('include all, exclude wins, case-insensitive',()=>{assert.equal(matches({title:'Foundry stable'},{include:['foundry','stable'],match:'all'}),true);assert.equal(matches({title:'Foundry Beta'},{include:['foundry'],exclude:['BETA']}),false)});
test('valid example and invalid reference',()=>{assert.deepEqual(validate(config),[]);const copy=structuredClone(config);copy.rules[0].destinationId='missing';assert.ok(validate(copy).length)});
test('per-destination dedup, no actual delivery',()=>{const items={fix:[{title:'Article',link:'https://example.org/a?utm_source=x'}]};const first=plan(config,items);assert.equal(first.length,1);assert.equal(first[0].status,'preview');assert.equal(plan(config,items,[first[0].deliveryKey])[0].status,'duplicate')});
test('disabled sources are ignored and filtered articles visible',()=>{const copy=structuredClone(config);copy.sources[0].enabled=false;const rows=plan(copy,{fix:[{title:'x',link:'https://example.org/1'}],csb:[{title:'beta',link:'https://example.org/2'}]});assert.equal(rows.length,1);assert.equal(rows[0].status,'filtered')});
test('legacy migration is deterministic, safe, groups destinations',()=>{const feeds={One:{url:'https://example.org/rss',webhookKey:'news'},Two:{url:'https://example.org/atom',webhookKey:'news'}};const result=migrate(feeds);assert.deepEqual(result,migrate(feeds));assert.equal(result.sources.length,2);assert.equal(result.destinations.length,1);assert.equal(result.destinations[0].enabled,false);assert.equal(result.settings.publishEnabled,false);assert.deepEqual(validate(result),[])});

test('a source URL exclusion and article block filter publication without removing the article',()=>{
 const c=structuredClone(config);const a={title:'Biographie',link:'https://example.org/biographies/person'};
 c.sources.find(s=>s.id==='fix').excludeUrl=['/biographies/'];
 const rows=plan(c,{fix:[a]});assert.ok(rows.length&&rows.every(r=>r.status==='filtered'));
 c.sources.find(s=>s.id==='fix').excludeUrl=[];c.blockedArticles=['url:https://example.org/biographies/person'];
 assert.ok(plan(c,{fix:[a]}).every(r=>r.status==='filtered'));
});

test('source category selection applies to every route and no category fails a positive filter',()=>{
 const c=structuredClone(config),source=c.sources.find(s=>s.id==='fix');
 source.includeCategories=['News'];source.excludeCategories=['People'];
 const rows=plan(c,{fix:[{title:'News',categories:['news'],link:'https://example.org/news'},{title:'Person',categories:['News','PEOPLE'],link:'https://example.org/person'},{title:'Unknown',link:'https://example.org/unknown'}]});
 assert.deepEqual(rows.map(r=>r.status),['preview','filtered','filtered']);
 source.includeCategories=[''];assert.ok(validate(c).some(e=>e.includes('includeCategories')));
});
