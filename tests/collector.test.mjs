import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseFeed,publicAddress,checkUrl,pageImage} from '../engine/fetch-feed.mjs';
import {collect,emptyState} from '../engine/collector.mjs';
const config=JSON.parse(await readFile(new URL('../config/example.json',import.meta.url)));
test('RSS parser handles links, markup and date',async()=>{
 const f=await parseFeed('<rss version="2.0"><channel><title>Test</title><link>https://example.org</link><description>Feed</description><item><title>A &amp; B</title><link>/a</link><description><![CDATA[<b>hello</b> world]]></description><pubDate>Wed, 23 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>','https://example.org/feed');
 assert.equal(f.items[0].title,'A & B');assert.equal(f.items[0].link,'https://example.org/a');assert.equal(f.items[0].description,'hello world');assert.equal(f.items[0].publishedAt,'2026-12-23T10:00:00.000Z')
});
test('Atom parser handles entries and proper ids',async()=>{
 const a=await parseFeed('<feed xmlns="http://www.w3.org/2005/Atom"><title>Atom test</title><entry><id>urn:item:1</id><title>Video</title><link href="https://example.org/video"/><updated>2026-12-23T08:00:00Z</updated></entry></feed>','https://example.org/feed');
 assert.equal(a.items.length,1);assert.equal(a.items[0].guid,'urn:item:1');assert.equal(a.items[0].link,'https://example.org/video')
});
test('private IPs and unsafe protocols blocked',()=>{for(const ip of ['127.0.0.1','10.0.0.1','169.254.169.254','192.168.1.1','::1','::ffff:127.0.0.1','fc00::1','fe80::1'])assert.equal(publicAddress(ip),false,ip);assert.equal(publicAddress('8.8.8.8'),true);for(const uri of ['file:///etc/passwd','http://user:password@example.org','http://example.org:8080'])assert.throws(()=>checkUrl(uri))});
test('DTD and HTML rejected',async()=>{await assert.rejects(parseFeed('<!DOCTYPE rss SYSTEM "x"><rss/>','https://example.org'));await assert.rejects(parseFeed('<html>test</html>','https://example.org'))});
test('collector records source status, baseline, conditional requests and duplicates',async()=>{
 const single=structuredClone(config);single.sources=single.sources.filter(s=>s.id==='fix');const now=new Date('2026-12-23T10:00Z');let requests=0;
 const a={title:'New',link:'https://example.org/article',description:'Test',publishedAt:null};
 const f=async(_url,conditional)=>{requests++;if(requests===2)assert.equal(conditional.etag,'"abc"');return {items:[a],etag:'"abc"'}};
 const first=await collect(single,emptyState(),{now,fetcher:f});assert.equal(first.summary.newArticles,1);assert.equal(first.articles[0].baseline,true);assert.equal(first.sources.fix.status,'ok');
 const early=await collect(single,first,{now:new Date(+now+1000),fetcher:f});assert.equal(early.summary.checked,0);
 const next=await collect(single,first,{now:new Date(+now+3600000),fetcher:f});assert.equal(next.summary.newArticles,0);assert.equal(next.articles.length,1);
});
test('failure leaves prior articles and does not expose raw exception',async()=>{
 const single=structuredClone(config);single.sources=single.sources.filter(s=>s.id==='fix');
 const state=await collect(single,emptyState(),{fetcher:async()=>{throw Error('sensitive raw data')}});
 assert.equal(state.sources.fix.status,'error');assert.equal(state.summary.errors,1);assert.equal(state.sources.fix.error,'Flux indisponible ou XML invalide')
});
test('media feed extracts real thumbnail and last article date',async()=>{
 const f=await parseFeed('<feed xmlns="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/"><title>Video</title><entry><id>one</id><title>Test</title><link href="https://example.org/video"/><updated>2026-12-23T09:00:00Z</updated><media:group><media:thumbnail url="https://example.org/photo.jpg"/></media:group></entry></feed>','https://example.org/feed');
 assert.equal(f.items[0].imageUrl,'https://example.org/photo.jpg');
 const single=structuredClone(config);single.sources=single.sources.filter(s=>s.id==='fix');
 const state=await collect(single,emptyState(),{fetcher:async()=>f});assert.equal(state.sources.fix.lastArticleAt,'2026-12-23T09:00:00.000Z');assert.equal(state.articles[0].imageUrl,'https://example.org/photo.jpg')
});
test('delivery callback only sees newly collected non-baseline items, not initial sync or repeated articles',async()=>{
 const single=structuredClone(config);single.sources=single.sources.filter(s=>s.id==='fix');
 const now=new Date('2026-12-23T10:00Z'),a={title:'Old',link:'https://example.org/old'},b={title:'New',link:'https://example.org/new'};
 const seen=[];const first=await collect(single,emptyState(),{now,fetcher:async()=>({items:[a]}),onArticle:x=>seen.push(x)});
 assert.equal(seen.length,0);
 const second=await collect(single,first,{now:new Date(+now+3600000),fetcher:async()=>({items:[a,b]}),onArticle:x=>seen.push(x)});
 assert.equal(seen.length,1);assert.equal(seen[0].title,'New');
 await collect(single,second,{now:new Date(+now+7200000),fetcher:async()=>({items:[a,b]}),onArticle:x=>seen.push(x)});
 assert.equal(seen.length,1);
});

