/* Shared URL detection in desktop and collector. No network request or credentials here. */
(function(root){
 const channelId=/^UC[A-Za-z0-9_-]{22}$/;
 const videoId=/^[A-Za-z0-9_-]{11}$/;
 const feed=channel=>'https://www.youtube.com/feeds/videos.xml?channel_id='+channel;
 function normalize(raw){
  const u=new URL(String(raw).trim());
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password||[...u.searchParams.keys()].some(k=>/^(token|access_token|api_key|apikey|password|secret|key|rss_token|private_token)$/i.test(k)))throw Error('Adresse HTTP/HTTPS publique sans identifiant ni secret requise.');
  const host=u.hostname.toLowerCase(),parts=u.pathname.split('/').filter(Boolean);
  if(['youtube.com','www.youtube.com','m.youtube.com','youtu.be'].includes(host)){
   if(host==='youtu.be'&&videoId.test(parts[0]||''))return {url:'https://www.youtube.com/watch?v='+parts[0],service:'YouTube',resolve:true};
   if(['/feeds/videos.xml','/xml/feeds/videos.xml'].includes(u.pathname)){if(channelId.test(u.searchParams.get('channel_id')||''))return {url:feed(u.searchParams.get('channel_id')),service:'YouTube'};if(/^[A-Za-z0-9_-]{10,100}$/.test(u.searchParams.get('playlist_id')||''))return {url:'https://www.youtube.com/feeds/videos.xml?playlist_id='+u.searchParams.get('playlist_id'),service:'YouTube'};}
   if(parts[0]==='channel'&&channelId.test(parts[1]||''))return {url:feed(parts[1]),service:'YouTube'};
   if(parts[0]==='watch'&&videoId.test(u.searchParams.get('v')||''))return {url:'https://www.youtube.com/watch?v='+u.searchParams.get('v'),service:'YouTube',resolve:true};
   if(['shorts','live'].includes(parts[0])&&videoId.test(parts[1]||''))return {url:'https://www.youtube.com/watch?v='+parts[1],service:'YouTube',resolve:true};
   if(parts[0]?.startsWith('@')&&parts[0].length>1||['c','user'].includes(parts[0])&&parts[1])return {url:'https://www.youtube.com/'+parts.slice(0,parts[0].startsWith('@')?1:2).join('/'),service:'YouTube',resolve:true};
   throw Error('Indiquez une chaîne YouTube, son identifiant ou une vidéo.');
  }
  if(/\.(atom|rss|xml)$/i.test(u.pathname))return {url:u.href};
  if(['github.com','www.github.com'].includes(host)&&parts.length>=2&&parts.slice(0,2).every(p=>/^[A-Za-z0-9_.-]+$/.test(p)&&p!=='.'&&p!=='..'))return {url:'https://github.com/'+parts[0]+'/'+parts[1].replace(/\.git$/,'')+'/releases.atom',service:'GitHub'};
  if(host==='gitlab.com'){
   const project=u.pathname.split('/-/')[0].split('/').filter(Boolean);
   if(project.length>=2&&project.every(p=>/^[A-Za-z0-9_.-]+$/.test(p)&&p!=='.'&&p!=='..'))return {url:'https://gitlab.com/'+project.join('/').replace(/\.git$/,'')+'/-/releases.atom',service:'GitLab'};
  }
  return {url:u.href};
 }
 function youtubeFeedFromHtml(html){
  const h=String(html);
  for(const m of h.matchAll(/<link\b[^>]*>/gi)){
   const tag=m[0],attrs={};for(const x of tag.matchAll(/([\w:-]+)\s*=\s*["']([^"']*)["']/g))attrs[x[1].toLowerCase()]=x[2];
   if(attrs.rel==='alternate'&&attrs.href){try{const u=new URL(attrs.href,'https://www.youtube.com'),id=u.searchParams.get('channel_id');if(['youtube.com','www.youtube.com'].includes(u.hostname)&&channelId.test(id||''))return feed(id);}catch{}}
   if(attrs.rel==='canonical'&&attrs.href){try{const u=new URL(attrs.href,'https://www.youtube.com'),id=u.pathname.match(/^\/channel\/(UC[A-Za-z0-9_-]{22})\/?$/)?.[1];if(['youtube.com','www.youtube.com'].includes(u.hostname)&&channelId.test(id||''))return feed(id);}catch{}}
  }
  for(const m of h.matchAll(/<meta\b[^>]*>/gi)){
   const tag=m[0],id=tag.match(/content\s*=\s*["'](UC[A-Za-z0-9_-]{22})["']/i)?.[1];
   if(id&&/itemprop\s*=\s*["']channelId["']/i.test(tag))return feed(id);
  }
  const id=h.match(/"externalId"\s*:\s*"(UC[A-Za-z0-9_-]{22})"/)?.[1]||h.match(/"ownerProfileUrl"\s*:\s*"https?:\/\/www\.youtube\.com\/channel\/(UC[A-Za-z0-9_-]{22})"/)?.[1];
  return id?feed(id):null;
 }
 root.RDBFeedUrl={normalize,youtubeFeedFromHtml};
})(globalThis);
