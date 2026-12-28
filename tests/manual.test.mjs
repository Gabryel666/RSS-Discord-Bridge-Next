import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {manualSend,manualTarget} from '../engine/manual.mjs';
import {emptyDelivery,deliveryId} from '../engine/delivery.mjs';
const config=JSON.parse(await readFile(new URL('../config/example.json',import.meta.url)));
const hook='https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz1234567890';
const input={sourceId:'fix',key:'url:https://example.org/a',destinationId:'news',requestId:'00000000-0000-4000-8000-000000000001'};
function fixture(){
 const state={articles:[{title:'A',link:'https://example.org/a',sourceId:'fix',key:input.key,baseline:true,sourceName:'Le Fix',description:'Résumé',imageUrl:'https://example.org/a.png'}]};
 const c=structuredClone(config);c.settings.publishEnabled=false;c.rules[0].exclude=['a'];c.collections[0].style={imageLayout:'top'};
 return {config:c,state,ledger:emptyDelivery(),input,secretName:'DISCORD_WEBHOOK_NEWS',webhook:hook};
}
test('explicit manual send ignores pause, filters and baseline, uses same collection style and reserves first',async()=>{
 const f=fixture();let calls=0,checkpoints=0;
 const r=await manualSend({...f,checkpoint:async()=>{checkpoints++},send:async(url,params)=>{calls++;assert.equal(checkpoints,1);assert.equal(url.hostname,'discord.com');assert.equal(JSON.parse(params.body).embeds[0].image.url,'https://example.org/a.png');return {ok:true}}});
 assert.equal(r.status,'sent');assert.equal(calls,1);assert.equal(checkpoints,2);assert.equal(f.state.articles[0].manualDeliveries[0].status,'sent');
 await assert.rejects(manualSend({...f,checkpoint:async()=>{},send:async()=>{throw Error('duplicate')}}),/déjà exécutée/);
});
test('unassigned or wrong secret rejected; no call before reservation',async()=>{
 const f=fixture();assert.throws(()=>manualTarget(f.config,f.state,{...input,destinationId:'fvt'}),/affecté/);
 let calls=0;await assert.rejects(manualSend({...f,secretName:'DISCORD_WEBHOOK_OTHER',checkpoint:async()=>{},send:async()=>{calls++}}),/incorrect/);
 await assert.rejects(manualSend({...f,checkpoint:async()=>{throw Error('journal failed')},send:async()=>{calls++}}),/journal failed/);assert.equal(calls,0);
});
test('successful manual send clears an already pending automatic delivery',async()=>{
 const f=fixture(),id=deliveryId(input.key,input.destinationId);f.ledger.entries[id]={destinationId:'news',articleKey:input.key,status:'pending',article:f.state.articles[0],attempts:0};
 await manualSend({...f,checkpoint:async()=>{},send:async()=>({ok:true})});assert.equal(f.ledger.entries[id].status,'sent');assert.equal(f.ledger.entries[id].article,undefined);
});
test('uncertain response is not retried automatically; hidden invalid webhook recorded without sending',async()=>{
 const f=fixture(),r=await manualSend({...f,checkpoint:async()=>{},send:async()=>{throw Error('network')}});assert.equal(r.status,'uncertain');
 const g=fixture(),s=await manualSend({...g,webhook:'',checkpoint:async()=>{},send:async()=>{throw Error('should not be called')}});assert.equal(s.status,'failed');
});

test('article blocks and source URL exclusions prohibit manual delivery before any network call',async()=>{
 for(const mode of ['blocked','excluded']){
  const f=fixture();if(mode==='blocked')f.config.blockedArticles=[input.key];else f.config.sources.find(s=>s.id==='fix').excludeUrl=['example.org/a'];
  await assert.rejects(manualSend({...f,checkpoint:async()=>assert.fail('must not reserve'),send:async()=>assert.fail('must not send')}),/bloquée/);
 }
});

test('manual forced send cannot bypass source category filters',()=>{
 const f=fixture(),source=f.config.sources.find(s=>s.id==='fix');
 f.state.articles[0].categories=['Personnes'];source.excludeCategories=['personnes'];
 assert.throws(()=>manualTarget(f.config,f.state,input),/bloquée/);
 source.excludeCategories=[];source.includeCategories=['Actualités'];
 assert.throws(()=>manualTarget(f.config,f.state,input),/bloquée/);
});
