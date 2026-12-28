import {createHash} from 'node:crypto';
import {webhookUrl} from '../engine/discord.mjs';
try{
 const url=webhookUrl(process.env.WEBHOOK_URL);url.pathname+='/messages/1587095799966474252';
 const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(15000)});
 console.log('GET_STATUS',response.status);
 if(!response.ok){console.log('GET_FAILED',response.status);process.exit(1);}
 const message=await response.json();
 const gallery=(message.components||[]).flatMap(c=>c.type===17?c.components:[c]).flatMap(c=>c.type===12?(c.items||[]).map(i=>i.media):c.type===9?[c.accessory?.media]:[]).filter(Boolean);
 console.log('GALLERY',JSON.stringify(gallery.map(m=>({width:m.width,height:m.height,hasAttachment:!!m.attachment_id,hasURL:!!m.url,hasProxy:!!m.proxy_url,contentType:m.content_type}))));
 const media=gallery.find(m=>m.width>0&&m.height>0);
 if(!media){console.log('MEDIA_UNAVAILABLE');process.exit(1);}
 console.log('MEDIA',JSON.stringify({width:media.width,height:media.height,contentType:media.content_type,hasAttachment:!!media.attachment_id,hasProxy:!!media.proxy_url}));
 process.exitCode=1;
 for(const raw of [media.url,media.proxy_url]){
  if(!raw?.startsWith('https://'))continue;const u=new URL(raw);
  if(!['cdn.discordapp.com','media.discordapp.net'].includes(u.hostname))continue;
  const r=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(15000)});const bytes=Buffer.from(await r.arrayBuffer());
  const match=createHash('sha256').update(bytes).digest('hex')==='29f6d334fe9fdb22ae0c566ad7c9ef3b8ad61b58e018a70ffabbf64b862addf9';
  console.log('CDN',JSON.stringify({host:u.hostname,http:r.status,bytes:bytes.length,type:r.headers.get('content-type'),matchingOriginal:match}));
  if(r.ok&&match){console.log('VALIDATED: the attached Grog JPEG is downloadable from Discord and byte-identical');process.exitCode=0;break;}process.exitCode=1;
 }
}catch(e){console.error('Read-only test failed:',e?.name||'Error');process.exitCode=1;}
