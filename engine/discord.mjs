import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
export function webhookUrl(value){
 if(typeof value!=='string')throw Error('Webhook absent.');
 const url=new URL(value);
 if(url.protocol!=='https:'||url.hostname!=='discord.com'||url.port||url.username||url.password||url.search||url.hash||!/^\/api\/(?:v\d+\/)?webhooks\/\d{16,22}\/[\w-]{30,200}$/.test(url.pathname))throw Error('URL de webhook Discord non valide.');
 return url;
}
export function formatDiscord(article,style={}){
 const safe=(v,n)=>String(v??'').slice(0,n);
 const title=safe((style.prefix?style.prefix+' · ':'')+(article.title||'Sans titre'),256);
 const url=article.link&&/^https?:\/\//i.test(article.link)?article.link:undefined;
 const fields={allowed_mentions:{parse:[]}};
 if(style.format==='compact'){
   fields.content=[title,url,style.showSource!==false?article.sourceName:null,style.showDescription?safe(article.description,800):null].filter(Boolean).join('\n').slice(0,2000);
   return fields;
 }
 const embed={title,color:/^#[0-9a-f]{6}$/i.test(style.color||'')?parseInt(style.color.slice(1),16):0x41634f};
 if(url)embed.url=url;
 if(style.showDescription!==false&&article.description)embed.description=safe(article.description,1200);
 if(style.showSource!==false&&article.sourceName)embed.footer={text:safe(article.sourceName,200)};
 if(style.showDate!==false&&article.publishedAt&&!Number.isNaN(Date.parse(article.publishedAt)))embed.timestamp=new Date(article.publishedAt).toISOString();
 if(style.showImage!==false&&article.imageUrl&&/^https:\/\//i.test(article.imageUrl)){
   const image={url:article.imageUrl};
   if(style.imageLayout==='top')return {...fields,embeds:[{image,color:embed.color},embed]};
   embed[style.imageLayout==='thumbnail'?'thumbnail':'image']=image;
 }
 return {...fields,embeds:[embed]};
}
export async function sendTest(raw,style={},send=fetch){
 const url=webhookUrl(raw);url.searchParams.set('wait','true');
 const message=formatDiscord({title:'Test de connexion réussi',sourceName:'RSS Discord Bridge Next',description:'Ce message confirme que votre destination Discord est configurée. Aucun article RSS n’a été envoyé.',publishedAt:new Date().toISOString()},style);
 let response;try{response=await send(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(message),redirect:'error',signal:AbortSignal.timeout(10000)})}catch{throw Error('Connexion Discord impossible.')}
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
