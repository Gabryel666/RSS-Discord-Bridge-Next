import http from 'node:http';
import https from 'node:https';
import {lookup} from 'node:dns/promises';
import {isIP} from 'node:net';
import ipaddr from 'ipaddr.js';
import Parser from 'rss-parser';
import {isOwnReleaseFeed,fetchOwnReleases} from './github-releases.mjs';
import '../docs/feed-url.js';

const MAX_BYTES = 3 * 1024 * 1024;
const parser = new Parser({
  customFields: {item: [['media:thumbnail','thumbnail'],['media:content','media'],['media:group','mediaGroup'],['itunes:image','itunesImage'],['content:encoded','encoded'],['image','image'],['description','rawDescription']]},
});
export function publicAddress(address) {
  try { return ipaddr.process(address).range() === 'unicast'; } catch { return false; }
}
export function checkUrl(raw) {
  const u = new URL(raw);
  if (!['http:','https:'].includes(u.protocol) || u.username || u.password ||
      (u.port && u.port !== (u.protocol==='https:'?'443':'80')))
    throw new Error('URL non autorisée : HTTP/HTTPS public uniquement, sans identifiants.');
  return u;
}
async function resolvePublic(u) {
  const hostname=u.hostname.replace(/^\[|\]$/g,'');
  const results=isIP(hostname)?[{address:hostname,family:isIP(hostname)}]:await lookup(hostname,{all:true,verbatim:true});
  if (!results.length || results.some(x=>!publicAddress(x.address))) throw new Error('Adresse réseau privée ou réservée interdite.');
  return results[0];
}
function request(u,ip,headers,{probe=false,binary=false}={}){
  return new Promise((resolve,reject)=>{
    const lib=u.protocol==='https:'?https:http;
    const req=lib.get(u,{headers:{'User-Agent':'RSS-Discord-Bridge-Next/0.2 (+https://github.com/Gabryel666/RSS-Discord-Bridge-Next)','Accept':'application/rss+xml, application/atom+xml, application/xml, text/xml, */*;q=0.1','Accept-Encoding':'identity',...headers},autoSelectFamily:false,lookup:(_host,options,cb)=>options.all?cb(null,[ip]):cb(null,ip.address,ip.family)},res=>{
      const status=res.statusCode||0;
      if ([301,302,303,307,308].includes(status)||status===304||(status!==200&&!(probe&&status===206))){res.destroy();resolve({status,headers:res.headers});return}
      if (res.headers['content-encoding'] && res.headers['content-encoding']!=='identity'){res.destroy();reject(new Error('Encodage de réponse non pris en charge.'));return;}
      let size=0; const chunks=[];
      res.on('data',chunk=>{size+=chunk.length;if(probe){chunks.push(chunk.subarray(0,64));if(size>=32){resolve({status,headers:res.headers,bytes:Buffer.concat(chunks).subarray(0,64)});res.destroy();}return;}if(size>MAX_BYTES){req.destroy(new Error('Flux trop volumineux (3 Mio maximum).'));return;}chunks.push(chunk)});
      res.on('error',reject);res.on('end',()=>resolve({status,headers:res.headers,...(probe?{bytes:Buffer.concat(chunks).subarray(0,64)}:binary?{bytes:Buffer.concat(chunks)}:{body:Buffer.concat(chunks).toString('utf8')})}));
    });
    const timer=setTimeout(()=>req.destroy(new Error('Délai de téléchargement dépassé.')),12000);
    req.on('error',reject); req.on('close',()=>clearTimeout(timer));
  });
}
export async function resolveFeedUrl(raw){
 const normalized=globalThis.RDBFeedUrl.normalize(raw);
 if(!normalized.resolve)return normalized.url;
 let u=checkUrl(normalized.url);
 for(let n=0;n<4;n++){
  if(u.protocol!=='https:'||!['youtube.com','www.youtube.com','m.youtube.com'].includes(u.hostname))throw Error('Résolution YouTube impossible : utilisez le lien /channel/UC…');
  const r=await request(u,await resolvePublic(u),{Accept:'text/html, application/xhtml+xml'});
  if([301,302,303,307,308].includes(r.status)&&r.headers.location){u=checkUrl(new URL(r.headers.location,u).href);continue;}
  if(r.status===200){const feed=globalThis.RDBFeedUrl.youtubeFeedFromHtml(r.body);if(feed)return feed;}
  break;
 }
 throw Error('Résolution YouTube impossible : utilisez le lien /channel/UC…');
}
export async function fetchFeed(raw,conditional={}){
  raw=await resolveFeedUrl(raw);
  if(process.env.RSS_RELEASES_TOKEN&&isOwnReleaseFeed(raw,process.env.GITHUB_REPOSITORY))return {...await fetchOwnReleases(raw,conditional),resolvedUrl:raw};
  let u=checkUrl(raw);let headers={};
  if(conditional.etag)headers['If-None-Match']=conditional.etag;
  if(conditional.lastModified)headers['If-Modified-Since']=conditional.lastModified;
  for(let n=0;n<5;n++){
    const ip=await resolvePublic(u);
    const r=await request(u,ip,headers);
    if([301,302,303,307,308].includes(r.status)){
      if(!r.headers.location)throw Error('Redirection sans destination.');
      const next=checkUrl(new URL(r.headers.location,u).href);
      if(next.origin!==u.origin)headers={};
      u=next;continue;
    }
    if(r.status===304)return {resolvedUrl:raw,notModified:true,etag:r.headers.etag||conditional.etag,lastModified:r.headers['last-modified']||conditional.lastModified};
    if(r.status!==200)throw Error('HTTP '+r.status);
    const feed=await parseFeed(r.body,u.href);
    return {...feed,resolvedUrl:raw,etag:r.headers.etag,lastModified:r.headers['last-modified']};
  }
  throw Error('Trop de redirections.');
}
function clean(s,max){return String(s??'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,max)}
function link(s,base){try{const u=new URL(s,base);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:''}catch{return ''}}
export function imageUrl(item,base){
  const values=[];
  function gather(value,depth=0){
    if(depth>4||!value)return;
    if(Array.isArray(value)){for(const v of value)gather(v,depth+1);return}
    if(typeof value==='object'){
      if(value.$)gather(value.$,depth+1);
      const u=value.url||value.href;
      if(typeof u==='string'&&(!value.type||String(value.type).startsWith('image/'))&&(!value.medium||value.medium==='image'))values.push(u);
      for(const field of ['media:thumbnail','media:content','thumbnail'])if(value[field])gather(value[field],depth+1);
    }
  }
  for(const v of [item.media,item.mediaGroup,item.thumbnail,item.itunesImage,item.image]){if(typeof v==='string')values.push(v);else gather(v);}
  if(item.enclosure?.type?.startsWith('image/'))gather(item.enclosure);
  const html=[item.encoded,item.content,item.summary,item.rawDescription].filter(Boolean).join(' ');
  for(const tag of html.matchAll(/<img\b[^>]*>/gi)){
    const a=attributes(tag[0]);
    if(Number(a.width)>0&&Number(a.width)<100||Number(a.height)>0&&Number(a.height)<80)continue;
    values.push(a['data-src'],a['data-original'],a.src);
  }
  return chooseImage(values,base);
}
export function chooseImage(values,base){
  for(const value of values){
    if(typeof value!=='string'||!value.trim())continue;
    try{
      const u=new URL(value.replace(/&amp;/gi,'&'),base), host=u.hostname.replace(/^\[|\]$/g,'').toLowerCase();
      if(u.protocol!=='https:'||u.username||u.password||u.port||host==='localhost'||/\.(?:localhost|local|internal|test)$/.test(host)||!host.includes('.')||isIP(host)&&!publicAddress(host))continue;
      if(host==='avatars.githubusercontent.com'||/(?:\b(?:pixel|spacer|tracking|avatar|favicon|logo)\b)/i.test(u.pathname)||/^(?:logo|favicon|avatar|spacer|tracking|pixel)/i.test(u.pathname.split('/').at(-1)))continue;
      if(u.href.length<=2048)return u.href;
    }catch{}
  }
  return null;
}
function attributes(tag){
 const out={};for(const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g))out[m[1].toLowerCase()]=m[2]??m[3]??m[4];return out;
}
export function pageImage(html,base){
 const values={};
 for(const m of String(html).matchAll(/<meta\b[^>]*>/gi)){
  const a=attributes(m[0]),key=(a.property||a.name||'').toLowerCase();
  if(['og:image','og:image:secure_url','og:image:url','twitter:image','twitter:image:src'].includes(key)&&a.content&&!values[key])values[key]=a.content;
 }
 const metadata=chooseImage(['og:image:secure_url','og:image','og:image:url','twitter:image','twitter:image:src'].map(k=>values[k]),base);if(metadata)return metadata;
 const candidates=[];
 function structured(v,depth=0){if(!v||depth>8)return;if(Array.isArray(v)){v.slice(0,30).forEach(x=>structured(x,depth+1));return;}if(typeof v!=='object')return;for(const k of ['image','thumbnailUrl']){const a=Array.isArray(v[k])?v[k]:[v[k]];for(const x of a)if(typeof x==='string')candidates.push(x);else if(x&&typeof x==='object')candidates.push(x.contentUrl,x.url);}for(const k of ['@graph','mainEntity','mainEntityOfPage'])structured(v[k],depth+1);}
 for(const m of String(html).matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){try{structured(JSON.parse(m[1]))}catch{}}
 const rich=chooseImage(candidates,base);if(rich)return rich;
 for(const m of String(html).matchAll(/<(article|main)\b[^>]*>([\s\S]*?)<\/\1>/gi))for(const tag of m[2].matchAll(/<img\b[^>]*>/gi)){const a=attributes(tag[0]);if(Number(a.width)>0&&Number(a.width)<160||Number(a.height)>0&&Number(a.height)<100)continue;candidates.push(a['data-src'],a['data-original'],a.src);}
 return chooseImage(candidates,base);
}
export async function fetchPageImage(raw){
 let u=checkUrl(raw);
 for(let n=0;n<4;n++){
  const r=await request(u,await resolvePublic(u),{Accept:'text/html, application/xhtml+xml'});
  if([301,302,303,307,308].includes(r.status)&&r.headers.location){u=checkUrl(new URL(r.headers.location,u).href);continue;}
  if(r.status!==200||!/(text\/html|application\/xhtml\+xml)/i.test(r.headers['content-type']||''))return null;
  return pageImage(r.body,u.href);
 }
 return null;
}
export function isImageBytes(bytes){
 const b=Buffer.from(bytes||[]);
 return b.length>=12&&(b[0]===0xff&&b[1]===0xd8&&b[2]===0xff||b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||
  ['GIF87a','GIF89a'].includes(b.subarray(0,6).toString('ascii'))||b.subarray(0,4).toString('ascii')==='RIFF'&&b.subarray(8,12).toString('ascii')==='WEBP'||
  b.subarray(4,8).toString('ascii')==='ftyp'&&['avif','avis'].includes(b.subarray(8,12).toString('ascii')));
}
// Read dimensions from actual bytes, never from untrusted URL names.
export function imageDimensions(bytes){
 const b=Buffer.from(bytes||[]);
 if(!isImageBytes(b))return null;
 const dims=(width,height)=>width>0&&height>0&&width<=30000&&height<=30000?{width,height}:null;
 if(b[0]===137&&b.length>=24)return dims(b.readUInt32BE(16),b.readUInt32BE(20));
 if(b.subarray(0,3).toString()==='GIF')return dims(b.readUInt16LE(6),b.readUInt16LE(8));
 if(b[0]===255){
  for(let p=2;p+8<b.length;){
   if(b[p++]!==255)return null;while(b[p]===255)p++;const marker=b[p++];
   if(marker===216||marker===217||marker===1||(marker>=208&&marker<=215))continue;
   if(p+2>b.length)return null;const length=b.readUInt16BE(p);if(length<2||p+length>b.length)return null;
   if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)&&length>=7)return dims(b.readUInt16BE(p+5),b.readUInt16BE(p+3));
   p+=length;
  }
 }
 if(b.length>=30&&b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WEBP'){
  if(b.subarray(12,16).toString()==='VP8X')return dims(1+b.readUIntLE(24,3),1+b.readUIntLE(27,3));
  if(b.subarray(12,16).toString()==='VP8L')return dims(1+((b[21]|b[22]<<8)&0x3fff),1+((b[22]>>6|b[23]<<2|b[24]<<10)&0x3fff));
  if(b.subarray(12,16).toString()==='VP8 '&&b[23]===157&&b[24]===1&&b[25]===42)return dims(b.readUInt16LE(26)&0x3fff,b.readUInt16LE(28)&0x3fff);
 }
 return null;
}
// Same public-address pinning and size bound as feed downloads.
export async function downloadImage(raw){
 let u=checkUrl(raw);if(u.protocol!=='https:')return null;
 for(let n=0;n<4;n++){
  const r=await request(u,await resolvePublic(u),{Accept:'image/webp,image/png,image/jpeg,image/gif,image/avif'},{binary:true});
  if([301,302,303,307,308].includes(r.status)&&r.headers.location){u=checkUrl(new URL(r.headers.location,u).href);if(u.protocol!=='https:')return null;continue;}
  const b=r.bytes;if(r.status!==200||!isImageBytes(b))return null;
  const ext=b[0]===255?'jpg':b[0]===137?'png':b.subarray(0,3).toString()==='GIF'?'gif':b.subarray(0,4).toString()==='RIFF'?'webp':'avif';
  return {bytes:b,type:'image/'+(ext==='jpg'?'jpeg':ext),filename:'article.'+ext,dimensions:imageDimensions(b)};
 }
 return null;
}
export async function probeImage(raw){
 let u=checkUrl(raw);if(u.protocol!=='https:')throw Error('Illustration HTTPS requise.');
 for(let n=0;n<4;n++){
  const r=await request(u,await resolvePublic(u),{Accept:'image/avif,image/webp,image/png,image/jpeg,image/gif',Range:'bytes=0-65535'},{probe:true});
  if([301,302,303,307,308].includes(r.status)&&r.headers.location){u=checkUrl(new URL(r.headers.location,u).href);if(u.protocol!=='https:')throw Error('Redirection non HTTPS');continue;}
  if(![200,206].includes(r.status))return {status:'unavailable',reason:'HTTP '+r.status};
  return isImageBytes(r.bytes)?{status:'verified',reason:'Format image reconnu'}:{status:'unavailable',reason:'Réponse sans image reconnue'};
 }
 return {status:'unavailable',reason:'Trop de redirections'};
}
export async function parseFeed(xml,base){
  if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('Déclaration XML DTD ou ENTITY interdite.');
  if(!/<(?:[\w-]+:)?(?:rss|feed|RDF)(?:\s|>)/i.test(xml))throw Error('Le document ne ressemble pas à un flux RSS ou Atom.');
  const result=await parser.parseString(xml);
  const items=(result.items||[]).slice(0,200).map(x=>{
    const d=x.isoDate||x.pubDate;const time=d?Date.parse(d):NaN;
    return {title:clean(x.title,400)||'Sans titre',link:x.link?link(x.link,base):'',guid:clean(x.guid||x.id,1000),imageUrl:imageUrl(x,x.link?link(x.link,base)||base:base),description:clean(x.contentSnippet||x.summary||x.content,1200),publishedAt:Number.isFinite(time)?new Date(time).toISOString():null,categories:(x.categories||[]).filter(s=>typeof s==='string').slice(0,20).map(s=>clean(s,100))};
  });
  return {title:clean(result.title,200),items};
}
