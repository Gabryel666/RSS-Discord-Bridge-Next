// Read releases of the repository running Actions without exposing its token
// to ordinary RSS sources or copying private release notes into Discord.
const MAX_BYTES=3*1024*1024;
const REPOSITORY=/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
export function isOwnReleaseFeed(raw,repository){
 if(typeof repository!=='string'||!REPOSITORY.test(repository)||repository.split('/').some(s=>s==='.'||s==='..'))return false;
 try{
  const u=new URL(raw);
  return u.protocol==='https:'&&u.hostname==='github.com'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash
    &&u.pathname.toLowerCase()===('/'+repository+'/releases.atom').toLowerCase();
 }catch{return false}
}
const plain=(value,size)=>String(value??'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,size);
export async function fetchOwnReleases(raw,conditional={},options={}){
 const repository=options.repository??process.env.GITHUB_REPOSITORY;
 const token=options.token??process.env.RSS_RELEASES_TOKEN;
 const get=options.get??fetch;
 if(!isOwnReleaseFeed(raw,repository)||!token)throw Error('Flux de versions GitHub non autorisé.');
 const headers={Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',Authorization:'Bearer '+token,'User-Agent':'RSS-Discord-Bridge-Next'};
 if(conditional.etag)headers['If-None-Match']=conditional.etag;
 if(conditional.lastModified)headers['If-Modified-Since']=conditional.lastModified;
 const endpoint='https://api.github.com/repos/'+repository+'/releases?per_page=30';
 let response;
 try{response=await get(endpoint,{headers,redirect:'error',signal:AbortSignal.timeout(12000)})}catch{throw Error('GitHub Releases indisponible.')}
 const etag=response.headers.get('etag')||conditional.etag, lastModified=response.headers.get('last-modified')||conditional.lastModified;
 if(response.status===304)return {notModified:true,etag,lastModified};
 if(!response.ok)throw Error('HTTP '+response.status);
 let size=0;const chunks=[];for await(const chunk of response.body){size+=chunk.length;if(size>MAX_BYTES)throw Error('Flux trop volumineux (3 Mio maximum).');chunks.push(Buffer.from(chunk))}
 let releases;try{releases=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw Error('Réponse GitHub Releases invalide.')}
 if(!Array.isArray(releases))throw Error('Réponse GitHub Releases invalide.');
 const items=[];
 for(const r of releases){
  if(r.draft||!r.id||!r.published_at||!Number.isFinite(Date.parse(r.published_at)))continue;
  let u;try{u=new URL(r.html_url)}catch{continue}
  if(u.protocol!=='https:'||u.hostname!=='github.com'||u.username||u.password||u.port||!u.pathname.toLowerCase().startsWith('/'+repository.toLowerCase()+'/releases/tag/'))continue;
  const tag=plain(r.tag_name,120),title=plain(r.name||tag,400)||'Nouvelle version';
  items.push({title,link:u.href,guid:'github-release:'+r.id,imageUrl:null,
   description:'Nouvelle version de '+repository.split('/')[1]+(tag?' : '+tag:'')+'.',
   publishedAt:new Date(r.published_at).toISOString(),categories:r.prerelease?['préversion']:['version']});
 }
 return {title:repository.split('/')[1]+' · Versions',items,etag,lastModified};
}
