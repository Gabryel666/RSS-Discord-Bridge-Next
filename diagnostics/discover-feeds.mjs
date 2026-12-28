import {resolveFeedUrl,fetchFeed} from '../engine/fetch-feed.mjs';
const cases=[
 ['Korben IA index.xml','https://korben.info/categories/intelligence-artificielle/index.xml'],
 ['Korben IA feed','https://korben.info/categories/intelligence-artificielle/feed'],
 ['Korben IA rss.xml','https://korben.info/categories/intelligence-artificielle/rss.xml'],
 ['Korben général','https://korben.info/feedfull'],
 ['GitHub','https://github.com/Gabryel666/RSS-Discord-Bridge-Next'],
 ['GitLab','https://gitlab.com/gitlab-org/gitlab-runner'],
 ['YouTube handle','https://www.youtube.com/@GoogleDevelopers'],
 ['YouTube ID','https://www.youtube.com/channel/UC_x5XG1OV2P6uZZ5FSM9Ttw']
];
await Promise.all(cases.map(async ([name,url])=>{
 try{const resolved=await resolveFeedUrl(url);const result=await fetchFeed(resolved);console.log('RESULT',JSON.stringify({name,url:resolved,title:result.title,count:result.items?.length,items:result.items?.slice(0,2).map(a=>({title:a.title,categories:a.categories,hasImage:!!a.imageUrl}))}));}
 catch(e){console.log('ERROR',JSON.stringify({name,error:e.message}));}
}));

import {refreshSourceImages} from '../engine/image-check.mjs';
const a=await fetchFeed('https://www.legrog.org/informations/syndication/accueil'),b=await fetchFeed('https://korben.info/categories/intelligence-artificielle/feed');
const state={sources:{grog:{},korben:{}},articles:[...a.items.slice(0,4).map((x,i)=>({...x,key:'g'+i,sourceId:'grog'})),...b.items.slice(0,2).map((x,i)=>({...x,key:'k'+i,sourceId:'korben'}))]};
const result=await refreshSourceImages(state,'*',{requestId:'diagnostic-no-publish'});
console.log('BULK',JSON.stringify(result));
console.log('BULK_IMAGES',JSON.stringify(state.articles.map(x=>({title:x.title,width:x.imageWidth,height:x.imageHeight,verified:x.imageValidation?.status}))));
if(result.checked!==6||result.verified!==6||result.improved<1)process.exitCode=1;
