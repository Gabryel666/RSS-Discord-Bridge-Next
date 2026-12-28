import test from 'node:test';
import assert from 'node:assert/strict';
import sodium from 'libsodium-wrappers';
import {formatDiscord,webhookUrl,sendTest} from '../engine/discord.mjs';
const hook='https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz1234567890';
test('validates webhook, rejects lookalikes, redirects, credentials and query',()=>{assert.equal(webhookUrl(hook).hostname,'discord.com');for(const s of ['https://discord.com.evil.example/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz1234567890',hook+'?x=1',hook.replace('https://','http://'),hook.replace('discord.com','user:pass@discord.com')])assert.throws(()=>webhookUrl(s))});
test('Discord embed uses collection style and disables mentions',()=>{const p=formatDiscord({title:'Title',link:'https://example.org/a',description:'Description',sourceName:'Feed',imageUrl:'https://example.org/a.png'},{color:'#d4ae73',prefix:'News'});assert.equal(p.embeds[0].color,0xd4ae73);assert.equal(p.embeds[0].title,'News · Title');assert.deepEqual(p.allowed_mentions,{parse:[]});assert.equal(p.embeds[0].image.url,'https://example.org/a.png');assert.ok(formatDiscord({title:'x'},{format:'compact'}).content)});
test('test message posts only to validated URL and does not follow redirects',async()=>{let calls=0;await sendTest(hook,{},async(url,params)=>{calls++;assert.equal(url.hostname,'discord.com');assert.equal(url.searchParams.get('wait'),'true');assert.equal(params.redirect,'error');assert.equal(JSON.parse(params.body).embeds[0].title,'Test de connexion réussi');return {ok:true}});assert.equal(calls,1);await assert.rejects(sendTest(hook,{},async()=>({ok:false,status:404})),/HTTP 404/)});
test('libsodium sealed box encryption roundtrip',async()=>{await sodium.ready;const pair=sodium.crypto_box_keypair();const ciphertext=sodium.crypto_box_seal(hook,pair.publicKey);const plain=sodium.crypto_box_seal_open(ciphertext,pair.publicKey,pair.privateKey);assert.equal(sodium.to_string(plain),hook);assert.notEqual(sodium.to_base64(ciphertext,sodium.base64_variants.ORIGINAL),hook)});

test('image layouts: top separate embed, wide default, thumbnail and hidden',()=>{const a={title:'T',imageUrl:'https://example.org/a.png'};assert.equal(formatDiscord(a,{imageLayout:'top'}).embeds[0].image.url,a.imageUrl);assert.equal(formatDiscord(a,{imageLayout:'top'}).embeds[1].title,'T');assert.equal(formatDiscord(a,{imageLayout:'thumbnail'}).embeds[0].thumbnail.url,a.imageUrl);assert.equal(formatDiscord(a,{showImage:false}).embeds[0].image,undefined)});
test('shared embed layout supports author, custom footer, categories, limit and non-clickable title',()=>{
 const a={title:'News',sourceName:'Feed',description:'x'.repeat(500),categories:['JDR'],link:'https://example.org/a'};
 const p=formatDiscord(a,{sourcePlacement:'author',footerText:'Ma veille',descriptionLimit:200,showCategories:true,linkTitle:false});
 assert.equal(p.embeds[0].author.name,'Feed');assert.equal(p.embeds[0].footer.text,'Ma veille');assert.equal(p.embeds[0].description.length,200);assert.equal(p.embeds[0].fields[0].value,'JDR');assert.equal(p.embeds[0].url,undefined);
});
