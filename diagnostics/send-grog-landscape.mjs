import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {downloadImage,fetchPageImage} from '../engine/fetch-feed.mjs';
import {sendArticle,webhookUrl} from '../engine/discord.mjs';
async function main(){
 const config=JSON.parse(await readFile('/tmp/grog-config.json','utf8')),state=JSON.parse(await readFile('/tmp/grog-runtime.json','utf8'));
 const source=config.sources.find(s=>s.id==='grog'),collection=config.collections.find(c=>source.collectionIds.includes(c.id));
 if(!source||!collection||!config.rules.some(r=>r.enabled!==false&&r.collectionIds.includes(collection.id)&&r.destinationId==='news'))throw Error('Destination changed');
 const existing=state.articles.find(a=>a.sourceId===source.id&&a.title==="World of Warcraft - DM's screen"&&a.imageUrl);
 if(!existing)throw Error('Article unavailable');
 const article={...existing,title:'[TEST 0.6.3 · Image paysage] '+existing.title};
 const style={...collection.style,format:'components',imageLayout:'adaptive',imageDeliveryMode:'attachment',showImage:true,silent:true};
 const url=webhookUrl(process.env.WEBHOOK_URL);url.searchParams.set('wait','true');
 let sent=false,hash;
 const result=await sendArticle({article,source,style,url,imageLookup:fetchPageImage,imageLoader:downloadImage,send:async(target,options)=>{
  if(sent)throw Error('No retry in live test');
  if(!(options.body instanceof FormData)||!(article.imageWidth>=1000&&article.imageWidth/article.imageHeight>=1.3))throw Error('Improved landscape attachment not selected');
  const payload=JSON.parse(options.body.get('payload_json'));const gallery=payload.components[0].components.find(c=>c.type===12);if(!gallery?.items?.[0]?.media?.url?.startsWith('attachment://'))throw Error('No landscape gallery');
  const bytes=Buffer.from(await options.body.get('files[0]').arrayBuffer());hash=createHash('sha256').update(bytes).digest('hex');
  console.log('LANDSCAPE',JSON.stringify({width:article.imageWidth,height:article.imageHeight,bytes:bytes.length,source:article.imageUrl,layout:'wide',header:payload.components[0].components[0]?.content}));
  sent=true;return fetch(target,options);
 }});
 console.log('DISCORD_HTTP',JSON.stringify({http:result.response.status,imageDelivery:result.imageDelivery}));
 if(!result.response.ok){process.exitCode=1;return;}
 const message=await result.response.json();
 const media=(message.components||[]).flatMap(c=>c.type===17?c.components:[c]).flatMap(c=>c.type===12?(c.items||[]).map(i=>i.media):[]).find(m=>m.width>0&&m.height>0);
 console.log('DISCORD_MEDIA',JSON.stringify({width:media?.width,height:media?.height,type:media?.content_type,hasAttachment:!!media?.attachment_id}));
 if(!media){process.exitCode=1;return;}
 for(const raw of [media.url,media.proxy_url]){
  if(!raw?.startsWith('https://'))continue;const u=new URL(raw);
  if(!['cdn.discordapp.com','media.discordapp.net'].includes(u.hostname))continue;
  try{const response=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(10000)});const b=Buffer.from(await response.arrayBuffer());const identical=createHash('sha256').update(b).digest('hex')===hash;
   console.log('CDN',JSON.stringify({status:response.status,bytes:b.length,identical}));if(response.ok&&identical)break;
  }catch{console.log('CDN read not available');}
 }
}
try{await main()}catch(e){console.error('Live test stopped:',e.name);process.exitCode=1}
