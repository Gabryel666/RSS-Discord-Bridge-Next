import test from 'node:test';
import assert from 'node:assert/strict';
import {isImageBytes} from '../engine/fetch-feed.mjs';
import {verifyArticleImage} from '../engine/image-check.mjs';
test('image probe identifies binary headers, not HTML or error pages',()=>{
 assert.ok(isImageBytes(Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0])));
 assert.equal(isImageBytes(Buffer.from('<html>error</html>')),false);
});
test('old article can be verified or refreshed with no Discord publication',async()=>{
 const article={link:'https://example.org/article',imageUrl:'https://example.org/old.png'};
 const result=await verifyArticleImage(article,{lookup:async()=> 'https://example.org/new.png',probe:async url=>url.endsWith('new.png')?{status:'verified',reason:'OK'}:{status:'unavailable',reason:'HTTP 404'}});
 assert.equal(result.status,'verified');assert.equal(article.imageUrl,'https://example.org/new.png');assert.equal(article.imageSource,'article');
});

test('collection checks stored images with a separate bounded budget even without a new article',async()=>{
 const {collect,emptyState}=await import('../engine/collector.mjs');
 const {readFile}=await import('node:fs/promises');
 const config=JSON.parse(await readFile(new URL('../config/example.json',import.meta.url)));config.sources=config.sources.filter(s=>s.id==='fix');
 const items=[1,2].map(n=>({title:'T'+n,link:'https://example.org/'+n,imageUrl:'https://example.org/'+n+'.png'}));
 const old=await collect(config,emptyState(),{fetcher:async()=>({items})});
 let count=0;const next=await collect(config,old,{fetcher:async()=>({notModified:true}),force:true,imageProbe:async()=>{count++;return {status:'verified',reason:'OK'}},verificationBudget:1});
 assert.equal(count,1);assert.equal(next.summary.newArticles,0);assert.equal(next.articles.filter(a=>a.imageValidation?.status==='verified').length,1);
});

test('bulk refresh touches only chosen sources and reports progress without delivery',async()=>{
 const {refreshSourceImages}=await import('../engine/image-check.mjs');
 const state={sources:{one:{},two:{}},articles:[{sourceId:'one',key:'a'},{sourceId:'one',key:'b',imageUrl:'https://example.org/old.png'},{sourceId:'two',key:'c'}]};
 const report=await refreshSourceImages(state,'one',{requestId:'test',verify:async a=>{a.imageUrl='https://example.org/image.png';return {status:'verified'}}});
 assert.equal(report.total,2);assert.equal(report.improved,2);assert.equal(report.verified,2);assert.equal(report.status,'completed');assert.equal(state.articles[2].imageUrl,undefined);
 const all=await refreshSourceImages(state,'*',{verify:async()=>({status:'verified'})});assert.equal(all.total,3);assert.equal(state.imageRefresh.status,'completed');
});
