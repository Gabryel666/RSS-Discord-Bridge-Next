'use strict';
const $=s=>document.querySelector(s), desktop=Boolean(window.__TAURI__?.core?.invoke), invoke=(name,args)=>window.__TAURI__.core.invoke(name,args), storageKey=desktop?'rdb-next-desktop-v1':'rdb-next-demo-v1';
if(desktop)document.body.classList.add('desktop');
const safeStorage={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}},remove(k){try{localStorage.removeItem(k)}catch{}}};
let cfg=structuredClone(window.DEMO), localChanges=Boolean(safeStorage.get(storageKey));
try{if(localChanges){const data=JSON.parse(safeStorage.get(storageKey));if(data?.schemaVersion===1&&['sources','collections','destinations','rules'].every(k=>Array.isArray(data[k])))cfg=data;else localChanges=false}}catch{localChanges=false}
document.body.classList.toggle('dark',safeStorage.get(storageKey+'-theme')==='dark');
let current='overview',settingsPage='general',query='',runtime=null,runtimeMessage='Lecture du journal GitHub…',token='',remoteSha='',dirty=false,remoteBusy=false,secretNames=null,secretMessage='',editorAction=null;
const pageMatch=location.hostname.match(/^([a-z0-9-]+)\.github\.io$/i),pathRepo=location.pathname.split('/').filter(Boolean)[0];
let repo=pageMatch&&/^[a-z0-9_.-]+$/i.test(pathRepo||'')?pageMatch[1]+'/'+pathRepo:'Gabryel666/RSS-Discord-Bridge-Next';
const repoValid=s=>/^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i.test(s)&&s.split('/').every(p=>p!=='.'&&p!=='..');
if(desktop&&repoValid(safeStorage.get(storageKey+'-repo')||''))repo=safeStorage.get(storageKey+'-repo');
const api=()=> 'https://api.github.com/repos/'+repo,raw=()=> 'https://raw.githubusercontent.com/'+repo;
let revision=0,saveTimer=null;
const authState=()=>token?'connected':'guest';
async function nativeResponse(name,args){try{const r=await invoke(name,args);return {ok:r.status>=200&&r.status<300,status:r.status,json:async()=>JSON.parse(r.body)}}catch(e){throw Error(String(e))}}
const dateFormat=v=>v&&!Number.isNaN(Date.parse(v))?new Date(v).toLocaleString('fr-FR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
const articleDateFormat=v=>v&&!Number.isNaN(Date.parse(v))?new Date(v).toISOString().slice(0,10).split('-').reverse().join('/'):'—';
const defaults={format:'embed',color:'#41634f',prefix:'',showSource:true,showDescription:true,showDate:true,showImage:true,imageLayout:'wide',imageDeliveryMode:'attachment',sourcePlacement:'footer',footerText:'',descriptionLimit:1200,linkTitle:true,showCategories:false,headerText:'',webhookName:'',webhookAvatar:'',authorIcon:'',footerIcon:'',thumbnailUrl:'',showButton:false,showMediaLink:false,buttonLabel:'Lire l’article',separator:true,separatorSpacing:'small',imageSpoiler:false,silent:false,titleSize:'normal',customFields:[]};
const styleOf=c=>({...defaults,...c?.style});
const nav=[['overview','◫','Vue d’ensemble'],['sources','◉','Flux RSS'],['publications','▤','Publications'],['settings','⚙','Paramètres']];
let sourceCollection='',sourceHealth='',publicationCollection='',publicationQuery='',publicationMode='cards';
function el(tag,props={},...children){const n=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(v===null||v===undefined)continue;if(k==='class')n.className=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else n.setAttribute(k,v)}for(const child of children.flat(Infinity))n.append(child instanceof Node?child:document.createTextNode(String(child??'')));return n}
function notify(text){const t=$('#toast');t.textContent=text;t.hidden=false;clearTimeout(notify.timer);notify.timer=setTimeout(()=>t.hidden=true,4500)}
function markChanged(){if(token){dirty=true;revision++;updateHeader();if(desktop)scheduleSave();return}localChanges=true;safeStorage.set(storageKey,JSON.stringify(cfg));}
function pill(text,off=false){return el('span',{class:'pill'+(off?' off':'')},text)}
function button(text,onclick,cls='secondary small',disabled=false){return el('button',{class:cls,onclick,type:'button',disabled:disabled?'':null},text)}
function heading(title,subtitle,action){return el('div',{class:'heading'},el('div',{},el('h1',{},title),el('p',{class:'sub'},subtitle)),action||'')}
function panel(...children){return el('div',{class:'panel'},...children)}
function field(name,title,type,value='',attrs={}){return el('label',{},title,el('input',{name,type,value,...attrs}))}
function select(name,items,value){const s=el('select',{name},...items.map(([v,t])=>el('option',{value:v},t)));s.value=value??'';return s}
function dropdown(name,title,items,value){return el('label',{},title,select(name,items,value))}
function check(name,title,checked){const i=el('input',{name,type:'checkbox'});i.checked=Boolean(checked);return el('label',{class:'checkline'},i,title)}
function openEditor(title,fields,onSave,saveLabel='Enregistrer'){
 const form=$('#editor-form');$('#editor').classList.remove('wide-editor');form.reset();$('#editor-title').textContent=title;$('#editor-fields').replaceChildren(...fields);$('#editor-error').textContent='';$('#editor-save').textContent=saveLabel;editorAction=onSave;$('#editor').showModal()
}
function closeEditor(){if($('#editor-save').disabled)return;if(activeEditorController)activeEditorController.abort();$('#editor').close();$('#editor-fields').replaceChildren();editorAction=null}
$('#editor-close').onclick=closeEditor;$('#editor-cancel').onclick=closeEditor;
$('#editor-form').addEventListener('submit',async e=>{e.preventDefault();const submit=$('#editor-save');submit.disabled=true;$('#editor-error').textContent='';try{await editorAction(new FormData(e.target));submit.disabled=false;closeEditor();draw()}catch(error){$('#editor-error').textContent=error.message||'Opération impossible.'}finally{submit.disabled=false}});
function validConfig(d){return d?.schemaVersion===1&&['sources','collections','destinations','rules'].every(k=>Array.isArray(d[k]))}
function routingFor(s){return cfg.rules.filter(r=>r.enabled!==false&&(r.sourceIds.includes(s.id)||s.collectionIds.some(id=>r.collectionIds.includes(id))))}
function updateHeader(){
 $('#sync').hidden=!token||desktop&&!dirty;$('#sync').disabled=!dirty||remoteBusy;$('#sync').textContent=desktop?'Réessayer l’enregistrement':'Enregistrer sur GitHub';
 $('#connection-status').textContent=token?(remoteBusy?'Synchronisation…':dirty?'Modifications en attente':'GitHub connecté'):'Non connecté';$('#connection-status').classList.toggle('online',!!token);
 const publishing=RDBDelivery.status(cfg),diffusion=publishing.started?'Envoi des articles activé.':publishing.partial?'Certains salons ne reçoivent pas encore les articles.':'Envoi des articles en pause.';
 $('#notice').textContent=token?'Connecté à '+repo+' · '+(remoteBusy?'enregistrement en cours':dirty?'modifications à enregistrer':'configuration synchronisée')+' · '+diffusion:'Lecture seule GitHub · '+diffusion+' Les changements de configuration restent locaux sans connexion.';

}
let runtimeLoading=null,lastRuntimeSync=0;
function loadRuntime(){
 if(runtimeLoading)return runtimeLoading;
 runtimeLoading=readRuntime().finally(()=>{runtimeLoading=null;});return runtimeLoading;
}
async function readRuntime(){
 if(!token&&!localChanges)try{const r=desktop?await nativeResponse('github_request',{repo,path:'/contents/config/live.json?ref=main',method:'GET',authenticated:false}):await fetch(raw()+'/main/config/live.json',{cache:'no-store'});if(r.ok){const p=await r.json(),d=desktop?JSON.parse(decode64(p.content)):p;if(validConfig(d)&&!token&&!localChanges)cfg=RDBPolicy.consolidate(d)}}catch{}
 try{const r=desktop?await nativeResponse('github_request',{repo,path:'/contents/status.json?ref=runtime',method:'GET',authenticated:!!token}):await fetch(raw()+'/runtime/status.json',{cache:'no-store'});if(!r.ok)throw Error();const d=await r.json();if(d.schemaVersion!==1||!Array.isArray(d.articles)||!d.sources)throw Error();runtime=d;lastRuntimeSync=Date.now();runtimeMessage='Dernier passage GitHub : '+dateFormat(d.updatedAt)+' · Journal actualisé à '+new Date(lastRuntimeSync).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}catch{runtimeMessage='Journal momentanément indisponible.'}
 if(!$('#editor').open)draw()
}
const authHeaders=(secret=token)=>({'Authorization':'Bearer '+secret,'Accept':'application/vnd.github+json','Content-Type':'application/json','X-GitHub-Api-Version':'2022-11-28'});
const decode64=s=>new TextDecoder().decode(Uint8Array.from(atob(s),x=>x.charCodeAt(0)));
function encode64(s){let binary='';for(const b of new TextEncoder().encode(s))binary+=String.fromCharCode(b);return btoa(binary)}
async function github(path,opts={}){
 const response=desktop?await nativeResponse('github_request',{repo,path,method:opts.method||'GET',body:opts.body||null,authenticated:!!token}):await fetch(api()+path,{...opts,headers:authHeaders(),cache:'no-store'});
 if(!response.ok)throw Error('GitHub : HTTP '+response.status+'. Vérifiez les autorisations du jeton.');
 return response;
}
async function refreshSecrets(){
 if(!token)return;
 try{const all=new Set();for(let page=1;page<=10;page++){const res=await github('/actions/secrets?per_page=100&page='+page);const d=await res.json();for(const secret of d.secrets||[])all.add(secret.name);if((d.secrets||[]).length<100)break;}secretNames=all;secretMessage=''}catch{secretNames=null;secretMessage='Impossible de vérifier les liens Discord. Vérifiez que le jeton GitHub dispose de l’autorisation Secrets.'}
}
async function acceptConnection(response){
 if(!response.ok)throw Error('Connexion impossible (HTTP '+response.status+').');
 const p=await response.json(),d=JSON.parse(decode64(p.content));if(!validConfig(d))throw Error('Configuration incompatible.');
 remoteSha=p.sha;cfg=RDBPolicy.consolidate(d);dirty=false;localChanges=false;safeStorage.remove(storageKey);await refreshSecrets();
}
function connectDialog(){
 openEditor('Connexion GitHub',[
 desktop?field('repo','Dépôt GitHub (propriétaire/nom)','text',repo,{required:''}):'',
 el('p',{class:'sub'},'Créez un jeton fine-grained limité à ce dépôt : Contents, Secrets et Actions (lecture/écriture). '+(desktop?'Il sera conservé dans le gestionnaire d’identifiants Windows et ne sera pas retourné à l’interface.':'Il reste uniquement en mémoire.')),
 el('a',{href:'https://github.com/settings/personal-access-tokens/new',target:'_blank',rel:'noopener noreferrer'},'Créer un jeton GitHub ↗'),
 field('token','Jeton d’accès GitHub','password','',{required:'',autocomplete:'off'})
 ],async f=>{
  const secret=String(f.get('token')).trim(),newRepo=desktop?String(f.get('repo')).trim():repo;
  if(!repoValid(newRepo))throw Error('Dépôt invalide : propriétaire/nom.');
  const response=desktop?await nativeResponse('github_connect',{repo:newRepo,token:secret}):await fetch(api()+'/contents/config/live.json?ref=main',{headers:authHeaders(secret),cache:'no-store'});
  if(!response.ok)throw Error('Connexion impossible (HTTP '+response.status+').');
  repo=newRepo;token=desktop?'native':secret;
  try{await acceptConnection(response)}catch(e){token='';throw e}
  if(desktop)safeStorage.set(storageKey+'-repo',repo);
  $('#editor-fields input[name=token]').value='';notify('Configuration GitHub chargée.');await loadRuntime();
 },'Connecter');
}
async function restoreConnection(){
 if(!desktop)return;
 try{if(await invoke('github_has_token',{repo})){token='native';await acceptConnection(await github('/contents/config/live.json?ref=main'));notify('Connexion GitHub restaurée.')}}catch(e){token='';notify('Connexion à vérifier : '+e.message)}finally{draw()}
}
async function disconnect(){
 if(remoteBusy){notify('Attendez la fin de la synchronisation.');return}
 if(dirty&&!confirm('Abandonner les modifications non enregistrées ?'))return;
 if(desktop)try{await invoke('github_disconnect',{repo})}catch(e){notify(String(e));return}
 clearTimeout(saveTimer);token='';remoteSha='';dirty=false;secretNames=null;cfg=structuredClone(window.DEMO);try{const s=safeStorage.get(storageKey);if(s)cfg=JSON.parse(s)}catch{}draw();loadRuntime();
}
function scheduleSave(){clearTimeout(saveTimer);saveTimer=setTimeout(()=>saveRemote(),250)}
async function saveRemote(){
 if(!token||!dirty||remoteBusy)return;
 if(!desktop&&!confirm('Enregistrer la configuration dans le dépôt '+repo+' ? Les URL de flux et les noms peuvent être publics.'))return;
 const savingRevision=revision;let saved=false;remoteBusy=true;updateHeader();
 try{
  const response=await github('/contents/config/live.json',{method:'PUT',body:JSON.stringify({message:'Update feed configuration from dashboard',content:encode64(JSON.stringify(cfg,null,2)+'\n'),sha:remoteSha,branch:'main'})});
  const data=await response.json();remoteSha=data.content.sha;dirty=revision!==savingRevision;saved=true;notify('Configuration enregistrée. GitHub respecte les fréquences de collecte.');
 }catch(e){notify(e.message+' Les changements restent en attente. En cas de conflit, reconnectez-vous après avoir exporté votre configuration.')}finally{remoteBusy=false;updateHeader();if(!$('#editor').open)draw();if(saved&&dirty&&desktop)scheduleSave()}
}
function localOrRemote(){return token?(desktop?'Enregistrement automatique sur GitHub…':'Modification préparée · pensez à enregistrer sur GitHub.'):'Modifications enregistrées dans ce navigateur.'}
function destinationNames(s){return [...new Set(routingFor(s).map(r=>cfg.destinations.find(d=>d.id===r.destinationId)?.name).filter(Boolean))]}
function lastArticle(s){
 const value=runtime?.sources?.[s.id]?.lastArticleAt;
 if(value)return value;
 return (runtime?.articles||[]).filter(a=>a.sourceId===s.id&&a.publishedAt).map(a=>a.publishedAt).sort().at(-1)||null;
}
const intervalLabel=n=>n%1440===0?(n/1440)+' j':n%60===0?(n/60)+' h':n+' min';
const intervalChoices=[['30','30 minutes'],['60','1 heure'],['120','2 heures'],['360','6 heures'],['720','12 heures'],['1440','24 heures'],['15','15 minutes']];
function routeFields(assigned){
 return cfg.destinations.map(d=>{
  const r=assigned.get(d.id), enabled=check('dest:'+d.id,d.name,!!r);
  const filters=el('details',{class:'route-detail',open:r?.include?.length||r?.exclude?.length?'':null},el('summary',{},'Filtrer les articles'+(r?.include?.length||r?.exclude?.length?' · actif':'')),
   el('div',{class:'route-filters'},field('inc:'+d.id,'Inclure les termes (virgules)','text',(r?.include||[]).join(', ')),field('exc:'+d.id,'Exclure les termes (virgules)','text',(r?.exclude||[]).join(', '))),
   dropdown('field:'+d.id,'Chercher dans',[['title','Titre'],['description','Description'],['all','Titre, description et catégories']],r?.field||'title'),
   el('p',{class:'sub'},'Les termes sont recherchés comme fragments de texte. Les exclusions sont prioritaires et s’appliquent aux envois automatiques.'),dropdown('match:'+d.id,'Mots à inclure',[['any','Au moins un mot'],['all','Tous les mots']],r?.match||'any'));
  const refresh=()=>filters.hidden=!enabled.querySelector('input').checked;enabled.addEventListener('change',refresh);refresh();
  return el('div',{class:'route-card'},enabled,filters)
 });
}
function saveRules(f,assigned,name,sourceIds,collectionIds){
 const split=v=>String(v||'').split(',').map(s=>s.trim()).filter(Boolean);
 for(const d of cfg.destinations)if(f.has('dest:'+d.id)){
  const old=assigned.get(d.id)||{};
  cfg.rules.push({...old,id:crypto.randomUUID(),name:name+' → '+d.name,sourceIds,collectionIds,destinationId:d.id,...RDBDelivery.routeMode(old),enabled:true,include:split(f.get('inc:'+d.id)),exclude:split(f.get('exc:'+d.id)),field:f.get('field:'+d.id)||'title',match:f.get('match:'+d.id)||'any'})
 }
}
function editorTabs(items,initial=0,onChange=()=>{}){
 const bar=el('div',{class:'editor-tabs',role:'tablist','aria-label':'Réglages'}),panels=items.map(([name,content],i)=>el('div',{class:'editor-tab-panel',role:'tabpanel',id:'editor-panel-'+i,'aria-labelledby':'editor-tab-'+i},content));
 const tabs=items.map(([name],i)=>el('button',{id:'editor-tab-'+i,type:'button',role:'tab','aria-controls':'editor-panel-'+i,onclick:()=>show(i),onkeydown:e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();const n=(i+(e.key==='ArrowRight'?1:-1)+items.length)%items.length;show(n);tabs[n].focus()}}},name));
 function show(i){tabs.forEach((t,n)=>{t.classList.toggle('active',n===i);t.setAttribute('aria-selected',String(n===i));t.tabIndex=n===i?0:-1;panels[n].hidden=n!==i});onChange(i);}
 bar.append(...tabs);panels.forEach((p,i)=>p.addEventListener('invalid',()=>show(i),true));show(initial);return el('div',{class:'editor-tab-layout'},bar,...panels);
}
function categoryFilterFields(source){
 const known=RDBArticleState.knownCategories(runtime?.articles,source.id);
 const categoryField=(name,title,values)=>el('label',{},title,el('textarea',{name,rows:'3',placeholder:'Une catégorie par ligne'},(values||[]).join('\n')));
 const inc=categoryField('includeCategories','Inclure uniquement ces catégories',source.includeCategories),exc=categoryField('excludeCategories','Exclure ces catégories',source.excludeCategories);
 const selected=select('detectedCategory',[['','Choisir une catégorie…'],...known.map(c=>[c.name,c.name+' ('+c.count+')'])],'');
 const list=node=>node.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const add=(to,from)=>{const value=selected.value;if(!value)return;const t=to.querySelector('textarea'),o=from.querySelector('textarea'),equal=x=>x.normalize('NFKC').toLowerCase()===value.normalize('NFKC').toLowerCase();if(!list(t).some(equal))t.value=[...list(t),value].join('\n');o.value=list(o).filter(x=>!equal(x)).join('\n');};
 return el('section',{class:'editor-section'},el('h3',{},'Catégories RSS'),el('p',{class:'sub'},'Les catégories sont celles du flux RSS. Les exclusions sont prioritaires. Si une inclusion est renseignée, un article doit avoir au moins une catégorie choisie.'),known.length?el('div',{class:'detected-categories'},el('label',{},'Catégories détectées dans le journal',selected),el('div',{class:'actions'},button('Inclure',()=>add(inc,exc)),button('Exclure',()=>add(exc,inc)))):el('p',{class:'sub'},'Aucune catégorie détectée dans le journal actuel. Vous pouvez les saisir manuellement.'),inc,exc);
}
function readCategoryFilters(f){
 const parse=name=>[...new Set(String(f.get(name)||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean))];
 const includeCategories=parse('includeCategories'),excludeCategories=parse('excludeCategories');
 if([includeCategories,excludeCategories].some(v=>v.length>100||v.some(x=>x.length>100)))throw Error('100 catégories maximum, 100 caractères par catégorie.');
 return {includeCategories,excludeCategories};
}
function openSource(source){
 const old=source||{},direct=source?cfg.rules.filter(r=>r.sourceIds.includes(source.id)):[];
 const assigned=new Map(direct.map(r=>[r.destinationId,r]));
 const collection=select('collection',[['','Sans collection'],...cfg.collections.map(c=>[c.id,c.name])],old.collectionIds?.[0]||'');
 const inherited=el('div',{class:'inherit-card'}),standalone=el('section',{class:'editor-section'},el('h3',{},'Réglages du flux sans collection'),dropdown('interval','Fréquence de collecte',intervalChoices,String(old.intervalMinutes||30)),...routeFields(assigned));
 const refresh=()=>{
  const c=cfg.collections.find(x=>x.id===collection.value);standalone.hidden=!!c;inherited.hidden=!c;
  if(c){const names=cfg.rules.filter(r=>r.enabled!==false&&r.collectionIds.includes(c.id)).map(r=>cfg.destinations.find(d=>d.id===r.destinationId)?.name).filter(Boolean);
   inherited.replaceChildren(el('strong',{},'Réglages hérités de '+c.name),el('p',{},'Collecte : '+intervalLabel(c.intervalMinutes||old.intervalMinutes||30)+' · Discord : '+(names.join(', ')||'aucun salon configuré')),el('p',{class:'sub'},'Modifiez ces réglages dans Paramètres → Collections.'),direct.length&&old.collectionIds?.includes(c.id)?check('removeDirect','Supprimer les anciennes affectations individuelles et utiliser uniquement la collection',false):'');
  }
 };collection.addEventListener('change',refresh);refresh();
 const identity=el('div',{},field('name','Nom','text',old.name||'',{required:'',maxlength:'120'}),field('url','Adresse du flux, chaîne YouTube ou dépôt GitHub/GitLab','url',old.url||'',{required:''}),el('p',{class:'sub'},'Les liens YouTube, GitHub et GitLab sont convertis automatiquement en flux RSS.'),el('label',{},'Collection',collection),check('enrichImages','Chercher une illustration sur la page de l’article si elle manque',old.enrichImages!==false),
 source?el('div',{class:'actions editor-section'},button(source.enabled?'Suspendre le flux':'Réactiver le flux',()=>{source.enabled=!source.enabled;markChanged();closeEditor();draw()}),button('Supprimer',()=>{if(confirm('Supprimer ce flux ?')){cfg.sources=cfg.sources.filter(s=>s.id!==source.id);cfg.rules=cfg.rules.map(r=>({...r,sourceIds:r.sourceIds.filter(id=>id!==source.id)})).filter(r=>r.sourceIds.length||r.collectionIds.length);markChanged();closeEditor();draw()}},'danger small')):'');
 const filters=el('div',{},categoryFilterFields(old),el('section',{class:'editor-section'},el('h3',{},'Adresse de l’article'),field('excludeUrl','Exclure les adresses contenant','text',(old.excludeUrl||[]).join(', '),{placeholder:'Ex. /biographies/, /annonces/'}),el('p',{class:'sub'},'Séparez les fragments par des virgules. Les exclusions du flux bloquent aussi les envois manuels. Les articles restent consultables en gris.')));
 openEditor(source?'Modifier '+source.name:'Ajouter un flux',[editorTabs([['Source',identity],['Filtres',filters],['Diffusion',el('div',{},inherited,standalone)]]) ],async f=>{
  let url;try{url=new URL(f.get('url'));if(!['http:','https:'].includes(url.protocol)||url.username||url.password||[...url.searchParams.keys()].some(k=>/^(token|access_token|api_key|apikey|password|secret|key)$/i.test(k)))throw Error()}catch{throw Error('Utilisez une URL HTTP ou HTTPS publique, sans identifiant ni clé secrète.')}
  const name=String(f.get('name')).trim();if(!name)throw Error('Le nom est obligatoire.');
  url=new URL(RDBFeedUrl.normalize(url.href).url);
  RDBDelivery.beforeChangingDestinations(cfg);
  const id=old.id||crypto.randomUUID(),c=cfg.collections.find(x=>x.id===f.get('collection')),changed=(old.collectionIds?.[0]||'')!==(c?.id||'');
  const update={id,name,url:url.href,collectionIds:c?[c.id]:[],intervalMinutes:c?(c.intervalMinutes||old.intervalMinutes||30):Number(f.get('interval')),enabled:old.enabled??true,firstSync:old.firstSync??'future',enrichImages:f.has('enrichImages'),...readCategoryFilters(f),excludeUrl:String(f.get('excludeUrl')||'').split(',').map(x=>x.trim()).filter(Boolean).slice(0,50)};
  if(update.excludeUrl.some(x=>x.length>200))throw Error('Chaque filtre doit faire au maximum 200 caractères.');
  if(source)Object.assign(source,update);else cfg.sources.push(update);
  if(!c||changed||f.has('removeDirect')){
   cfg.rules=cfg.rules.map(r=>({...r,sourceIds:r.sourceIds.filter(sid=>sid!==id)})).filter(r=>r.sourceIds.length||r.collectionIds.length);
   if(!c)saveRules(f,assigned,name,[id],[]);
  }
  markChanged();notify(localOrRemote());current='sources';
 })
}
function collectionArticles(c){
 const ids=new Set(cfg.sources.filter(s=>s.collectionIds.includes(c?.id)).map(s=>s.id));
 return (runtime?.articles||[]).filter(a=>ids.has(a.sourceId)).sort((a,b)=>Number(!!b.imageUrl)-Number(!!a.imageUrl)||String(b.publishedAt||b.observedAt).localeCompare(String(a.publishedAt||a.observedAt))).slice(0,30);
}
const sampleArticle={title:'Une nouvelle publication',description:'Le résumé de l’article apparaît ici. Vous pouvez ajuster les informations et la présentation du message.',sourceName:'Nom de la source',publishedAt:'2026-12-23T09:30:00Z',categories:['Actualités'],link:'https://example.org/article',imageUrl:'https://example.org/illustration.jpg'};
// In-memory cache, bounded and scoped to the current illustration revision.
const nativeImages=new Map(),nativeImageRequests=new Map(),imageQueue=[];let imageActive=0,imageCacheSize=0;
function pumpImages(){
 while(imageActive<4&&imageQueue.length){const job=imageQueue.shift();imageActive++;job().finally(()=>{imageActive--;pumpImages()});}
}
function nativeImage(url,revision=''){
 const key=url+'|'+revision;
 if(nativeImages.has(key)){const value=nativeImages.get(key);nativeImages.delete(key);nativeImages.set(key,value);return Promise.resolve(value);}
 if(nativeImageRequests.has(key))return nativeImageRequests.get(key);
 const promise=new Promise((resolve,reject)=>{imageQueue.push(async()=>{try{const data=await invoke('load_public_image',{url});if(!/^data:image\/(?:jpeg|png|gif|webp|avif);base64,/.test(data))throw Error('Image invalide');nativeImages.set(key,data);imageCacheSize+=data.length;while(imageCacheSize>24*1024*1024||nativeImages.size>80){const old=nativeImages.keys().next().value;imageCacheSize-=nativeImages.get(old).length;nativeImages.delete(old);}resolve(data)}catch(e){reject(e)}finally{nativeImageRequests.delete(key)}});pumpImages();});nativeImageRequests.set(key,promise);return promise;
}
function publicationImage(url,props,revision,fail){
 let tried=false;const img=el('img',{...props,src:url,loading:'lazy',referrerpolicy:'no-referrer',onerror:async()=>{
  if(desktop&&!tried){tried=true;try{const data=await nativeImage(url,revision);if(img.isConnected){img.src=data;return}}catch{}}
  if(img.isConnected)img.replaceWith(fail());
 }});
 return img;
}
function preview(style,sample=sampleArticle){
 const content=el('div',{class:'discord-preview'});let article=sample;
 const image=(url,cls)=>article===sampleArticle?el('div',{class:'preview-thumbnail '+cls},'Illustration · exemple'):publicationImage(url,{alt:'Illustration de l’article',class:'embed-image '+cls},article.imageValidation?.checkedAt||'',()=>el('div',{class:'preview-thumbnail '+cls},'Illustration inaccessible'));
 const render=()=>{
  const payload=RDBDiscord.formatDiscord(article,style);
  const blocks=(payload.embeds||[]).map(embed=>{
   const inner=el('div',{class:'discord-message embedded'});inner.style.borderLeftColor='#'+embed.color.toString(16).padStart(6,'0');
   const body=el('div',{class:'embed-body'}),copy=el('div',{class:'embed-copy'});
   if(embed.author)copy.append(el('small',{class:'embed-source'},embed.author.icon_url?el('img',{src:embed.author.icon_url,alt:'',class:'embed-icon'}):'',embed.author.name));
   if(embed.title)copy.append(el('strong',{class:embed.url?'embed-link':'embed-heading'},embed.title));
   if(embed.description)copy.append(el('p',{},embed.description));
   if(embed.fields?.length)copy.append(el('div',{class:'embed-fields'},...embed.fields.map(f=>el('div',{class:'embed-field'+(f.inline?' inline':'')},el('strong',{class:'embed-field-name'},f.name),el('p',{},f.value)))));
   if(copy.childNodes.length)body.append(copy);
   if(embed.thumbnail)body.append(image(embed.thumbnail.url,'mini'));
   if(body.childNodes.length)inner.append(body);
   if(embed.image)inner.append(image(embed.image.url,'wide'));
   if(embed.footer||embed.timestamp)inner.append(el('small',{},embed.footer?.icon_url?el('img',{src:embed.footer.icon_url,alt:'',class:'embed-icon'}):'',[embed.footer?.text,embed.timestamp?dateFormat(embed.timestamp):''].filter(Boolean).join(' · ')));
   return inner;
  });
  const renderComponent=c=>{
   if(c.type===17){const container=el('div',{class:'discord-message embedded modern-card'},...c.components.map(renderComponent));container.style.borderLeftColor='#'+c.accent_color.toString(16).padStart(6,'0');return container;}
   if(c.type===12)return el('div',{class:'modern-gallery'},...c.items.map(i=>el('div',{class:i.spoiler?'preview-spoiler':''},image(i.media.url,'wide'),i.spoiler?el('span',{},'SPOILER'):'')));
   if(c.type===9)return el('div',{class:'embed-body'},el('div',{class:'embed-copy'},...c.components.map(renderComponent)),el('div',{class:c.accessory.spoiler?'preview-spoiler':''},image(c.accessory.media.url,'mini'),c.accessory.spoiler?el('span',{},'SPOILER'):''));
   if(c.type===14)return el('div',{class:'modern-divider '+(c.spacing===2?'large':'')});
   if(c.type===1)return el('div',{class:'modern-buttons'},...c.components.map(b=>el('span',{class:'modern-link-button'},b.label+' ↗')));
   if(c.type===10){
    const raw=c.content,heading=raw.match(/^#{1,3} /),small=raw.startsWith('-# ');
    const body=raw.replace(/^#{1,3} |^-# /,'');
    const unescape=s=>s.replace(/\\([\\`*_~|\[\]<>])/g,'$1').replace(/\*\*/g,'').replace(/<t:(\d+):f>/g,(_,n)=>dateFormat(new Date(Number(n)*1000).toISOString()));
    const cls=heading?'modern-title heading-'+heading[0].trim().length:small?'modern-meta':'modern-text';
    // Match only the complete Markdown link generated for the article title; never render arbitrary HTML.
    const end=body.lastIndexOf('](');
    if((heading||small)&&body.startsWith('[')&&end>0&&body.endsWith(')')){
     try{const u=new URL(body.slice(end+2,-1));if(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password)return el(heading?'strong':'div',{class:cls},el('a',{class:'modern-title-link',href:u.href,target:'_blank',rel:'noopener noreferrer'},unescape(body.slice(1,end))));}catch{}
    }
    return el(heading?'strong':small?'small':'div',{class:cls},unescape(body));
   }
   return el('span',{});
  };
  if(payload.flags&32768)blocks.splice(0,blocks.length,...payload.components.map(renderComponent));else if(payload.components)blocks.push(...payload.components.map(renderComponent));
  const icon=payload.avatar_url?el('img',{src:payload.avatar_url,class:'discord-avatar',alt:'',referrerpolicy:'no-referrer'}):el('span',{class:'discord-avatar'},'R');
  content.replaceChildren(el('div',{class:'discord-author'},icon,payload.username||'RSS Discord Bridge'),...(payload.content?[el('div',{class:'discord-plain'},payload.content),...blocks]:blocks));
 };
 render();return {content,render,setArticle(a){article=a||sampleArticle;render()}}
}
const customPresets=[['','Texte libre'],['{{source}}','Nom de la source'],['{{categories}}','Catégories'],['{{date}}','Date de publication'],['{{title}}','Titre de l’article'],['{{link}}','Lien de l’article']];
function customField(f,i){
 const name=field('customName'+i,'Libellé affiché','text',f?.name||'',{maxlength:'80',placeholder:'Ex. Origine'});
 const value=field('customValue'+i,'Valeur affichée','text',f?.value||'',{maxlength:'200',placeholder:'Ex. Veille JDR'});
 const preset=select('customPreset'+i,customPresets,customPresets.some(([v])=>v===f?.value)?f.value:'');
 preset.addEventListener('change',()=>{if(preset.value){value.querySelector('input').value=preset.value;if(!name.querySelector('input').value)name.querySelector('input').value=customPresets.find(([v])=>v===preset.value)[1];}value.querySelector('input').dispatchEvent(new Event('input',{bubbles:true}));});
 return el('div',{class:'custom-field'},el('label',{},'Information du champ '+(i+1),preset),name,value,check('customInline'+i,'Sur une ligne (embed classique)',f?.inline));
}
function editCollection(collection){
 const c=collection||{},style=collection?styleOf(c):{...styleOf(c),format:'components',imageLayout:'top',showButton:true},articles=collectionArticles(c),p=preview(style,articles[0]||sampleArticle),assigned=new Map(cfg.rules.filter(r=>r.collectionIds.includes(c.id)).map(r=>[r.destinationId,r]));
 const members=cfg.sources.filter(s=>s.collectionIds.includes(c.id));
 const sampleSelect=select('previewArticle',[['example','Article fictif'],...articles.map((a,i)=>[String(i),a.title.slice(0,100)+(a.imageUrl?' · image':'')])],articles.length?'0':'example');
 const controls=el('div',{class:'embed-controls'},
  field('name','Nom de la collection','text',c.name||'',{required:'',maxlength:'100'}),
  el('section',{class:'editor-section'},el('h3',{},'Salons et filtres de diffusion'),dropdown('collectionInterval','Fréquence des flux',[['','Fréquences historiques'],...intervalChoices],String(c.intervalMinutes??(collection?'':30))),el('p',{class:'sub'},'Choisissez les salons Discord et leurs filtres. Tous les flux de la collection en héritent.'),...routeFields(assigned)),
  el('section',{class:'editor-section'},el('h3',{},'Format du message'),dropdown('format','Format',[['components','Carte moderne (Components V2)'],['embed','Embed classique'],['compact','Texte compact']],style.format),field('color','Couleur de la bordure','color',style.color),field('webhookName','Nom du bot affiché (facultatif)','text',style.webhookName,{maxlength:'80'}),field('webhookAvatar','URL de son avatar (HTTPS)','url',style.webhookAvatar),field('headerText','Texte au-dessus du titre','text',style.headerText,{maxlength:'200'}),field('prefix','Préfixe du titre','text',style.prefix,{maxlength:'80',placeholder:'Ex. Nouvelle version'}),field('footerText','Texte de pied de page','text',style.footerText,{maxlength:'150',placeholder:'Ex. Ma veille JDR'}),check('linkTitle','Titre cliquable vers l’article',style.linkTitle),check('showButton','Bouton de lecture',style.showButton),field('buttonLabel','Libellé du bouton','text',style.buttonLabel,{maxlength:'80'}),check('silent','Ne pas envoyer de notification sonore',style.silent)),
  el('section',{class:'editor-section'},el('h3',{},'Informations'),check('showSource','Afficher la source',style.showSource),dropdown('sourcePlacement','Position de la source',[['author','En haut (auteur)'],['footer','En bas (pied de page)']],style.sourcePlacement),check('showDescription','Afficher le résumé',style.showDescription),dropdown('descriptionLimit','Longueur maximale du résumé',[['200','200 caractères'],['500','500 caractères'],['800','800 caractères'],['1200','1 200 caractères'],['1600','1 600 caractères'],['2000','2 000 caractères'],['3000','3 000 caractères (embed classique)']],String(style.descriptionLimit)),check('showDate','Afficher la date',style.showDate),check('showCategories','Afficher les catégories du flux',style.showCategories),dropdown('titleSize','Taille du titre (carte moderne)',[['small','Petite'],['normal','Normale'],['large','Grande']],style.titleSize),check('separator','Séparer les informations et le bouton (carte moderne)',style.separator),dropdown('separatorSpacing','Espacement du séparateur',[['small','Compact'],['large','Aéré']],style.separatorSpacing)),
  el('details',{class:'editor-section',open:style.customFields?.length?'':null},el('summary',{},'Informations supplémentaires (facultatif)'),el('p',{class:'sub'},'Ajoutez jusqu’à quatre informations. Choisissez une donnée de l’article ou saisissez un texte libre. Les champs laissés vides ne sont pas affichés.'),...Array.from({length:4},(_,i)=>customField(style.customFields?.[i],i))),
  el('details',{class:'editor-section'},el('summary',{},'Icônes et miniature complémentaires (embed classique)'),field('authorIcon','URL de l’icône auteur (HTTPS)','url',style.authorIcon),field('footerIcon','URL de l’icône du pied de page (HTTPS)','url',style.footerIcon),field('thumbnailUrl','URL de miniature supplémentaire (HTTPS)','url',style.thumbnailUrl)),
  el('section',{class:'editor-section'},el('h3',{},'Illustration'),check('showImage','Afficher une illustration',style.showImage),check('showMediaLink','Ajouter un lien sous l’image ou la vidéo',style.showMediaLink),dropdown('imageLayout','Disposition',[['adaptive','Automatique · grande image paysage, miniature sinon'],['top','Image en premier'],['wide','Grande image sous le texte'],['thumbnail','Petite miniature à droite']],style.imageLayout),dropdown('imageDeliveryMode','Transmission de l’illustration',[['attachment','Joindre le fichier à Discord (recommandé)'],['remote','Utiliser uniquement le lien distant']],style.imageDeliveryMode),check('imageSpoiler','Masquer l’image derrière un spoiler (carte moderne)',style.imageSpoiler)));
 function contextControls(){
  const modern=style.format==='components',compact=style.format==='compact';
  const hide=(names,hidden)=>{for(const n of names){const node=controls.querySelector('[name="'+n+'"]');if(node)node.closest('label').hidden=hidden;}};
  hide(['titleSize','separator','separatorSpacing','imageSpoiler'],!modern);
  hide(['color','sourcePlacement','showDate','showButton','buttonLabel','showImage','imageLayout','imageDeliveryMode'],compact);
  hide(['separatorSpacing'],!modern||!style.separator);
  hide(['imageLayout','imageDeliveryMode','showMediaLink'],compact||!style.showImage);
  hide(['buttonLabel'],compact||!style.showButton);
  for(const d of controls.querySelectorAll('details')){if(d.querySelector('[name="authorIcon"]'))d.hidden=style.format!=='embed';if(d.querySelector('[name="customName0"]'))d.hidden=compact;}
  for(const node of controls.querySelectorAll('[name^=customInline]'))node.closest('label').hidden=modern;
 }
 contextControls();
 const panel=el('div',{class:'embed-live'},el('h3',{},'Aperçu Discord'),collection&&!members.length?el('p',{class:'sub'},'Aucun flux n’appartient à cette collection. Ce modèle ne sera utilisé pour aucune publication. Rattachez un flux depuis Flux RSS → Modifier.'):'',el('label',{},'Article de démonstration',sampleSelect),p.content,el('p',{class:'sub'},'L’aperçu utilise le modèle de cette collection. Discord adapte la largeur à l’écran ; l’image peut être améliorée lors de l’envoi. Pour un flux, l’aperçu d’envoi confirme le modèle réellement utilisé.'));
 const readStyle=f=>{for(const k of ['format','color','prefix','imageLayout','imageDeliveryMode','sourcePlacement','footerText','headerText','webhookName','webhookAvatar','authorIcon','footerIcon','thumbnailUrl','buttonLabel','separatorSpacing','titleSize'])style[k]=f.get(k);style.descriptionLimit=Number(f.get('descriptionLimit'));for(const k of ['showSource','showDescription','showDate','showImage','showCategories','linkTitle','showButton','showMediaLink','separator','imageSpoiler','silent'])style[k]=f.has(k);style.customFields=Array.from({length:4},(_,i)=>({name:f.get('customName'+i),value:f.get('customValue'+i),inline:f.has('customInline'+i)})).filter(x=>x.name&&x.value)};
 const identityOverrides=el('details',{class:'editor-section'},el('summary',{},'Identité et textes personnalisés'));
 for(const name of ['webhookName','webhookAvatar','headerText','prefix','footerText','silent']){const field=controls.querySelector('[name="'+name+'"]')?.closest('label');if(field)identityOverrides.append(field);}
 controls.append(identityOverrides);
 const collectionName=controls.children[0],diffusion=controls.children[1],frequency=diffusion.querySelector('[name="collectionInterval"]').closest('label');
 const identity=el('div',{},collectionName,frequency,el('section',{class:'editor-section'},el('h3',{},'Flux rattachés'),members.length?el('ul',{class:'member-list'},...members.map(s=>el('li',{},s.name))):el('p',{class:'sub'},'Aucun flux pour le moment. Rattachez un flux depuis le menu Flux RSS.')));
 const tabs=editorTabs([['Collection',identity],['Diffusion',diffusion],['Présentation Discord',el('div',{class:'embed-workbench'},controls,panel)]]);
 openEditor(collection?'Configurer · '+c.name:'Nouvelle collection',[tabs],async f=>{
  const name=String(f.get('name')).trim();if(!name)throw Error('Le nom est obligatoire.');
  readStyle(f);RDBDelivery.beforeChangingDestinations(cfg);
  const id=c.id||crypto.randomUUID(),result={id,name,style:{...style},...(f.get('collectionInterval')?{intervalMinutes:Number(f.get('collectionInterval'))}:{})};
  if(collection){if(!f.get('collectionInterval'))delete collection.intervalMinutes;Object.assign(collection,result);}else cfg.collections.push(result);
  if(result.intervalMinutes)for(const source of cfg.sources.filter(s=>s.collectionIds.includes(id)))source.intervalMinutes=RDBPolicy.interval(cfg,source);
  cfg.rules=cfg.rules.map(r=>({...r,collectionIds:r.collectionIds.filter(cid=>cid!==id)})).filter(r=>r.sourceIds.length||r.collectionIds.length);
  saveRules(f,assigned,name,[],[id]);markChanged();notify(localOrRemote())
 });
 $('#editor').classList.add('wide-editor');
 $('#editor-fields').addEventListener('input',()=>{
  const f=new FormData($('#editor-form'));if(!f.has('format'))return;readStyle(f);p.setArticle(f.get('previewArticle')==='example'?sampleArticle:articles[Number(f.get('previewArticle'))]);controls.classList.toggle('compact-settings',style.format==='compact');contextControls();
 },{signal:editorSignal()});
}
let activeEditorController=null;
function editorSignal(){if(activeEditorController)activeEditorController.abort();activeEditorController=new AbortController();return activeEditorController.signal}
function editDestination(d){
 openEditor(d?'Modifier le salon':'Ajouter un salon Discord',[field('name','Nom du salon Discord','text',d?.name||'',{required:'',maxlength:'100'}),el('p',{class:'sub'},'Vous pourrez enregistrer le lien qui permet à l’application de publier dans ce salon. Il sera protégé sur GitHub.')],async f=>{
  const name=String(f.get('name')).trim();if(!name)throw Error('Nom obligatoire.');
  if(d)d.name=name;else{const id=crypto.randomUUID();cfg.destinations.push({id,name,secretName:'DISCORD_WEBHOOK_'+id.replace(/-/g,'').toUpperCase(),enabled:true})}
  markChanged();notify(localOrRemote())
 })
}
function validateWebhook(value){let u;try{u=new URL(value)}catch{throw Error('Collez une URL de webhook Discord valide.');}if(u.protocol!=='https:'||u.hostname!=='discord.com'||u.port||u.username||u.password||u.search||u.hash||!/^\/api\/(?:v\d+\/)?webhooks\/\d{16,22}\/[\w-]{30,200}$/.test(u.pathname))throw Error('Collez une URL de webhook Discord valide, sans paramètres.');return u.href}
function webhookDialog(d){
 if(!token){notify('Connectez GitHub dans Paramètres > Général.');return}if(dirty){notify('Enregistrez d’abord la configuration sur GitHub.');return}
 if(!/^DISCORD_WEBHOOK_[A-Z0-9_]+$/.test(d.secretName)){notify('Le lien de connexion de ce salon est invalide.');return}
 openEditor('Connecter le salon '+d.name,[el('p',{class:'sub'},'Dans Discord, ouvrez les paramètres du salon, puis Intégrations → Webhooks. Copiez l’URL du webhook et collez-la ici. Le lien est enregistré de manière sécurisée sur GitHub.'),field('webhook','Lien Discord (URL du webhook)','password','',{required:'',autocomplete:'off'})],async f=>{
  const url=validateWebhook(String(f.get('webhook')).trim());$('#editor-fields input[name=webhook]').value='';
  if(!window.sodium)throw Error('Module de chiffrement non chargé. Actualisez la page.');
  await window.sodium.ready;
  const res=await github('/actions/secrets/public-key');const key=await res.json();
  const sodium=window.sodium,variant=sodium.base64_variants.ORIGINAL,publicKey=sodium.from_base64(key.key,variant);
  const sealed=sodium.crypto_box_seal(sodium.from_string(url),publicKey);
  await github('/actions/secrets/'+encodeURIComponent(d.secretName),{method:'PUT',body:JSON.stringify({encrypted_value:sodium.to_base64(sealed,variant),key_id:key.key_id})});
  await refreshSecrets();notify('Lien du salon enregistré de manière sécurisée.')
 },'Chiffrer et enregistrer')
}
function testDestination(d){
 if(!token||dirty||!secretNames?.has(d.secretName)){notify('Connectez GitHub et enregistrez le lien du salon avant d’envoyer un test.');return}
 openEditor('Tester '+d.name,[el('p',{class:'sub'},'Un unique message de test sera envoyé sur le véritable salon Discord. Aucun article ne sera diffusé.'),dropdown('collection','Design de collection',[['','Modèle par défaut'],...cfg.collections.map(c=>[c.id,c.name])],'')],async f=>{
  await github('/actions/workflows/test-destination.yml/dispatches',{method:'POST',body:JSON.stringify({ref:'main',inputs:{destination_id:d.id,secret_name:d.secretName,collection_id:String(f.get('collection')||'')}})});
  notify('Test demandé à GitHub Actions. Vérifiez le résultat dans Actions.')
 },'Envoyer un message de test')
}
function toggleDelivery(){
 if(!token){notify('Connectez votre compte GitHub pour enregistrer ce réglage.');return}
 const state=RDBDelivery.status(cfg);
 if(state.started){
  if(!confirm('Suspendre les envois vers Discord ? Vos flux continueront d’être consultés.'))return;
  RDBDelivery.pause(cfg);
 }else{
  if(!state.configured){notify('Choisissez d’abord un salon Discord dans les réglages d’un flux.');return}
  if(!confirm('Démarrer les envois vers tous les salons cochés dans vos flux ? Seuls les nouveaux articles seront envoyés, sans rattraper les anciens.'))return;
  RDBDelivery.start(cfg);
 }
 markChanged();notify(localOrRemote());draw();
}
function deliverySettings(){
 const state=RDBDelivery.status(cfg);
 const label=state.started?'Envois activés':state.partial?'Envois partiels':'Envois en pause';
 const summary=state.configured?'Les nouveaux articles sont destinés aux salons cochés dans vos flux.':'Aucun salon n’est encore choisi dans vos flux. Ajoutez un salon Discord, puis cochez-le dans les réglages du flux.';
 return el('section',{class:'card form-section'},el('h2',{},'Envoi des articles vers Discord'),pill(label,!state.started),el('p',{class:'sub'},summary),el('p',{class:'sub'},'Les envois fonctionnent même lorsque votre ordinateur est éteint. Mettre les envois en pause ne stoppe pas la collecte des flux.'),el('div',{class:'actions'},button(state.started?'Mettre les envois en pause':'Démarrer les envois',toggleDelivery,'primary',!token||(!state.started&&!state.configured)),state.partial?button('Mettre les envois en pause',()=>{if(confirm('Suspendre tous les envois vers Discord ?')){RDBDelivery.pause(cfg);markChanged();draw()}}):'',el('a',{href:'https://github.com/'+repo+'/actions/workflows/collect.yml',target:'_blank',rel:'noopener noreferrer'},'Voir l’activité sur GitHub ↗')));
}
const APP_VERSION='0.6.6';
let updateInfo=null,updateChecked=null,updateBusy=false,updateError='';
const updateAvailable=()=>updateInfo?.status==='available';
const updateLabel=()=>({available:'Nouvelle version disponible',current:'Application à jour',unavailable:'Aucune release accessible sur GitHub',incomplete:'Release publiée, exécutable vérifiable indisponible'}[updateInfo?.status]||'Pas encore vérifié');
async function checkUpdates(quiet=false){
 if(!desktop||updateBusy)return;
 updateBusy=true;updateError='';if(!quiet)draw();
 try{updateInfo=await invoke('check_update');updateChecked=new Date().toISOString();if(updateAvailable())notify('Nouvelle version disponible : '+updateInfo.latest);else if(!quiet)notify(updateLabel());}
 catch(e){updateError=String(e);updateInfo=null;if(!quiet)notify(updateError)}
 finally{updateBusy=false;if(!$('#editor').open)draw()}
}
function updateDialog(){
 if(!updateAvailable())return;
 if(dirty||remoteBusy){notify('Attendez la fin de l’enregistrement de vos réglages.');return}
 const selected=updateInfo;
 openEditor('Installer '+selected.latest,[
  el('p',{class:'sub'},'La nouvelle version sera téléchargée depuis le dépôt officiel, vérifiée, puis l’application redémarrera. Votre jeton et vos flux sont conservés. Une copie de l’ancien exécutable reste dans le dossier.'),
  selected.notes?el('p',{class:'update-note'},selected.notes):''
 ],async()=>{if(dirty||remoteBusy)throw Error('Enregistrement en cours. Réessayez.');await invoke('install_update',{expectedVersion:selected.latest})},'Télécharger et redémarrer')
}
function updateSettings(){
 return el('section',{class:'card form-section'},el('h2',{},'Version et mises à jour'),el('div',{class:'diagnostic-grid'},el('div',{},el('small',{},desktop?'Version installée':'Version de l’interface'),el('strong',{},updateInfo?.current||APP_VERSION)),el('div',{},el('small',{},'Dernière release GitHub'),el('strong',{},updateInfo?.latest||'—'))),desktop?el('p',{class:'sub'},updateBusy?'Recherche en cours…':updateError||updateLabel()+(updateChecked?' · Vérifié le '+dateFormat(updateChecked):'')):'',el('div',{class:'actions'},desktop?button(updateBusy?'Recherche…':'Rechercher une mise à jour',()=>checkUpdates(),'secondary small',updateBusy):'',desktop&&updateAvailable()?button('Installer '+updateInfo.latest,updateDialog,'primary',dirty||remoteBusy):'',el('a',{href:'https://github.com/Gabryel666/RSS-Discord-Bridge-Next/releases',target:'_blank',rel:'noopener noreferrer'},'Versions GitHub ↗')));
}
function setupSettings(v){
 const tabs=[['general','Général'],['collections','Collections'],['destinations','Salons Discord']];
 v.append(heading('Paramètres','Gérez l’envoi de vos articles, les collections, vos salons et votre connexion GitHub.'),el('div',{class:'settings-tabs'},...tabs.map(([id,label])=>button(label,()=>{settingsPage=id;draw()},settingsPage===id?'tab active':'tab'))));
 if(settingsPage==='general'){
  v.append(updateSettings(),deliverySettings(),el('section',{class:'card form-section'},el('h2',{},'Connexion GitHub'),el('p',{class:'sub'},token?'Configuration de '+repo:'Connectez votre compte GitHub pour enregistrer vos flux et vos salons.'),el('div',{class:'actions'},token?button('Déconnecter',disconnect):button('Connecter GitHub',connectDialog,'primary')),el('p',{class:'sub'},desktop?'Connexion restaurée automatiquement sur ce profil Windows. La configuration est enregistrée directement sur GitHub.':'Les flux et les noms sont visibles si le dépôt est public. Les liens de connexion Discord sont protégés.')),
  el('section',{class:'card form-section'},el('h2',{},'Sauvegarde'),el('p',{class:'sub'},'Exportez vos collections, sources et destinations, sans aucun secret.'),el('div',{class:'actions'},button('Exporter JSON',()=>{const a=el('a',{download:'rdb-next-config.json',href:URL.createObjectURL(new Blob([JSON.stringify(cfg,null,2)],{type:'application/json'}))});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}),button('Réinitialiser la démo',()=>{if(token){notify('Déconnectez GitHub avant de réinitialiser.');return}if(confirm('Effacer les changements locaux ?')){cfg=structuredClone(window.DEMO);localChanges=false;safeStorage.remove(storageKey);draw();loadRuntime()}}))))
 }else if(settingsPage==='collections'){
  v.append(el('div',{class:'section-head'},el('h2',{},'Collections'),button('Nouvelle collection',()=>editCollection(),'primary')),el('div',{class:'grid collection-grid'},...cfg.collections.map(c=>{
   const style=styleOf(c),count=cfg.sources.filter(s=>s.collectionIds.includes(c.id)).length,filters=cfg.rules.filter(r=>r.collectionIds.includes(c.id)&&r.enabled!==false&&(r.include?.length||r.exclude?.length)).length;
   return el('article',{class:'card'},el('div',{class:'section-head'},el('h2',{},c.name),pill(count+' flux',!count)),!count?el('p',{class:'sub'},'Aucun flux rattaché : ce modèle ne sera pas utilisé.'):'',el('p',{class:'sub'},(c.intervalMinutes?intervalLabel(c.intervalMinutes):'Fréquences historiques')+' · '+(cfg.rules.filter(r=>r.collectionIds.includes(c.id)&&r.enabled!==false).map(r=>cfg.destinations.find(d=>d.id===r.destinationId)?.name).filter(Boolean).join(', ')||'Aucun salon')),el('p',{class:'sub'},({embed:'Embed classique',components:'Carte moderne',compact:'Texte compact'}[style.format]||'Embed classique')+' · '+(filters?filters+' salon(s) avec filtre':'Aucun filtre de diffusion')),el('div',{class:'actions'},button('Configurer la collection',()=>editCollection(c),'primary'),button('Supprimer',()=>{if(count){notify('Retirez cette collection des sources avant de la supprimer.');return}if(confirm('Supprimer la collection ?')){cfg.collections=cfg.collections.filter(x=>x.id!==c.id);cfg.rules=cfg.rules.map(r=>({...r,collectionIds:r.collectionIds.filter(id=>id!==c.id)})).filter(r=>r.collectionIds.length||r.sourceIds.length);markChanged();draw()}},'danger small')))
  })))
 }else{
  v.append(el('div',{class:'section-head'},el('h2',{},'Salons Discord'),button('Ajouter un salon',()=>editDestination(),'primary')),el('p',{class:'sub'},token?secretMessage||'Les liens de connexion de vos salons sont protégés. Envoyez un test pour vérifier que chaque salon reçoit bien les messages.':'Connectez GitHub pour enregistrer les salons et envoyer un message de test.'),panel(...cfg.destinations.map(d=>{
   const count=cfg.sources.filter(s=>routingFor(s).some(r=>r.destinationId===d.id)).length;
   const registered=secretNames?.has(d.secretName);
   return el('article',{class:'entry destination-row'},el('div',{},el('strong',{},d.name),el('p',{},count+' flux relié(s) au salon'),pill(secretNames===null?'Connexion à vérifier':registered?'Lien enregistré':'Lien à renseigner',!registered)),el('div',{class:'actions'},button('Modifier',()=>editDestination(d)),button(registered?'Changer le lien':'Connecter le salon',()=>webhookDialog(d)),button('Envoyer un test',()=>testDestination(d),'secondary small',!token||dirty||!registered),button('Supprimer',()=>{if(count){notify('Décochez d’abord ce salon dans les flux qui l’utilisent.');return}if(confirm('Retirer ce salon de l’application ? Son lien de connexion restera enregistré sur GitHub.')){cfg.destinations=cfg.destinations.filter(x=>x.id!==d.id);cfg.rules=cfg.rules.filter(r=>r.destinationId!==d.id);markChanged();draw()}},'danger small')))
  })),token?el('div',{class:'actions section-head'},button('Vérifier les connexions',async()=>{await refreshSecrets();draw()}),el('a',{href:'https://github.com/'+repo+'/settings/secrets/actions',target:'_blank',rel:'noopener noreferrer'},'Liens protégés sur GitHub ↗'),el('a',{href:'https://github.com/'+repo+'/actions/workflows/test-destination.yml',target:'_blank',rel:'noopener noreferrer'},'Résultats des tests ↗')):'');
 }
}
function sourceDiagnostic(s){
 const h=runtime?.sources?.[s.id]||{},error=h.error||'',due=RDBPolicy.nextCheck(cfg,s,h),next=s.enabled===false?'Flux suspendu':due===null||due<=Date.now()?'Dès le prochain passage GitHub':dateFormat(new Date(due).toISOString())+' (au plus tôt)';
 const hint=/HTTP (401|403)/.test(error)?'Le site refuse l’accès automatique. Vérifiez le flux officiel ; aucune protection ne sera contournée.':/HTTP (404|410)/.test(error)?'Le flux a été déplacé ou supprimé. Vérifiez son adresse.':/HTTP (429|5\d\d)/.test(error)?'Le serveur est temporairement indisponible ou limite les requêtes. Réessayez plus tard.':error?'Vérifiez que l’adresse pointe vers un flux RSS ou Atom accessible.':'';
 openEditor('Diagnostic · '+s.name,[
  el('div',{class:'diagnostic-grid'},...[['État',!s.enabled?'En pause':h.status==='error'?'Erreur':h.status==='ok'?'Accessible':'Pas encore vérifié'],['Fréquence',intervalLabel(RDBPolicy.interval(cfg,s))],['Prochaine vérification',next],['Dernière vérification',dateFormat(h.lastCheck)],['Dernier succès',dateFormat(h.lastSuccess)],['Dernier article',articleDateFormat(lastArticle(s))],['Articles dans le dernier flux',h.itemCount??'—'],['Articles illustrés',h.imageCount==null?'—':h.imageCount+' / '+(h.itemCount??'—')],['Articles exclus par le flux',(runtime?.articles||[]).filter(a=>a.sourceId===s.id&&RDBArticleState.sourceExcluded(s,a)).length],['Catégories détectées',RDBArticleState.knownCategories(runtime?.articles,s.id).length],['Erreurs consécutives',h.consecutiveErrors??'—'],['Dernière réponse',h.lastResult==='unchanged'?'Inchangé (304)':h.lastResult==='updated'?'Flux récupéré':error||'—']].map(([label,value])=>el('div',{},el('small',{},label),el('strong',{},value)))),
  error?el('p',{class:'sub'},error+' · '+hint):'',el('a',{href:s.url,target:'_blank',rel:'noopener noreferrer'},'Ouvrir le flux original ↗'),
  el('p',{class:'sub'},'La collecte forcée vérifie uniquement ce flux sans attendre sa fréquence. Les nouveaux articles éligibles peuvent être envoyés sur Discord. Actualiser le journal ne déclenche aucune collecte.'),
  button('Collecter ce flux maintenant',async e=>{if(!confirm('Collecter '+s.name+' maintenant, sans attendre sa prochaine échéance ?'))return;const b=e.currentTarget;b.disabled=true;try{await github('/actions/workflows/collect.yml/dispatches',{method:'POST',body:JSON.stringify({ref:'main',inputs:{force:'true',source_id:s.id}})});b.textContent='Collecte demandée';notify('Collecte de ce flux demandée. Le journal sera actualisé après son exécution.')}catch(e){b.disabled=false;notify(e.message)}},'primary',!token||dirty||remoteBusy||s.enabled===false)
 ],async()=>{},'Fermer');
}
function sourceTable(v){
 const search=el('input',{placeholder:'Rechercher une source…','aria-label':'Rechercher une source'});search.value=query;const tbody=el('tbody'),collectionFilter=select('sourceCollection',[['','Toutes les collections'],...cfg.collections.map(c=>[c.id,c.name])],sourceCollection),healthFilter=select('sourceHealth',[['','Tous les états'],['ok','Opérationnelles'],['error','En erreur'],['paused','En pause']],sourceHealth);collectionFilter.setAttribute('aria-label','Filtrer les collections');healthFilter.setAttribute('aria-label','Filtrer les états');
 function renderRows(){tbody.replaceChildren(...cfg.sources.filter(s=>(s.name+' '+s.url).toLowerCase().includes(query.toLowerCase())&&(!sourceCollection||s.collectionIds.includes(sourceCollection))&&(!sourceHealth||(sourceHealth==='paused'?!s.enabled:s.enabled&&runtime?.sources?.[s.id]?.status===sourceHealth))).map(s=>{
 const health=runtime?.sources?.[s.id],status=health?.status==='ok'?'Collecté '+dateFormat(health.lastCheck):health?.error||'En attente';
 return el('tr',{},el('td',{},el('div',{class:'source-name'},s.name),el('div',{class:'source-url',title:s.url},s.url),health?.resolvedFeedUrl&&health.resolvedFeedUrl!==s.url?el('a',{class:'source-url',href:health.resolvedFeedUrl,target:'_blank',rel:'noopener noreferrer'},'Flux détecté ↗'):'') ,el('td',{},s.collectionIds.map(id=>cfg.collections.find(c=>c.id===id)?.name).filter(Boolean).join(', ')||'—'),el('td',{},destinationNames(s).map(n=>pill(n)),destinationNames(s).length?'':'—'),el('td',{},articleDateFormat(lastArticle(s))),el('td',{},intervalLabel(RDBPolicy.interval(cfg,s))),el('td',{},pill(s.enabled?(health?.status==='error'?'Erreur':'Active'):'Pause',!s.enabled||health?.status==='error'),el('div',{class:'source-url'},status),health?.imageRefresh?el('div',{class:'source-url'},'Images : '+health.imageRefresh.checked+'/'+health.imageRefresh.total+' vérifiées · '+health.imageRefresh.improved+' améliorées'):'') ,el('td',{},el('div',{class:'source-actions'},button('Modifier',()=>openSource(s)),button('Diagnostic',()=>sourceDiagnostic(s)),button(bulkImagePending.has(s.id)?'Images en cours…':'Récupérer les images',()=>refreshImages(s),'secondary small',!token||bulkImagePending.has(s.id)||bulkImagePending.has('*')))))
 }));if(!tbody.children.length)tbody.append(el('tr',{},el('td',{colspan:'7',class:'empty'},'Aucune source trouvée.')))}
 search.addEventListener('input',()=>{query=search.value;renderRows()});collectionFilter.onchange=()=>{sourceCollection=collectionFilter.value;renderRows()};healthFilter.onchange=()=>{sourceHealth=healthFilter.value;renderRows()};renderRows();
 v.append(heading('Flux RSS','Choisissez les sites que vous suivez et les salons qui recevront leurs articles.',el('div',{class:'actions'},button(bulkImagePending.has('*')?'Images en cours…':'Récupérer toutes les images',()=>refreshImages({id:'*',name:'tous les flux'}),'secondary',!token||bulkImagePending.has('*')),button('Ajouter un flux',()=>openSource(),'primary'))),panel(el('div',{class:'panel-head filter-bar'},search,collectionFilter,healthFilter,el('span',{class:'muted'},cfg.sources.length+' sources')),el('div',{class:'table-wrap'},el('table',{},el('thead',{},el('tr',{},...['Flux','Collection','Salons Discord','Dernier article','Fréquence','État',''].map(x=>el('th',{},x)))),tbody))))
}
function isArticleBlocked(a){return RDBArticleState.blocked(cfg,a.key);}
function isSourceExcluded(a){return RDBArticleState.sourceExcluded(cfg.sources.find(s=>s.id===a.sourceId),a);}
function articleEditorial(a){return RDBArticleState.editorial(cfg,cfg.sources.find(s=>s.id===a.sourceId),a);}
function toggleArticle(a){
 if(!token||!a.key||dirty||remoteBusy)return;
 const next=new Set(cfg.blockedArticles||[]),was=next.has(a.key);
 if(was)next.delete(a.key);else{if(next.size>=10000){notify('Limite d’articles bloqués atteinte.');return}next.add(a.key);}
 cfg.blockedArticles=[...next];markChanged();draw();
 if(!desktop)void saveRemote();
 notify(was?'Publication réautorisée (aucun renvoi automatique).':'Blocage en cours d’enregistrement sur GitHub.');
}
const manualPending=new Map();
const bulkImagePending=new Map();
async function refreshImages(s){
 if(!token||bulkImagePending.has(s.id))return;
 const total=(runtime?.articles||[]).filter(a=>s.id==='*'||a.sourceId===s.id).length;if(!total){notify('Aucun article collecté pour ce flux.');return;}
 if(!confirm('Rechercher et améliorer les illustrations des '+total+' articles de '+s.name+' ? Aucun message Discord ne sera envoyé.'))return;
 const requestId=crypto.randomUUID();bulkImagePending.set(s.id,requestId);draw();
 try{
  await github('/actions/workflows/image-check.yml/dispatches',{method:'POST',body:JSON.stringify({ref:'main',inputs:{source_id:s.id,article_key:'',request_id:requestId}})});
  notify('Récupération des images demandée. Elle peut prendre plusieurs minutes.');
  for(let n=0;n<100;n++){
   await new Promise(resolve=>setTimeout(resolve,15000));if(!token)break;
   try{const response=await github('/actions/workflows/image-check.yml/runs?event=workflow_dispatch&per_page=30');const run=(await response.json()).workflow_runs?.find(x=>x.display_title==='Vérification image '+requestId);await loadRuntime();const report=s.id==='*'?runtime?.imageRefresh:runtime?.sources?.[s.id]?.imageRefresh;if(run?.status==='completed'){notify(report?.requestId===requestId?report.checked+'/'+report.total+' articles vérifiés, '+report.improved+' illustrations améliorées.'+(report.status==='partial'?' Relancez pour continuer.':''):('Action '+run.conclusion+' : consultez GitHub.'));break}}catch{}
  }
 }catch(e){notify(e.message)}finally{bulkImagePending.delete(s.id);if(!$('#editor').open)draw()}
}
const imagePending=new Map(), requestResults=new Map();
const runStates={queued:'En file d’attente GitHub',requested:'Demandé à GitHub',waiting:'En attente',pending:'En attente',in_progress:'Action GitHub en cours',cancelled:'Action annulée',failure:'Action en échec',success:'Action terminée',timed_out:'Action expirée',unknown:'Suivi indisponible'};
const requestLabel=e=>runStates[e?.status]||'Demande envoyée';
async function trackRequest({workflow,runName,key,pending,request,article,resultField}){
 const targetRepo=repo;
 for(let count=0;count<45;count++){
  await new Promise(resolve=>setTimeout(resolve,count?8000:2500));if(repo!==targetRepo||!token){pending.delete(key);return}
  let run;
  try{
   const response=await github('/actions/workflows/'+workflow+'/runs?event=workflow_dispatch&per_page=30');
   run=(await response.json()).workflow_runs?.find(x=>x.display_title===runName);
   if(run){request.status=run.status==='completed'?run.conclusion:run.status;request.runId=run.id;}
  }catch{request.status='unknown';}
  await loadRuntime();
  const a=runtime?.articles?.find(x=>x.sourceId===article.sourceId&&x.key===article.key);
  const latest=resultField==='manual'?a?.manualDeliveries?.find(e=>e.requestId===request.requestId&&e.status!=='sending'):a?.imageValidation?.checkedAt&&a.imageValidation.checkedAt!==article.imageValidation?.checkedAt?a.imageValidation:null;
  if(latest||run?.status==='completed'){
   pending.delete(key);requestResults.set(resultField+'|'+key,{...request,status:latest?(latest.status==='sent'||latest.status==='verified'?'success':latest.status==='failed'?'failure':run?.conclusion||'success'):request.status,reason:latest?.reason||requestLabel(request)});
   notify(latest?.reason||requestLabel(request));if(!$('#editor').open)draw();return;
  }
 }
 pending.delete(key);requestResults.set(resultField+'|'+key,{...request,status:'unknown',reason:'Résultat non confirmé : consultez GitHub avant de relancer.'});if(!$('#editor').open)draw();
}
function requestBadge(resultField,key,pending){
 const r=pending.get(key)||requestResults.get(resultField+'|'+key);if(!r)return '';
 return el('span',{class:'request-state'},pill(r.reason||requestLabel(r),!['success','in_progress','queued','requested'].includes(r.status)),r.runId?el('a',{href:'https://github.com/'+repo+'/actions/runs/'+r.runId,target:'_blank',rel:'noopener noreferrer'},'Voir l’action ↗'):'');
}
function imageDeliveryLabel(v){return ({attached:'Image jointe au message',remote:'Image par lien', 'remote-fallback':'Image par lien (fichier non joint)',missing:'Aucune image lors de l’envoi', 'attachment-rejected':'Fichier refusé'})[v]||'';}

function manualDestinations(a){
 const source=cfg.sources.find(s=>s.id===a.sourceId);return source?cfg.destinations.filter(d=>d.enabled!==false&&routingFor(source).some(r=>r.destinationId===d.id)):[];
}
function manualDialog(a){
 if(isArticleBlocked(a)||isSourceExcluded(a)){notify('Cet article est bloqué par vos réglages.');return}
 if(!token||dirty||remoteBusy){notify('Connectez GitHub et attendez la synchronisation des réglages.');return}
 if(manualPending.has(a.sourceId+'|'+a.key)){notify('Un envoi est déjà demandé pour cet article. Actualisez le journal.');return}
 const options=manualDestinations(a);if(!options.length){notify('Associez d’abord ce flux à un salon Discord.');return}
 const source=cfg.sources.find(s=>s.id===a.sourceId);
 const styleFor=d=>styleOf(cfg.collections.find(c=>source.collectionIds.includes(c.id)&&routingFor(source).find(r=>r.destinationId===d)?.collectionIds.includes(c.id))||cfg.collections.find(c=>source.collectionIds.includes(c.id)));
 const assessment=articleEditorial(a),destination=select('destination',options.map(d=>[d.id,d.name+(assessment.rejected?.some(r=>r.destinationId===d.id)?' · hors filtre automatique':'')]),options[0].id),p=preview(styleFor(options[0].id),a);
 const previewHolder=el('div',{},p.content);
 destination.addEventListener('change',()=>previewHolder.replaceChildren(preview(styleFor(destination.value),a).content));
 openEditor('Envoyer cet article sur Discord',[el('strong',{},a.title),el('label',{},'Salon à utiliser',destination),previewHolder,el('p',{class:'sub'},'Envoi ponctuel, même si les envois automatiques sont en pause ou si cet article est déjà publié. Le message utilisera le modèle actuel de la collection. Une nouvelle copie peut apparaître dans Discord. Un envoi manuel peut contourner le filtre de diffusion du salon, mais jamais les exclusions du flux ni un blocage individuel.'),el('a',{href:'https://github.com/'+repo+'/actions/workflows/manual-send.yml',target:'_blank',rel:'noopener noreferrer'},'Suivre les envois manuels ↗')],async f=>{
  if(dirty||remoteBusy)throw Error('Enregistrement en cours. Réessayez.');
  const id=String(f.get('destination')),requestId=crypto.randomUUID();
  await github('/actions/workflows/manual-send.yml/dispatches',{method:'POST',body:JSON.stringify({ref:'main',inputs:{source_id:a.sourceId,article_key:a.key,destination_id:id,request_id:requestId}})});
  const pendingKey=a.sourceId+'|'+a.key,request={requestId,status:'requested'};manualPending.set(pendingKey,request);notify('Envoi demandé à GitHub. Suivez son état dans l’article.');
  void trackRequest({workflow:'manual-send.yml',runName:'Envoi manuel '+requestId,key:pendingKey,pending:manualPending,request,article:a,resultField:'manual'});
 },'Confirmer l’envoi');
}
function manualBadges(a){
 const last=new Map();for(const e of a.manualDeliveries||[])last.set(e.destinationId,e);
 return [...last.values()].map(e=>pill((cfg.destinations.find(d=>d.id===e.destinationId)?.name||e.destinationId)+' · '+({sent:'Envoyé manuellement',sending:'Envoi réservé',uncertain:'Envoi à vérifier',failed:'Envoi refusé'}[e.status]||e.status)+' · '+dateFormat(e.updatedAt)+(imageDeliveryLabel(e.imageDelivery)?' · '+imageDeliveryLabel(e.imageDelivery):''),e.status!=='sent'));
}
async function verifyImage(a){
 if(!token||!a.key)return;
 const key=a.sourceId+'|'+a.key;if(imagePending.has(key))return;
 const requestId=crypto.randomUUID(),request={requestId,status:'requested'};imagePending.set(key,request);draw();
 try{
  await github('/actions/workflows/image-check.yml/dispatches',{method:'POST',body:JSON.stringify({ref:'main',inputs:{source_id:a.sourceId,article_key:a.key,request_id:requestId}})});
  notify('Vérification de l’illustration demandée. Aucun envoi Discord.');
  void trackRequest({workflow:'image-check.yml',runName:'Vérification image '+requestId,key,pending:imagePending,request,article:a,resultField:'image'});
 }catch(e){imagePending.delete(key);notify(e.message);draw()}
}
let publicationSource='',publicationDelivery='',publicationEditorial='';
const editorialLabels={eligible:'Éligible',excluded:'Exclu par filtre',blocked:'Bloqué',inactive:'Sans diffusion active'};
function displayPublications(v){
 const entries=[...(runtime?.articles||[])].sort((a,b)=>(Date.parse(b.publishedAt||b.observedAt)||0)-(Date.parse(a.publishedAt||a.observedAt)||0));
 const search=el('input',{placeholder:'Rechercher un article…','aria-label':'Rechercher un article'}),results=el('div',{class:'publications '+publicationMode});
 const collectionFilter=select('publicationCollection',[['','Toutes les collections'],...cfg.collections.map(c=>[c.id,c.name])],publicationCollection);
 const sourceFilter=select('publicationSource',[['','Tous les flux'],...cfg.sources.map(s=>[s.id,s.name])],publicationSource);
 const editorialFilter=select('publicationEditorial',[['','Toutes les décisions'],['eligible','Éligibles'],['excluded','Exclus par filtre'],['blocked','Bloqués'],['inactive','Sans diffusion active']],publicationEditorial);
 const deliveryFilter=select('publicationDelivery',[['','Tous les envois'],['sent','Publiés'],['not-sent','Non publiés'],['pending','En cours'],['failed','En échec'],['uncertain','À vérifier']],publicationDelivery);
 const count=el('span',{class:'muted'});search.value=publicationQuery;
 for(const [field,label] of [[collectionFilter,'Collection'],[sourceFilter,'Flux'],[editorialFilter,'Décision éditoriale'],[deliveryFilter,'État Discord']])field.setAttribute('aria-label',label);
 function updateSources(){
  const allowed=cfg.sources.filter(s=>!publicationCollection||s.collectionIds.includes(publicationCollection));
  if(!allowed.some(s=>s.id===publicationSource))publicationSource='';
  sourceFilter.replaceChildren(el('option',{value:''},'Tous les flux'),...allowed.map(s=>el('option',{value:s.id},s.name)));sourceFilter.value=publicationSource;
 }
 function render(){
  const q=search.value.toLowerCase(),found=entries.map(a=>({a,s:cfg.sources.find(s=>s.id===a.sourceId),editorial:articleEditorial(a),delivery:RDBArticleState.summary(a)})).filter(({a,s,editorial,delivery})=>[a.title,a.sourceName,a.description,a.link,...(a.categories||[])].join(' ').toLowerCase().includes(q)&&(!publicationCollection||s?.collectionIds.includes(publicationCollection))&&(!publicationSource||a.sourceId===publicationSource)&&(!publicationEditorial||editorial.status===publicationEditorial)&&(!publicationDelivery||delivery.status===publicationDelivery));
  const excludedCount=found.filter(x=>['excluded','blocked'].includes(x.editorial.status)).length;
  count.textContent=found.length+' article(s)'+(excludedCount?' · '+excludedCount+' en gris':'')+' · '+runtimeMessage;results.className='publications '+publicationMode;
  results.replaceChildren(...found.map(({a,s,editorial,delivery})=>{
   const c=cfg.collections.find(c=>s?.collectionIds.includes(c.id));let href;try{const u=new URL(a.link);if(['http:','https:'].includes(u.protocol))href=u.href}catch{}
   const blocked=editorial.status==='blocked',excluded=editorial.status==='excluded',sourceFiltered=editorial.scope==='source';
   const pending=manualPending.has(a.sourceId+'|'+a.key),key=a.sourceId+'|'+a.key;
   const details=el('details',{class:'article-details'},el('summary',{},'Détails et diagnostic'),
    el('div',{class:'actions article-info'},pill(a.baseline?'Collecté avant activation':'Nouvel article'),a.imageSource==='article'?pill('Image trouvée sur le site'):a.imageUrl?pill('Image du flux'):pill('Sans illustration',true),
     ...(a.routes||[]).map(r=>pill((cfg.destinations.find(d=>d.id===r.destinationId)?.name||r.destinationId)+' · '+({pending:'En attente d’envoi',sending:'Envoi en cours',sent:'Publié',retry:'Nouvel essai prévu',uncertain:'À vérifier dans Discord',failed:'Échec d’envoi',cancelled:'Envoi annulé'}[r.deliveryStatus]||(r.status==='filtered'?'Filtré lors de la collecte':'Non envoyé'))+(r.deliveryReason?' · '+r.deliveryReason:''),r.status==='filtered'||['uncertain','failed'].includes(r.deliveryStatus))),
     ...manualBadges(a),requestBadge('manual',key,manualPending),requestBadge('image',key,imagePending),...(a.routes||[]).filter(r=>r.imageDelivery&&imageDeliveryLabel(r.imageDelivery)).map(r=>pill(imageDeliveryLabel(r.imageDelivery),r.imageDelivery==='missing')),a.imageValidation?pill((a.imageValidation.status==='verified'?'Image vérifiée':'Image non confirmée')+' · '+a.imageValidation.reason,a.imageValidation.status!=='verified'):''),
    button(imagePending.has(key)?'Vérification…':'Vérifier l’image',()=>verifyImage(a),'secondary small',!token||imagePending.has(key)));
   const partial=!excluded&&editorial.rejected?.length?el('p',{class:'article-filter-reason'},'Filtré pour '+[...new Set(editorial.rejected.map(r=>cfg.destinations.find(d=>d.id===r.destinationId)?.name||r.destinationId))].join(', ')+' · '+[...new Set(editorial.rejected.map(r=>r.reason))].join(' · ')):'';
   const card=el('article',{class:'entry article editorial-'+editorial.status},el('div',{class:'article-copy'},el('div',{class:'article-meta'},el('span',{},a.sourceName+' · '+articleDateFormat(a.publishedAt||a.observedAt)),c?pill(c.name):''),
    el('div',{class:'article-status-row'},pill(delivery.label,delivery.status!=='sent'),pill(editorialLabels[editorial.status],editorial.status!=='eligible')),
    href?el('a',{href,target:'_blank',rel:'noopener noreferrer',class:'article-title'},a.title):el('strong',{},a.title),editorial.reason?el('p',{class:'article-filter-reason'},editorial.reason):partial,
    a.categories?.length?el('p',{class:'article-categories'},a.categories.join(' · ')):'',el('p',{},a.description||''),
    el('div',{class:'actions article-manual'},el('label',{class:'article-block-switch',title:'Bloquer les futurs envois, sans supprimer les messages déjà publiés.'},el('input',{type:'checkbox',role:'switch','aria-label':'Bloquer la publication',...(blocked?{checked:''}:{}),...(!token||dirty||remoteBusy?{disabled:''}:{}),onchange:()=>toggleArticle(a)}),'Bloquer'),button(pending?'Envoi demandé…':excluded&&!sourceFiltered?'Forcer l’envoi':'Envoyer sur Discord',()=>manualDialog(a),'secondary small',pending||blocked||sourceFiltered||!token||dirty||remoteBusy||!manualDestinations(a).length)),details));
   if(c)card.style.borderLeft='3px solid '+(/^#[0-9a-f]{6}$/i.test(styleOf(c).color)?styleOf(c).color:defaults.color);
   if(a.imageUrl&&/^https:\/\//i.test(a.imageUrl)&&!/^https:\/\/avatars\.githubusercontent\.com\//i.test(a.imageUrl)){
    const img=publicationImage(a.imageUrl,{alt:'',class:'article-thumb'},a.imageValidation?.checkedAt||'',()=>el('div',{class:'article-thumb image-unavailable'},'Image inaccessible'));card.append(href?el('a',{href,target:'_blank',rel:'noopener noreferrer',class:'article-thumb-link','aria-label':'Ouvrir l’article original'},img):img)
   }
   return card
  }));
  if(!found.length)results.append(el('div',{class:'empty'},entries.length?'Aucun article correspondant.':runtime?'Aucun article collecté pour le moment.':runtimeMessage))
 }
 search.addEventListener('input',()=>{publicationQuery=search.value;render()});
 collectionFilter.onchange=()=>{publicationCollection=collectionFilter.value;updateSources();render()};
 sourceFilter.onchange=()=>{publicationSource=sourceFilter.value;render()};
 editorialFilter.onchange=()=>{publicationEditorial=editorialFilter.value;render()};
 deliveryFilter.onchange=()=>{publicationDelivery=deliveryFilter.value;render()};
 updateSources();render();
 v.append(heading('Publications','Les articles filtrés ou bloqués restent visibles en noir et blanc.',button('Actualiser',loadRuntime)),panel(el('div',{class:'publication-toolbar'},el('div',{class:'filter-bar'},search,button(publicationMode==='cards'?'Vue liste':'Vue cartes',()=>{publicationMode=publicationMode==='cards'?'list':'cards';draw()})),el('div',{class:'publication-filters'},...[[collectionFilter,'Collection'],[sourceFilter,'Flux'],[editorialFilter,'Décision éditoriale'],[deliveryFilter,'État Discord']].map(([control,label])=>el('label',{},label,control))),count),results))
}
function draw(){
 updateHeader();$('.mode-label').textContent=nav.find(x=>x[0]===current)?.[2]||'Espace de veille';$('#nav').replaceChildren(...nav.map(([id,icon,label])=>el('button',{class:id===current?'active':'',type:'button',onclick:()=>{current=id;query='';draw();if(id==='publications')void loadRuntime()},'aria-current':id===current?'page':null},el('span',{class:'nav-icon','aria-hidden':'true'},icon),label)));
 const v=$('#view');v.replaceChildren();
 if(current==='sources')sourceTable(v);
 else if(current==='settings')setupSettings(v);
 else if(current==='publications')displayPublications(v);
 else{
  v.append(heading('Vue d’ensemble','Vos articles, vos flux suivis et vos envois Discord.',button('Ajouter un flux',()=>openSource(),'primary')),el('div',{class:'stats'},...[['Sources actives',runtime?.summary?.active??cfg.sources.filter(s=>s.enabled).length],['Articles collectés',runtime?.summary?.stored??'—'],['Sources en erreur',runtime?.summary?.errors??'—']].map(([label,num])=>el('div',{class:'card stat'},el('span',{class:'muted'},label),el('strong',{},num)))),panel(el('div',{class:'panel-head'},el('h2',{},'Flux suivis'),button('Actualiser le journal',loadRuntime)),...cfg.sources.filter(s=>runtime?.sources?.[s.id]?.status==='error').concat(cfg.sources.filter(s=>runtime?.sources?.[s.id]?.status!=='error')).slice(0,6).map(s=>el('div',{class:'entry'},el('strong',{},s.name),' ',pill(s.enabled?'Active':'Suspendue',!s.enabled),el('p',{},'Dernier article : '+articleDateFormat(lastArticle(s))+' · '+(runtime?.sources?.[s.id]?.status==='ok'?'Collecte réussie':runtime?.sources?.[s.id]?.error||'En attente'))))),el('p',{class:'sub'},runtimeMessage))
 }
}

$('#theme').onclick=()=>{const dark=document.body.classList.toggle('dark');safeStorage.set(storageKey+'-theme',dark?'dark':'light')};
$('#sync').onclick=saveRemote;$('#connection-status').onclick=()=>{current='settings';settingsPage='general';draw()};
if(desktop)document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(a&&/^https?:/.test(a.href)){e.preventDefault();invoke('open_link',{url:a.href}).catch(x=>notify(String(x)))}});
if(desktop)window.addEventListener('beforeunload',e=>{if(dirty||remoteBusy){e.preventDefault();e.returnValue=''}});
RDBPolicy.consolidate(cfg);draw();(async()=>{await restoreConnection();await loadRuntime();if(desktop)await checkUpdates(true)})();
function refreshVisibleJournal(){if(!document.hidden&&!$('#editor').open&&Date.now()-lastRuntimeSync>=30000)void loadRuntime();}
window.addEventListener('focus',refreshVisibleJournal);document.addEventListener('visibilitychange',refreshVisibleJournal);setInterval(refreshVisibleJournal,60000);
