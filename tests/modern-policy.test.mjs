import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {formatDiscord,discordRequest} from '../engine/discord.mjs';
import {collectionInterval,plan} from '../engine/core.mjs';
import '../docs/collection-policy.js';
const config=JSON.parse(await readFile(new URL('../config/example.json',import.meta.url)));
test('modern card uses a single V2 container, image at top, title, separator and link button, without embeds/content',()=>{
 const article={title:'Actualités',link:'https://example.org/a',imageUrl:'https://example.org/a.png',sourceName:'Feed',description:'Résumé',publishedAt:'2026-12-28T10:00:00Z'};
 const p=formatDiscord(article,{format:'components',imageLayout:'top',sourcePlacement:'author',showButton:true,silent:true,customFields:[{name:'Source',value:'{{source}}'}]});
 assert.equal(p.flags,32768|4096);assert.equal(p.embeds,undefined);assert.equal(p.content,undefined);assert.equal(p.components.length,1);assert.equal(p.components[0].type,17);
 const children=p.components[0].components;assert.equal(children[0].type,12);assert.equal(children[0].items[0].media.url,article.imageUrl);assert.ok(children.some(c=>c.type===14));assert.equal(children.at(-1).components[0].url,article.link);
 assert.deepEqual(p.allowed_mentions,{parse:[]});assert.equal(discordRequest('https://discord.com/api/webhooks/1/test',p).url.searchParams.get('with_components'),'true');
});
test('modern thumbnail is attached to section; classic supports author/footer icon and custom fields',()=>{
 const a={title:'A',sourceName:'S',imageUrl:'https://example.org/a.png',link:'https://example.org/a'};
 const p=formatDiscord(a,{format:'components',imageLayout:'thumbnail'});assert.equal(p.components[0].components.find(c=>c.type===9).accessory.type,11);
 const e=formatDiscord(a,{sourcePlacement:'author',authorIcon:'https://example.org/icon.png',footerText:'X',footerIcon:'https://example.org/logo.png',thumbnailUrl:'https://example.org/thumbnail.png',customFields:[{name:'Source',value:'{{source}}',inline:true}]}).embeds[0];
 assert.equal(e.author.icon_url,'https://example.org/icon.png');assert.equal(e.footer.icon_url,'https://example.org/logo.png');assert.equal(e.thumbnail.url,'https://example.org/thumbnail.png');assert.equal(e.fields[0].value,'S');
});
test('consolidation retains behavior and collection interval controls all members',()=>{
 const c=structuredClone(config),members=c.sources.filter(s=>s.collectionIds.includes('jdr'));
 c.rules=c.rules.filter(r=>!r.collectionIds.includes('jdr'));
 for(const s of members)c.rules.push({id:'r-'+s.id,name:s.name,sourceIds:[s.id],collectionIds:[],destinationId:'news',mode:'auto',enabled:true,include:[],exclude:[],publishSince:'2026-12-24T10:55:42Z'});
 const article={title:'A',link:'https://example.org/a'},items=Object.fromEntries(members.map(s=>[s.id,[article]]));
 const normalize=rows=>rows.map(r=>[r.sourceId,r.destinationId,r.status,r.mode]).sort();
 const before=normalize(plan(c,items));globalThis.RDBPolicy.consolidate(c);assert.deepEqual(normalize(plan(c,items)),before);
 assert.equal(c.rules.filter(r=>r.collectionIds.includes('jdr')).length,1);assert.equal(c.collections.find(c=>c.id==='jdr').intervalMinutes,30);
 c.collections.find(c=>c.id==='jdr').intervalMinutes=720;assert.equal(collectionInterval(c,members[0]),720);
});
test('heterogeneous source rules are not silently changed',()=>{
 const c=structuredClone(config),members=c.sources.filter(s=>s.collectionIds.includes('jdr'));c.rules=c.rules.filter(r=>!r.collectionIds.includes('jdr'));
 for(const [i,s] of members.entries())c.rules.push({id:'r-'+s.id,name:s.name,sourceIds:[s.id],collectionIds:[],destinationId:'news',mode:'auto',enabled:true,include:[],exclude:i?['beta']:[]});
 globalThis.RDBPolicy.consolidate(c);assert.equal(c.rules.filter(r=>r.sourceIds.some(id=>members.some(s=>s.id===id))).length,2);
});

test('modern card title links to the article independently of the read button',()=>{
 const a={title:'News [update] (v2)',link:'https://example.org/a(b)?x=1&y=2',imageUrl:'https://example.org/image.png'};
 for(const imageLayout of ['top','wide','thumbnail'])for(const showButton of [true,false]){
  const p=formatDiscord(a,{format:'components',imageLayout,linkTitle:true,showButton});
  const children=p.components[0].components;
  const h=(children.find(c=>c.type===9)?.components||children).find(c=>c.type===10&&c.content.startsWith('## '));
  assert.equal(h.content,'## [News \\[update\\] (v2)](https://example.org/a%28b%29?x=1&y=2)');
  assert.equal(children.some(c=>c.type===1),showButton);
 }
 const noLink=formatDiscord(a,{format:'components',linkTitle:false,showButton:true}).components[0].components;
 assert.equal(noLink.find(c=>c.type===10).content,'## News \\[update\\] (v2)');
 assert.equal(noLink.at(-1).components[0].url,a.link);
 const invalid=formatDiscord({...a,link:'javascript:alert(1)'},{format:'components',linkTitle:true}).components[0].components;
 assert.ok(!JSON.stringify(invalid).includes('javascript:'));
});

test('French article dates use DD/MM/YYYY in variables and both Discord formats',()=>{
 const a={title:'Actualités',sourceName:'Le Grog',publishedAt:'2026-02-03T10:00:00Z',link:'https://example.org/a'};
 const style={headerText:'Publication du {{date}}',footerText:'Archive {{date}}',showDate:true,showSource:false};
 const modern=formatDiscord(a,{...style,format:'components'}).components[0].components;
 assert.ok(modern.some(c=>c.content==='**Publication du 03/02/2026**'));
 assert.ok(modern.some(c=>c.content?.includes('Archive 03/02/2026 · 03/02/2026')));
 const classic=formatDiscord(a,style);
 assert.equal(classic.content,'Publication du 03/02/2026');
 assert.equal(classic.embeds[0].footer.text,'Archive 03/02/2026 · 03/02/2026');
 assert.equal(classic.embeds[0].timestamp,undefined);
 const hidden=formatDiscord(a,{format:'components',showDate:false,showSource:false});
 assert.ok(!JSON.stringify(hidden).includes('03/02/2026'));
 const invalid=formatDiscord({...a,publishedAt:'invalid'},style);
 assert.ok(!JSON.stringify(invalid).includes('Invalid Date'));
});

test('optional media link uses the article URL, never the asset URL; YouTube label is explicit',()=>{
 const a={title:'Video',link:'https://www.youtube.com/watch?v=abcdefghijk',imageUrl:'https://example.org/frame.jpg'};
 const p=formatDiscord(a,{format:'components',showMediaLink:true,imageLayout:'wide'});
 assert.ok(p.components[0].components.some(c=>c.type===10&&c.content.includes('[Voir la vidéo ↗](https://www.youtube.com/watch?v=abcdefghijk)')));
 const classic=formatDiscord(a,{format:'embed',showMediaLink:true});
 assert.equal(classic.components[0].components[0].url,a.link);
 const disabled=formatDiscord(a,{format:'components',showMediaLink:false});assert.ok(!JSON.stringify(disabled).includes('Voir la vidéo'));
});
