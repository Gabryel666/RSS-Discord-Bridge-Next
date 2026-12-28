import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fetchFeed,fetchPageImage,probeImage,downloadImage} from '../engine/fetch-feed.mjs';
import {sendArticle} from '../engine/discord.mjs';
const config=JSON.parse(await readFile('config/live.json','utf8')),state=JSON.parse(await readFile(process.argv[2],'utf8'));
const source=config.sources.find(s=>s.id==='grog'),style=config.collections.find(c=>source.collectionIds.includes(c.id)).style;
const entries=state.articles.filter(a=>a.sourceId===source.id&&a.imageUrl).slice(0,4);
function jpegDimensions(bytes){
 if(bytes[0]!==255||bytes[1]!==216)return null;
 for(let p=2;p+8<bytes.length;){
  if(bytes[p++]!==255)return null;
  while(bytes[p]===255)p++;
  const marker=bytes[p++];
  if(marker===216||marker===217||marker===1||(marker>=208&&marker<=215))continue;
  const length=bytes.readUInt16BE(p);if(length<2)return null;
  if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker))return {width:bytes.readUInt16BE(p+5),height:bytes.readUInt16BE(p+3)};
  p+=length;
 }
 return null;
}
try{
 const feed=await fetchFeed(source.url);
 console.log('FEED',JSON.stringify({items:feed.items.length,images:feed.items.filter(x=>x.imageUrl).length,first:feed.items.slice(0,4).map(x=>({title:x.title,imageUrl:x.imageUrl}))}));
}catch(e){console.log('FEED_ERROR',e.message)}
for(const article of entries){
 const out={title:article.title,link:article.link,image:article.imageUrl};
 try{out.probe=await probeImage(article.imageUrl)}catch(e){out.probeError=e.message}
 let file;
 try{file=await downloadImage(article.imageUrl);out.download=file?{type:file.type,size:file.bytes.length,dimensions:jpegDimensions(file.bytes),sha256:createHash('sha256').update(file.bytes).digest('hex'),jpegEnd:file.bytes.subarray(-2).toString('hex')}:null}catch(e){out.downloadError=e.message}
 try{out.pageImage=await fetchPageImage(article.link)}catch(e){out.pageError=e.message}
 try{
 const result=await sendArticle({article,source,style,url:'https://discord.com/api/webhooks/invalid?wait=true',imageLookup:fetchPageImage,imageLoader:async()=>file,send:async(url,options)=>{
  const multipart=options.body instanceof FormData;
  const payload=JSON.parse(multipart?options.body.get('payload_json'):options.body);
  out.wire={multipart,filename:multipart?options.body.get('files[0]')?.name:null,fileSize:multipart?options.body.get('files[0]')?.size:null,media:payload.components?.[0]?.components?.filter(c=>c.type===12||c.type===9).map(c=>c.items?.map(i=>i.media)||c.accessory?.media),attachments:payload.attachments,flags:payload.flags};return {ok:true,status:200};
 }});
 out.imageDelivery=result.imageDelivery;
 }catch(e){out.payloadError=e.message}
 console.log('ARTICLE',JSON.stringify(out));
}
