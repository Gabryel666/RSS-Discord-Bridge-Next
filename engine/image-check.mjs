import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {fetchPageImage,probeImage,chooseImage,downloadImage} from './fetch-feed.mjs';
import {selectArticleImage} from './discord.mjs';
export async function verifyArticleImage(article,{lookup=fetchPageImage,probe=probeImage,imageLoader=probe===probeImage?downloadImage:null,now=new Date()}={}){
 if(imageLoader&&article.imageUrl)await selectArticleImage(article,{imageLoader,imageLookup:lookup});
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
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  if(!process.env.GITHUB_ACTIONS)throw Error('Vérification réservée à GitHub Actions.');
  const dir=process.argv[2],file=join(dir,'status.json'),state=JSON.parse(await readFile(file,'utf8'));
  const article=state.articles.find(a=>a.sourceId===process.env.SOURCE_ID&&a.key===process.env.ARTICLE_KEY);
  if(!article)throw Error('Article absent du journal.');
  const result=await verifyArticleImage(article);
  const source=state.sources[article.sourceId];
  if(source?.feedKeys)source.imageCount=source.feedKeys.filter(key=>state.articles.some(a=>a.sourceId===article.sourceId&&a.key===key&&a.imageUrl)).length;
  await writeFile(file,JSON.stringify(state,null,2)+'\n');
  const git=(...args)=>execFileSync('git',['-C',dir,...args],{stdio:['ignore','pipe','pipe']});
  git('add','status.json');git('commit','-m','Verify one article illustration');git('push','origin','HEAD:runtime');
  console.log(result.status+' · '+result.reason);
 }catch{console.error('Vérification interrompue ; aucun message Discord envoyé.');process.exitCode=1;}
}
