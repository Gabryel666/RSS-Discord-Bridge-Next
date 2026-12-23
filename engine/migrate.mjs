import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { validate } from './core.mjs';
function id(prefix, text) { return prefix + '-' + createHash('sha256').update(text).digest('hex').slice(0,12); }
export function migrate(feeds) {
 const config = {schemaVersion:1, settings:{language:'fr', defaultIntervalMinutes:30, publishEnabled:false}, sources:[], collections:[], destinations:[], rules:[]};
 const names = new Map();
 for (const [name, feed] of Object.entries(feeds)) {
   if (!feed || typeof feed.url !== 'string' || typeof feed.webhookKey !== 'string' || !feed.webhookKey.trim()) throw new Error('Invalid legacy feed: ' + name);
   if (!names.has(feed.webhookKey)) {
     const key = feed.webhookKey, c=id('collection',key), d=id('destination',key);
     names.set(key,{c,d});
     config.collections.push({id:c,name:key});
     config.destinations.push({id:d,name:key,secretName:'DISCORD_WEBHOOK_'+createHash('sha256').update(key).digest('hex').slice(0,12).toUpperCase(),enabled:false});
     config.rules.push({id:id('rule',key),name:key,sourceIds:[],collectionIds:[c],destinationId:d,mode:'simulation',enabled:true,include:[],exclude:[]});
   }
   config.sources.push({id:id('source',name),name,url:feed.url,intervalMinutes:30,collectionIds:[names.get(feed.webhookKey).c],enabled:true,firstSync:'future'});
 }
 const errors=validate(config); if(errors.length) throw new Error(errors.join('; '));
 return config;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
 const [input,output] = process.argv.slice(2);
 if(!input || !output) throw new Error('Usage: npm run migrate -- feeds.json config.local.json');
 const config=migrate(JSON.parse(await readFile(input,'utf8')));
 await writeFile(output,JSON.stringify(config,null,2)+'\n',{flag:'wx'});
 console.log('Migrated '+config.sources.length+' sources; destinations disabled, no publication possible.');
}