test('empty first release feed establishes baseline; first published version is collected next',async()=>{
 const single=structuredClone(config);single.sources=single.sources.filter(s=>s.id==='fix');
 const now=new Date('2026-12-24T11:00Z'),seen=[];
 const first=await collect(single,emptyState(),{now,fetcher:async()=>({items:[]}),onArticle:x=>seen.push(x)});
 assert.equal(first.sources.fix.status,'ok');assert.equal(seen.length,0);
 const version={title:'Version 1',link:'https://github.com/Owner/Repo/releases/tag/v1',publishedAt:'2026-12-24T11:10:00Z'};
 const second=await collect(single,first,{now:new Date(+now+3600000),fetcher:async()=>({items:[version]}),onArticle:x=>seen.push(x)});
 assert.equal(second.summary.newArticles,1);assert.equal(seen.length,1);assert.equal(seen[0].baseline,false);
});

test('page metadata prefers image and rejects tracking / private addresses',()=>{assert.equal(pageImage('<meta content="/hero.jpg" property="og:image">','https://example.org/a'),'https://example.org/hero.jpg');assert.equal(pageImage('<meta name="twitter:image" content="https://127.0.0.1/p.png">','https://example.org'),null);});
test('bounded page fallback and source diagnostics',async()=>{const single=structuredClone(config);single.sources=single.sources.filter(s=>s.id==='fix');let calls=0;const items=[1,2,3].map(n=>({title:'T'+n,link:'https://example.org/'+n}));const state=await collect(single,emptyState(),{fetcher:async()=>({items}),imageFetcher:async()=>{calls++;return 'https://example.org/hero.jpg'},imageBudget:1,newImageBudget:1});assert.equal(calls,1);assert.equal(state.sources.fix.imageCount,1);assert.equal(state.articles.filter(a=>a.imageSource==='article').length,1);assert.equal(state.sources.fix.lastResult,'updated');const fail=await collect(single,state,{force:true,fetcher:async()=>{throw Error('HTTP 503')}});assert.equal(fail.sources.fix.consecutiveErrors,1);assert.equal(fail.sources.fix.lastSuccess,state.sources.fix.lastSuccess);});

