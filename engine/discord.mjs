import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
export function webhookUrl(value){
 if(typeof value!=='string')throw Error('Webhook absent.');
 const url=new URL(value);
 if(url.protocol!=='https:'||url.hostname!=='discord.com'||url.port||url.username||url.password||url.search||url.hash||!/^\/api\/(?:v\d+\/)?webhooks\/\d{16,22}\/[\w-]{30,200}$/.test(url.pathname))throw Error('URL de webhook Discord non valide.');
 return url;
}
import '../docs/discord-format.js';
export const formatDiscord=globalThis.RDBDiscord.formatDiscord;
export function discordRequest(url,payload){
 const target=new URL(url);if(payload.components?.length)target.searchParams.set('with_components','true');
 return {url:target,options:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),redirect:'error',signal:AbortSignal.timeout(10000)}};
}
export function sendPayload(send,url,payload){const r=discordRequest(url,payload);return send(r.url,r.options);}

// Prefer an article's real illustration when the RSS feed contains only a small thumbnail.
export async function selectArticleImage(article,{source,imageLoader,imageLookup}={}){
 const load=async u=>{try{return u&&imageLoader?await imageLoader(u):null}catch{return null}};
 let file=await load(article.imageUrl);
 const d=file?.dimensions;
 if(article.link&&source?.enrichImages!==false&&imageLookup&&(!file||d&&Math.max(d.width,d.height)<=300)){
  let candidate;try{candidate=await imageLookup(article.link)}catch{}
  if(candidate&&candidate!==article.imageUrl){
   const next=await load(candidate),n=next?.dimensions;
   if(next?.bytes?.length&&(!file||n&&d&&n.width*n.height>=d.width*d.height*1.5)){
    file=next;article.imageUrl=candidate;article.imageSource='article';delete article.imageValidation;
   }
  }
 }
 if(file?.dimensions){article.imageWidth=file.dimensions.width;article.imageHeight=file.dimensions.height;}
 return file;
}
// Fetch a missing illustration at delivery time, then prefer an attachment.
export async function sendArticle({send=fetch,url,article,style={},source,imageLoader,imageLookup}){
 const enabled=style.showImage!==false&&style.format!=='compact';
 if(enabled&&send===fetch&&(!imageLoader||!imageLookup)){const m=await import('./fetch-feed.mjs');imageLoader??=m.downloadImage;imageLookup??=m.fetchPageImage;}
 if(enabled&&!article.imageUrl&&article.link&&source?.enrichImages!==false&&imageLookup){
  article.imageLookupAt=new Date().toISOString();
  try{const found=await imageLookup(article.link);article.imageLookupStatus=found?'found':'not-found';if(found){article.imageUrl=found;article.imageSource='article';}}catch{article.imageLookupStatus='unavailable';}
 }
 const selected=enabled&&article.imageUrl&&imageLoader&&style.imageDeliveryMode!=='remote'?await selectArticleImage(article,{source,imageLoader,imageLookup}):null;
 const payload=formatDiscord(article,style);
 let imageDelivery=enabled?(article.imageUrl?'remote':'missing'):'disabled';
 if(enabled&&article.imageUrl&&imageLoader&&style.imageDeliveryMode!=='remote'&&(payload.embeds?.some(e=>e.image?.url===article.imageUrl||e.thumbnail?.url===article.imageUrl)||payload.components?.[0]?.type===17&&JSON.stringify(payload.components).includes(JSON.stringify(article.imageUrl)))){
  const file=selected;
  if(file?.bytes?.length){
   const attached=structuredClone(payload),original=new URL(article.imageUrl).href;
   function replace(v){if(!v||typeof v!=='object')return;for(const k of Object.keys(v)){if(['image','thumbnail','media'].includes(k)&&v[k]?.url===original)v[k].url='attachment://'+file.filename;else replace(v[k]);}}
   replace(attached);
   attached.attachments=[{id:0,filename:file.filename}];
   const form=new FormData();form.append('payload_json',JSON.stringify(attached));form.append('files[0]',new Blob([file.bytes],{type:file.type}),file.filename);
   const request=discordRequest(url,attached);request.options.body=form;delete request.options.headers['Content-Type'];
   const response=await send(request.url,request.options);
   if(response.ok)return {response,imageDelivery:'attached'};
   // A definite rejection permits one remote-URL fallback; ambiguous errors never retry.
   if(![400,413].includes(response.status))return {response,imageDelivery:'attachment-rejected'};
  }
  imageDelivery='remote-fallback';
 }
 return {response:await sendPayload(send,url,payload),imageDelivery};
}

export async function sendTest(raw,style={},send=fetch){
 const url=webhookUrl(raw);url.searchParams.set('wait','true');
 const message=formatDiscord({title:'Test de connexion réussi',sourceName:'RSS Discord Bridge Next',description:'Ce message confirme que votre destination Discord est configurée. Aucun article RSS n’a été envoyé.',publishedAt:new Date().toISOString()},style);
 let response;try{response=await sendPayload(send,url,message)}catch{throw Error('Connexion Discord impossible.')}
 if(!response.ok)throw Error('Discord a répondu HTTP '+response.status+'.');
 return true;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const config=JSON.parse(await readFile('config/live.json','utf8')),dest=config.destinations.find(d=>d.id===process.env.DEST_ID);
  if(!dest||!/^DISCORD_WEBHOOK_[A-Z0-9_]+$/.test(process.env.SECRET_NAME||'')||dest.secretName!==process.env.SECRET_NAME)throw Error('Destination ou référence de secret inconnue.');
  const style=config.collections.find(c=>c.id===process.env.COLLECTION_ID)?.style||{};
  await sendTest(process.env.WEBHOOK_URL,style);console.log('Message de test accepté par Discord.');
 }catch(e){console.error(e.message);process.exitCode=1}
}
