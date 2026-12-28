import test from 'node:test';
import assert from 'node:assert/strict';
import {sendArticle} from '../engine/discord.mjs';
const url='https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz1234567890?wait=true';
const article=()=>({title:'News',link:'https://example.org/article',sourceName:'Feed'});
const file={bytes:Buffer.from([1,2,3]),type:'image/png',filename:'article.png'};
test('new article gets a missing image before both classic and modern sends',async()=>{
 for(const format of ['embed','components']){
  const a=article();let calls=0;
  const r=await sendArticle({url,article:a,style:{format},imageLookup:async()=> 'https://example.org/hero.png',imageLoader:async()=>file,send:async(target,opts)=>{
   calls++;assert.equal(target.searchParams.get('wait'),'true');assert.ok(opts.body instanceof FormData);
   const p=JSON.parse(opts.body.get('payload_json'));assert.equal(p.attachments[0].filename,'article.png');
   assert.match(JSON.stringify(p),/attachment:\/\/article.png/);assert.equal(opts.body.get('files[0]').size,3);
   return {ok:true,status:200};
  }});
  assert.equal(calls,1);assert.equal(r.imageDelivery,'attached');assert.equal(a.imageSource,'article');
 }
});
test('attachment fallback only after definitive refusal, no retry after ambiguous response',async()=>{
 for(const status of [400,413,429,500]){
  const a={...article(),imageUrl:'https://example.org/hero.png'};let calls=0;
  const r=await sendArticle({url,article:a,imageLoader:async()=>file,send:async(_,opts)=>{
   if(++calls===1)return {ok:false,status};assert.equal(JSON.parse(opts.body).embeds[0].image.url,a.imageUrl);return {ok:true,status:200};
  }});
  assert.equal(calls,[400,413].includes(status)?2:1);assert.equal(r.imageDelivery,[400,413].includes(status)?'remote-fallback':'attachment-rejected');
 }
});
test('respect disabled image and direct URL preference',async()=>{
 const a={...article(),imageUrl:'https://example.org/hero.png'};
 for(const style of [{showImage:false},{format:'compact'},{imageDeliveryMode:'remote'}]){
  const r=await sendArticle({url,article:a,style,imageLoader:async()=>assert.fail('download disabled'),send:async(_,o)=>{assert.equal(typeof o.body,'string');return {ok:true,status:200}}});assert.ok(r.response.ok);
 }
});