test('old GitHub avatars are removed from the journal and not counted as article illustrations',async()=>{
 const single=structuredClone(config);single.sources=single.sources.filter(s=>s.id==='fix');
 const a={title:'Old',link:'https://example.org/old',imageUrl:'https://avatars.githubusercontent.com/u/123'};
 const state=await collect(single,emptyState(),{fetcher:async()=>({items:[a]})});
 const next=await collect(single,state,{force:true,fetcher:async()=>({items:[{...a,imageUrl:null}]})});
 assert.equal(next.articles[0].imageUrl,null);assert.equal(next.sources.fix.imageCount,0);
});

test('new entries have a dedicated image budget independent of backfill',async()=>{
 const c=structuredClone(config);c.sources=c.sources.filter(s=>s.id==='fix');
 const old={title:'Old',link:'https://example.org/old'};
 const first=await collect(c,emptyState(),{fetcher:async()=>({items:[old]})});
 const next=await collect(c,first,{force:true,fetcher:async()=>({items:[old,{title:'New',link:'https://example.org/new'}]}),imageFetcher:async link=>link+'.png',imageBudget:0,newImageBudget:1});
 assert.equal(next.articles.find(a=>a.title==='New').imageUrl,'https://example.org/new.png');
 assert.ok(!next.articles.find(a=>a.title==='Old').imageUrl);
});

test('a 12-hour collection ignores release and configuration events until due, but a force targets only the requested feed',async()=>{
 const {collectionRequest}=await import('../engine/collection-request.mjs');
 const c=structuredClone(config),now=new Date('2026-12-28T08:00:00Z'),calls=[],observed=[];
 c.collections.find(x=>x.id==='jdr').intervalMinutes=720;
 c.sources=c.sources.filter(s=>['fix','grog'].includes(s.id));
 const article={title:'New release',link:'https://example.org/releases/v1'};
 const first=await collect(c,emptyState(),{now,fetcher:async()=>({items:[]})});
 const fetcher=async url=>{calls.push(url);return {items:[article]}};
 for(const event of ['push','release','schedule','workflow_dispatch']){
  const early=await collect(c,first,{now:new Date(+now+6*3600000),fetcher,onArticle:a=>observed.push(a),...collectionRequest({event,forceInput:event==='workflow_dispatch'?'false':'true'})});
  assert.equal(early.summary.checked,0);assert.equal(early.sources.fix.lastCheck,first.sources.fix.lastCheck);
 }
 assert.equal(calls.length,0);assert.equal(observed.length,0);
 const forced=await collect(c,first,{now:new Date(+now+6*3600000),fetcher,onArticle:a=>observed.push(a),...collectionRequest({event:'workflow_dispatch',forceInput:'true',sourceInput:'fix'})});
 assert.equal(forced.summary.checked,1);assert.equal(calls.length,1);assert.equal(observed[0].sourceId,'fix');assert.equal(forced.sources.grog.lastCheck,first.sources.grog.lastCheck);
 const due=await collect(c,first,{now:new Date(+now+12*3600000),fetcher,...collectionRequest({event:'schedule'})});
 assert.equal(due.summary.checked,2);assert.equal(calls.length,3);
});
test('new or changed feed can collect immediately without resetting other source schedules; paused feeds never force',async()=>{
 const c=structuredClone(config);c.collections.find(x=>x.id==='jdr').intervalMinutes=720;c.sources=c.sources.filter(s=>['fix','grog'].includes(s.id));
 const now=new Date('2026-12-28T08:00:00Z'),fetcher=async()=>({items:[]}),first=await collect(c,emptyState(),{now,fetcher});
 c.sources.find(s=>s.id==='fix').url='https://example.org/new.xml';
 const changed=await collect(c,first,{now:new Date(+now+1000),fetcher});assert.equal(changed.summary.checked,1);assert.equal(changed.sources.grog.lastCheck,first.sources.grog.lastCheck);
 c.sources.find(s=>s.id==='fix').enabled=false;
 assert.equal((await collect(c,changed,{force:true,sourceId:'fix',fetcher})).summary.checked,0);
 await assert.rejects(collect(c,changed,{force:true,sourceId:'missing',fetcher}),/introuvable/);
});
