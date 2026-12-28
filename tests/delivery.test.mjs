import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {emptyDelivery,enqueue,publishDestination,destinationMatrix,annotateStatus} from '../engine/delivery.mjs';
const seed=JSON.parse(await readFile(new URL('../config/example.json',import.meta.url)));
const hook='https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz1234567890';
const at='2026-12-23T12:15:00Z', now=()=>Date.parse(at);
const config=()=>{const c=structuredClone(seed);c.settings.publishEnabled=true;c.settings.publishSince='2026-12-23T12:00:00Z';c.rules[0].mode='auto';return c};
const article=(extra={})=>({sourceId:'fix',sourceName:'Le Fix',title:'Un article',link:'https://example.org/a?utm_source=rss',observedAt:at,publishedAt:at,...extra});
const get=ledger=>Object.values(ledger.entries)[0];
const opts=(c,ledger,extra={})=>({config:c,ledger,destinationId:'news',secretName:'DISCORD_WEBHOOK_NEWS',webhook:hook,checkpoint:async()=>{},now,...extra});
test('disabled, simulation, historical and filtered routes never enter the queue',()=>{
 const c=config(),q=emptyDelivery();
 c.settings.publishEnabled=false;enqueue(c,q,article());
 c.settings.publishEnabled=true;c.rules[0].mode='simulation';enqueue(c,q,article());
 c.rules[0].mode='auto';enqueue(c,q,article({baseline:true}));enqueue(c,q,article({publishedAt:'2026-12-22T00:00:00Z'}));
 c.rules[0].exclude=['article'];enqueue(c,q,article());
 assert.equal(Object.keys(q.entries).length,0);
});
test('same canonical article across feeds and rules sends once per destination, even after restart',async()=>{
 const c=config(),q=emptyDelivery();c.rules.push({...c.rules[0],id:'r4'});
 enqueue(c,q,article());enqueue(c,q,article({sourceId:'grog',link:'https://example.org/a'}));
 assert.equal(Object.keys(q.entries).length,1);assert.deepEqual(destinationMatrix(c,q),[{id:'news',secret:'DISCORD_WEBHOOK_NEWS'}]);
 let calls=0, checkpoints=[];
 await publishDestination(opts(c,q,{checkpoint:async()=>checkpoints.push(get(q).status),send:async(url,params)=>{calls++;assert.equal(get(q).status,'sending');assert.equal(url.searchParams.get('wait'),'true');assert.equal(JSON.parse(params.body).allowed_mentions.parse.length,0);return {ok:true}}}));
 assert.equal(calls,1);assert.deepEqual(checkpoints,['sending','sent']);
 const restored=JSON.parse(JSON.stringify(q));enqueue(c,restored,article());
 await publishDestination(opts(c,restored,{send:async()=>assert.fail('duplicate')}));
 assert.equal(get(restored).status,'sent');assert.equal(get(restored).article,undefined);
 const state={articles:[{...article(),key:'url:https://example.org/a',routes:[{destinationId:'news',status:'preview'}]}]};annotateStatus(state,restored);assert.equal(state.articles[0].routes[0].deliveryStatus,'sent');
});
test('independent destination, disabled or changed route is not sent',async()=>{
 const c=config(),q=emptyDelivery();c.rules.push({...c.rules[0],id:'cross',destinationId:'fvt'});
 enqueue(c,q,article());assert.equal(Object.keys(q.entries).length,2);
 c.rules[0].enabled=false;
 let called=0;await publishDestination(opts(c,q,{send:async()=>{called++;return {ok:true}}}));
 assert.equal(called,0);assert.equal(get(q).status,'cancelled');
 assert.equal(Object.values(q.entries).find(x=>x.destinationId==='fvt').status,'pending');
});
test('checkpoint failure prevents external send',async()=>{
 const c=config(),q=emptyDelivery();enqueue(c,q,article());
 await assert.rejects(publishDestination(opts(c,q,{checkpoint:async()=>{throw Error('push failed')},send:async()=>assert.fail('sent without reservation')})),/push failed/);
});
test('crash after reservation and uncertain response never retry automatically',async()=>{
 const c=config(),q=emptyDelivery();enqueue(c,q,article());get(q).status='sending';
 await publishDestination(opts(c,q,{send:async()=>assert.fail('retry after interruption')}));assert.equal(get(q).status,'uncertain');
 enqueue(c,q,article({link:'https://example.org/b'}));
 await publishDestination(opts(c,q,{send:async()=>{throw Error('possible acceptance')}}));
 assert.ok(Object.values(q.entries).every(e=>e.status==='uncertain'));
 await publishDestination(opts(c,q,{send:async()=>assert.fail('retry ambiguous')}));
});
test('explicit 429 is retried only after the delay',async()=>{
 const c=config(),q=emptyDelivery();enqueue(c,q,article());
 await publishDestination(opts(c,q,{send:async()=>({ok:false,status:429,headers:{get:()=>120}})}));assert.equal(get(q).status,'retry');
 await publishDestination(opts(c,q,{send:async()=>assert.fail('too soon')}));
 await publishDestination(opts(c,q,{now:()=>now()+120000,send:async()=>({ok:true})}));assert.equal(get(q).status,'sent');assert.equal(get(q).attempts,2);
});
test('missing or invalid secret leaves queue intact; a pause never sends',async()=>{
 const c=config(),q=emptyDelivery();enqueue(c,q,article());
 await publishDestination(opts(c,q,{webhook:'https://example.org',send:async()=>assert.fail('invalid hook')}));
 assert.equal(get(q).status,'pending');assert.match(get(q).reason,/Webhook absent/);
 c.settings.publishEnabled=false;
 await publishDestination(opts(c,q,{send:async()=>assert.fail('paused')}));
 assert.equal(get(q).status,'pending');assert.deepEqual(destinationMatrix(c,q),[]);
 c.settings.publishEnabled=true;c.settings.publishSince='2026-12-23T12:30:00Z';
 await publishDestination(opts(c,q,{send:async()=>assert.fail('old queued article')}));
 assert.equal(get(q).status,'cancelled');
});
test('secret mismatch refuses to send, with no attempt',async()=>{
 const c=config(),q=emptyDelivery();enqueue(c,q,article());
 await publishDestination(opts(c,q,{secretName:'DISCORD_WEBHOOK_FOUNDRY',send:async()=>assert.fail('wrong destination')}));
 assert.equal(get(q).attempts,0);
});

test('blocking a queued article cancels it before the webhook; URL exclusions prevent queueing',async()=>{
 const c=config(),q=emptyDelivery();enqueue(c,q,article());
 c.blockedArticles=['url:https://example.org/a'];
 await publishDestination(opts(c,q,{send:async()=>assert.fail('blocked article was sent')}));
 assert.equal(get(q).status,'cancelled');
 c.blockedArticles=[];c.sources.find(s=>s.id==='fix').excludeUrl=['/biographies/'];const other=emptyDelivery();
 enqueue(c,other,article({link:'https://example.org/biographies/person'}));assert.equal(Object.keys(other.entries).length,0);
});
