/* Shared, deterministic payload: desktop preview and GitHub deliver exactly the same layout. */
(function(root){
 const safe=(v,n)=>String(v??'').slice(0,n);
 function webUrl(value,httpsOnly=false){
  try{const u=new URL(value);return (httpsOnly?u.protocol==='https:':['https:','http:'].includes(u.protocol))&&!u.username&&!u.password?u.href:undefined}catch{return undefined}
 }
 function formatDiscord(article,style={}){
  const title=safe((style.prefix?style.prefix+' · ':'')+(article.title||'Sans titre'),256);
  const url=webUrl(article.link);
  const limit=Math.max(100,Math.min(2000,Number(style.descriptionLimit)||1200));
  const description=style.showDescription!==false?safe(article.description,limit):'';
  const fields={allowed_mentions:{parse:[]}},source=style.showSource!==false?safe(article.sourceName,200):'';
  const footer=safe(style.footerText,150);
  const categories=style.showCategories&&Array.isArray(article.categories)?safe(article.categories.filter(x=>typeof x==='string').join(' · '),250):'';
  if(style.format==='compact'){
   fields.content=[title,style.linkTitle!==false?url:null,description,source,categories,footer].filter(Boolean).join('\n').slice(0,2000);
   return fields;
  }
  const embed={title,color:/^#[0-9a-f]{6}$/i.test(style.color||'')?parseInt(style.color.slice(1),16):0x41634f};
  if(url&&style.linkTitle!==false)embed.url=url;
  if(description)embed.description=description;
  if(source&&style.sourcePlacement==='author')embed.author={name:source};
  const footerText=[style.sourcePlacement==='author'?'':source,footer].filter(Boolean).join(' · ');
  if(footerText)embed.footer={text:footerText};
  if(categories)embed.fields=[{name:'Catégories',value:categories,inline:false}];
  if(style.showDate!==false&&article.publishedAt&&!Number.isNaN(Date.parse(article.publishedAt)))embed.timestamp=new Date(article.publishedAt).toISOString();
  const imageUrl=webUrl(article.imageUrl,true);
  if(style.showImage!==false&&imageUrl&&!/^https:\/\/avatars\.githubusercontent\.com\//i.test(imageUrl)){
   const image={url:imageUrl};
   if(style.imageLayout==='top')return {...fields,embeds:[{image,color:embed.color},embed]};
   embed[style.imageLayout==='thumbnail'?'thumbnail':'image']=image;
  }
  return {...fields,embeds:[embed]};
 }
 root.RDBDiscord={formatDiscord};
})(globalThis);
