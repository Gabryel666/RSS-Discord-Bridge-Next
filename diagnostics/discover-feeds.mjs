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
