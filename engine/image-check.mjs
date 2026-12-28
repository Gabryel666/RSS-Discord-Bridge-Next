import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {fetchPageImage,probeImage,chooseImage,downloadImage} from './fetch-feed.mjs';
import {selectArticleImage} from './discord.mjs';
export async function verifyArticleImage(article,{lookup=fetchPageImage,probe=probeImage,imageLoader=probe===probeImage?downloadImage:null,now=new Date()}={}){
 if(imageLoader)await selectArticleImage(article,{imageLoader,imageLookup:lookup});
 const run=async url=>{try{return await probe(url)}catch{return {status:'unavailable',reason:'Téléchargement impossible ou adresse interdite'}}};
 const original=chooseImage([article.imageUrl],article.link);
 let result=original?await run(original):{status:'not-found',reason:'Aucune image enregistrée'};
 if(result.status!=='verified'&&article.link){
  let candidate;try{candidate=chooseImage([await lookup(article.link)],article.link);}catch{}
  article.imageLookupAt=now.toISOString();
  article.imageLookupStatus=candidate?'found':'not-found';
  if(candidate&&candidate!==original){
   const next=await run(candidate);
   if(next.status==='verified'||!original){article.imageUrl=candidate;article.imageSource='article';result=next;}
  }
 }
 article.imageValidation={...result,checkedAt:now.toISOString()};
 return article.imageValidation;
}
// Refresh only stored articles, without enqueueing or publishing anything.
export async function refreshSourceImages(state,sourceId,{verify=verifyArticleImage,requestId='',now=()=>Date.now(),checkpoint=async()=>{},deadline=12*60000,parallel=6}={}){
 const source=sourceId==='*'?state:state.sources[sourceId];if(!source)throw Error('Source absente du journal.');
 const articles=state.articles.filter(a=>sourceId==='*'||a.sourceId===sourceId).sort((a,b)=>String(a.imageValidation?.checkedAt||'').localeCompare(String(b.imageValidation?.checkedAt||'')));
 const start=now(),report={requestId,total:articles.length,checked:0,verified:0,improved:0,missing:0,status:'running',startedAt:new Date(start).toISOString()};
 source.imageRefresh=report;
 for(let i=0;i<articles.length&&now()-start<deadline;i+=parallel){
  await Promise.all(articles.slice(i,i+parallel).map(async a=>{
   const before=a.imageUrl;let result;
   try{result=await verify(a);}catch{result={status:'unavailable'};}
   report.checked++;if(result.status==='verified')report.verified++;else report.missing++;
   if(a.imageUrl&&a.imageUrl!==before)report.improved++;
  }));
  if(report.checked%30===0)await checkpoint();
 }
 report.status=report.checked===report.total?'completed':'partial';report.finishedAt=new Date(now()).toISOString();
 for(const [id,s] of Object.entries(state.sources))if((sourceId==='*'||id===sourceId)&&s.feedKeys)s.imageCount=s.feedKeys.filter(key=>state.articles.some(a=>a.sourceId===id&&a.key===key&&a.imageUrl)).length;
 await checkpoint();return report;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  if(!process.env.GITHUB_ACTIONS)throw Error('Vérification réservée à GitHub Actions.');
  const dir=process.argv[2],file=join(dir,'status.json'),state=JSON.parse(await readFile(file,'utf8'));
  const git=(...args)=>execFileSync('git',['-C',dir,...args],{stdio:['ignore','pipe','pipe']});
  const checkpoint=async()=>{
   await writeFile(file,JSON.stringify(state,null,2)+'\n');
   git('add','status.json');if(!git('diff','--cached','--name-only').toString().trim())return;
   git('commit','-m','Refresh article illustrations');git('push','origin','HEAD:runtime');
  };
  if(!process.env.ARTICLE_KEY){
   const report=await refreshSourceImages(state,process.env.SOURCE_ID,{requestId:process.env.REQUEST_ID,checkpoint});
   console.log(JSON.stringify(report));
  }else{
   const article=state.articles.find(a=>a.sourceId===process.env.SOURCE_ID&&a.key===process.env.ARTICLE_KEY);
   if(!article)throw Error('Article absent du journal.');
   const result=await verifyArticleImage(article);
   const source=state.sources[article.sourceId];
   if(source?.feedKeys)source.imageCount=source.feedKeys.filter(key=>state.articles.some(a=>a.sourceId===article.sourceId&&a.key===key&&a.imageUrl)).length;
   await checkpoint();console.log(result.status+' · '+result.reason);
  }
 }catch{console.error('Vérification interrompue ; aucun message Discord envoyé.');process.exitCode=1;}
}
