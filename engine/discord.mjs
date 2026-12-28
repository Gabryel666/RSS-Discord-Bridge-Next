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
