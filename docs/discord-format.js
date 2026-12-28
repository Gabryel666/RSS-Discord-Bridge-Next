/* Shared payload used by the preview and both GitHub delivery paths. */
(function(root){
 const safe=(v,n)=>String(v??'').slice(0,n);
 function webUrl(value,httpsOnly=false){
  try{const u=new URL(value);return (httpsOnly?u.protocol==='https:':['https:','http:'].includes(u.protocol))&&!u.username&&!u.password?u.href:undefined}catch{return undefined}
 }
 const color=s=>/^#[0-9a-f]{6}$/i.test(s||'')?parseInt(s.slice(1),16):0x41634f;
 const plain=s=>String(s??'').replace(/[\\`*_~|\[\]<>]/g,'\\$&').replace(/[\r\n]+/g,' ');
 const date=a=>a.publishedAt&&!Number.isNaN(Date.parse(a.publishedAt))?new Date(a.publishedAt).toISOString():undefined;
 const dateLabel=a=>date(a)?.slice(0,10).split('-').reverse().join('/');
 function variables(value,a){return String(value??'').replace(/\{\{(title|source|categories|date|link)\}\}/g,(_,k)=>({title:a.title,source:a.sourceName,categories:(a.categories||[]).join(' · '),date:dateLabel(a),link:a.link}[k]||''))}
 function formatDiscord(article,style={}){
  const title=safe((style.prefix?style.prefix+' · ':'')+(article.title||'Sans titre'),256);
  const url=webUrl(article.link),modern=style.format==='components';
  const limit=Math.max(100,Math.min(modern?1600:3000,Number(style.descriptionLimit)||1200));
  const description=style.showDescription!==false?safe(article.description,limit):'';
  const fields={allowed_mentions:{parse:[]}},source=style.showSource!==false?safe(article.sourceName,200):'';
  const footer=safe(variables(style.footerText,article),150),header=safe(variables(style.headerText,article),200);
  const categories=style.showCategories&&Array.isArray(article.categories)?safe(article.categories.filter(x=>typeof x==='string').join(' · '),250):'';
  const custom=(Array.isArray(style.customFields)?style.customFields:[]).slice(0,4).map(f=>({name:safe(f?.name,80),value:safe(variables(f?.value,article),200),inline:!!f?.inline})).filter(f=>f.name&&f.value);
  const timestamp=style.showDate!==false?dateLabel(article):undefined;
  const imageUrl=style.showImage!==false?webUrl(article.imageUrl,true):undefined;
  const layout=style.imageLayout==='adaptive'?(article.imageWidth&&article.imageHeight&&(article.imageWidth<400||article.imageWidth/article.imageHeight<1.3)?'thumbnail':'wide'):style.imageLayout;
  const image=imageUrl&&!/^https:\/\/avatars\.githubusercontent\.com\//i.test(imageUrl)?{url:imageUrl}:null;
  const name=safe(style.webhookName,80).trim();if(name&&!/(discord|clyde)/i.test(name))fields.username=name;
  const avatar=webUrl(style.webhookAvatar,true);if(avatar)fields.avatar_url=avatar;
  if(style.silent)fields.flags=4096;
  const video=url&&/^(www\.|m\.)?(youtube\.com|youtu\.be)$/i.test(new URL(url).hostname);
  const mediaLabel=video?'Voir la vidéo ↗':'Ouvrir l’article ↗';
  const mediaLink=url&&image&&style.showMediaLink?{label:mediaLabel,url}:null;
  const button=url&&style.showButton?{type:1,components:[{type:2,style:5,label:safe(style.buttonLabel||'Lire l’article',80),url}]}:null;
  if(modern){
   fields.flags=(fields.flags||0)|32768;
   const content=[],text=s=>({type:10,content:s}),gallery=image?{type:12,items:[{media:image,description:safe(article.title,150),spoiler:!!style.imageSpoiler}]}:null;
   const separator=()=>({type:14,divider:true,spacing:style.separatorSpacing==='large'?2:1});
   if(header)content.push(text('**'+plain(header)+'**'));
   if(gallery&&layout==='top')content.push(gallery);
   if(source&&style.sourcePlacement==='author')content.push(text('-# '+plain(source)));
   const heading=style.titleSize==='small'?'### ':style.titleSize==='large'?'# ':'## ';
   // Markdown links in Text Display work independently of the optional link button.
   const markdownUrl=url?.replace(/[()\\]/g,m=>'%'+m.charCodeAt(0).toString(16).toUpperCase());
   const linkedTitle=style.linkTitle!==false&&markdownUrl&&markdownUrl.length<=2048;
   const titleBlock=text(heading+(linkedTitle?'['+plain(title)+']('+markdownUrl+')':plain(title)));
   const summary=description?text(plain(description)):null;
   if(image&&layout==='thumbnail'){
    content.push({type:9,components:[titleBlock,...(summary?[summary]:[])],accessory:{type:11,media:image,spoiler:!!style.imageSpoiler}})
   }else{
    content.push(titleBlock);if(summary)content.push(summary);
   }
   if(gallery&&layout!=='top'&&layout!=='thumbnail')content.push(gallery);
   if(mediaLink){const target=mediaLink.url.replace(/[()\\]/g,m=>'%'+m.charCodeAt(0).toString(16).toUpperCase());if(target.length<=2048)content.push(text('-# ['+mediaLink.label+']('+target+')'));}
   if(categories)content.push(text('-# '+plain(categories)));
   for(const f of custom)content.push(text('**'+plain(f.name)+'** · '+plain(f.value)));
   if(style.separator!==false&&(button||footer||timestamp||source&&style.sourcePlacement!=='author'))content.push(separator());
   const tail=[style.sourcePlacement==='author'?'':source,footer,timestamp].filter(Boolean).map(plain).join(' · ');
   if(tail)content.push(text('-# '+tail));
   if(button)content.push(button);
   // Escape expansion can increase length; protect Discord's 4000-character total.
   let remaining=4000;
   function bound(component){if(component.type===10){component.content=component.content.slice(0,remaining);remaining-=component.content.length;}else if(component.type===9)component.components.forEach(bound);}
   content.forEach(bound);
   fields.components=[{type:17,accent_color:color(style.color),components:content.filter(c=>c.type!==10||c.content)}];
   return fields;
  }
  if(style.format==='compact'){
   fields.content=[header,title,style.linkTitle!==false?url:null,description,source,categories,footer].filter(Boolean).join('\n').slice(0,2000);
   return fields;
  }
  const embed={title,color:color(style.color)};
  const classicButton=button||mediaLink&&mediaLink.url.length<=512&&{type:1,components:[{type:2,style:5,label:mediaLabel,url:mediaLink.url}]};
  if(header)fields.content=header;
  if(url&&style.linkTitle!==false)embed.url=url;
  if(description)embed.description=description;
  if(source&&style.sourcePlacement==='author'){embed.author={name:source};const icon=webUrl(style.authorIcon,true);if(icon)embed.author.icon_url=icon;}
  const footerText=[style.sourcePlacement==='author'?'':source,footer,timestamp].filter(Boolean).join(' · ');
  if(footerText){embed.footer={text:footerText};const icon=webUrl(style.footerIcon,true);if(icon)embed.footer.icon_url=icon;}
  const extra=[...(categories?[{name:'Catégories',value:categories,inline:false}]:[]),...custom];if(extra.length)embed.fields=extra;
  const thumbnail=webUrl(style.thumbnailUrl,true);if(thumbnail)embed.thumbnail={url:thumbnail};
  if(image){
   if(layout==='top'){if(classicButton)fields.components=[classicButton];return {...fields,embeds:[{image,color:embed.color},embed]};}
   embed[layout==='thumbnail'?'thumbnail':'image']=image;
  }
  if(classicButton)fields.components=[classicButton];
  return {...fields,embeds:[embed]};
 }
 root.RDBDiscord={formatDiscord};
})(globalThis);
