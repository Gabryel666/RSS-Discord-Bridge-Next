import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {downloadImage,fetchPageImage} from '../engine/fetch-feed.mjs';
import {sendArticle,webhookUrl} from '../engine/discord.mjs';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
async function main(){
try{
 const config=JSON.parse(await readFile('config/live.json','utf8')),state=JSON.parse(await readFile(process.argv[2],'utf8'));
 const source=config.sources.find(s=>s.id==='grog'),collection=config.collections.find(c=>source.collectionIds.includes(c.id));
 const existing=state.articles.find(a=>a.sourceId===source.id&&a.title==="World of Warcraft - DM's screen"&&a.imageUrl)||state.articles.find(a=>a.sourceId===source.id&&a.imageUrl);
 if(!existing||!collection)throw Error('Article ou collection absent');
 const article={...existing,title:'[TEST RSS Bridge · Grog] '+existing.title};
 const style={...collection.style,silent:true};
 const file=await downloadImage(article.imageUrl);if(!file?.bytes?.length)throw Error('Téléchargement impossible');
 console.log('ORIGINAL',JSON.stringify({title:existing.title,format:style.format,imageLayout:style.imageLayout,showImage:style.showImage,deliveryMode:style.imageDeliveryMode,bytes:file.bytes.length,type:file.type,sha256:sha(file.bytes)}));
 const url=webhookUrl(process.env.WEBHOOK_URL);url.searchParams.set('wait','true');
 const attempts=[];
 const result=await sendArticle({article,source,style,url,imageLookup:fetchPageImage,imageLoader:async()=>file,send:async(target,options)=>{
  const response=await fetch(target,options);
  attempts.push({http:response.status,multipart:options.body instanceof FormData});return response;
 }});
 console.log('DISCORD_HTTP',JSON.stringify({attempts,imageDelivery:result.imageDelivery,accepted:result.response.ok}));
 if(!result.response.ok){console.log('DISCORD_REFUSED',result.response.status);process.exitCode=1;return;}
 const message=await result.response.json();
 const gallery=(message.components||[]).flatMap(c=>c.type===17?c.components:[c]).flatMap(c=>c.type===12?(c.items||[]).map(i=>i.media):c.type===9?[c.accessory?.media]:[]).filter(Boolean);
 const attachments=(message.attachments||[]).map(a=>({filename:a.filename,size:a.size,contentType:a.content_type,width:a.width,height:a.height}));
 console.log('DISCORD_MESSAGE',JSON.stringify({messageId:message.id,channelId:message.channel_id,guildId:message.guild_id,flags:message.flags,attachments,media:gallery.map(m=>({width:m.width,height:m.height,contentType:m.content_type,hasProxy:!!m.proxy_url,isCdn:/discordapp\.(com|net)|discord\.com/.test(m.url||''),hasAttachment:!!m.attachment_id}))}));
 const attachment=(message.attachments||[]).find(a=>a.filename===file.filename);
 const cdn=attachment?.url;
 if(!cdn||!gallery.length){console.log('VALIDATION_FAILED: missing attachment or media component');process.exitCode=1;return;}
 const cdnUrl=new URL(cdn);if(cdnUrl.protocol!=='https:'||!['cdn.discordapp.com','media.discordapp.net'].includes(cdnUrl.hostname))throw Error('Unexpected image host');
 const remote=await fetch(cdnUrl,{redirect:'error',signal:AbortSignal.timeout(15000)});
 const bytes=Buffer.from(await remote.arrayBuffer());
 console.log('CDN_CHECK',JSON.stringify({http:remote.status,bytes:bytes.length,matchingOriginal:sha(bytes)===sha(file.bytes),type:remote.headers.get('content-type')}));
 if(!remote.ok||sha(bytes)!==sha(file.bytes)||!attachments.some(a=>a.width>0&&a.height>0)||!gallery.some(a=>a.width>0&&a.height>0))process.exitCode=1;
}catch(e){console.error('Diagnostic interrompu:',e?.name||'Erreur');process.exitCode=1;}

}
await main();
