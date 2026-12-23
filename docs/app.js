'use strict';
const $=s=>document.querySelector(s), storageKey='rdb-next-demo-v1';
const safeStorage={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}},remove(k){try{localStorage.removeItem(k)}catch{}}};
let cfg=structuredClone(window.DEMO), localChanges=Boolean(safeStorage.get(storageKey)),advanced=safeStorage.get(storageKey+'-advanced')==='true';
try{if(localChanges){const data=JSON.parse(safeStorage.get(storageKey));if(data?.schemaVersion===1&&['sources','collections','destinations','rules'].every(k=>Array.isArray(data[k])))cfg=data;else localChanges=false}}catch{localChanges=false}
document.body.classList.toggle('dark',safeStorage.get(storageKey+'-theme')==='dark');
let current='overview',settingsPage='general',query='',runtime=null,runtimeMessage='Lecture du journal GitHub…',token='',remoteSha='',dirty=false,remoteBusy=false,secretNames=null,secretMessage='',editorAction=null;
const pageMatch=location.hostname.match(/^([a-z0-9-]+)\.github\.io$/i),pathRepo=location.pathname.split('/').filter(Boolean)[0];
const repo=pageMatch&&/^[a-z0-9_.-]+$/i.test(pathRepo||'')?pageMatch[1]+'/'+pathRepo:'Gabryel666/RSS-Discord-Bridge-Next';
const api='https://api.github.com/repos/'+repo,raw='https://raw.githubusercontent.com/'+repo;
const dateFormat=v=>v&&!Number.isNaN(Date.parse(v))?new Date(v).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'}):'—';
const defaults={format:'embed',color:'#41634f',prefix:'',showSource:true,showDescription:true,showDate:true,showImage:true};
const styleOf=c=>({...defaults,...c?.style});
const nav=[['overview','◫','Vue d’ensemble'],['sources','◉','Sources'],['publications','▤','Publications'],['settings','⚙','Paramètres']];
function el(tag,props={},...children){const n=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(v===null||v===undefined)continue;if(k==='class')n.className=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else n.setAttribute(k,v)}for(const child of children.flat(Infinity))n.append(child instanceof Node?child:document.createTextNode(String(child??'')));return n}
function notify(text){const t=$('#toast');t.textContent=text;t.hidden=false;clearTimeout(notify.timer);notify.timer=setTimeout(()=>t.hidden=true,4500)}
function markChanged(){if(token){dirty=true;updateHeader();return}localChanges=true;safeStorage.set(storageKey,JSON.stringify(cfg));}
function pill(text,off=false){return el('span',{class:'pill'+(off?' off':'')},text)}
function button(text,onclick,cls='secondary small',disabled=false){return el('button',{class:cls,onclick,type:'button',disabled:disabled?'':null},text)}
function heading(title,subtitle,action){return el('div',{class:'heading'},el('div',{},el('h1',{},title),el('p',{class:'sub'},subtitle)),action||'')}
function panel(...children){return el('div',{class:'panel'},...children)}
function field(name,title,type,value='',attrs={}){return el('label',{},title,el('input',{name,type,value,...attrs}))}
function select(name,items,value){const s=el('select',{name},...items.map(([v,t])=>el('option',{value:v},t)));s.value=value??'';return s}
function dropdown(name,title,items,value){return el('label',{},title,select(name,items,value))}
function check(name,title,checked){const i=el('input',{name,type:'checkbox'});i.checked=Boolean(checked);return el('label',{class:'checkline'},i,title)}
function openEditor(title,fields,onSave,saveLabel='Enregistrer'){
 const form=$('#editor-form');form.reset();$('#editor-title').textContent=title;$('#editor-fields').replaceChildren(...fields);$('#editor-error').textContent='';$('#editor-save').textContent=saveLabel;editorAction=onSave;$('#editor').showModal()
}
function closeEditor(){if($('#editor-save').disabled)return;if(activeEditorController)activeEditorController.abort();$('#editor').close();$('#editor-fields').replaceChildren();editorAction=null}
$('#editor-close').onclick=closeEditor;$('#editor-cancel').onclick=closeEditor;
$('#editor-form').addEventListener('submit',async e=>{e.preventDefault();const submit=$('#editor-save');submit.disabled=true;$('#editor-error').textContent='';try{await editorAction(new FormData(e.target));submit.disabled=false;closeEditor();draw()}catch(error){$('#editor-error').textContent=error.message||'Opération impossible.'}finally{submit.disabled=false}});
function validConfig(d){return d?.schemaVersion===1&&['sources','collections','destinations','rules'].every(k=>Array.isArray(d[k]))}
function routingFor(s){return cfg.rules.filter(r=>r.enabled!==false&&(r.sourceIds.includes(s.id)||s.collectionIds.some(id=>r.collectionIds.includes(id))))}
function directRouting(){
 const rules=[];
 for(const s of cfg.sources)for(const r of cfg.rules){
  if(r.sourceIds.includes(s.id)||s.collectionIds.some(id=>r.collectionIds.includes(id)))rules.push({...r,id:r.sourceIds.length===1&&r.sourceIds[0]===s.id&&!r.collectionIds.length?r.id:crypto.randomUUID(),sourceIds:[s.id],collectionIds:[]})
 }
 cfg.rules=rules;
}
function updateHeader(){
 $('#sync').hidden=!token;$('#sync').disabled=!dirty||remoteBusy;
 $('#notice').textContent=token?'Connecté à '+repo+' · '+(dirty?'modifications à enregistrer':'configuration synchronisée')+' · Publications automatiques désactivées.':'Lecture seule GitHub · Publications automatiques désactivées. Les changements de configuration restent locaux sans connexion.';
 $('#mode').textContent=advanced?'Mode simple':'Mode avancé';
}
async function loadRuntime(){
 if(!token&&!localChanges)try{const r=await fetch(raw+'/main/config/live.json',{cache:'no-store'});if(r.ok){const d=await r.json();if(validConfig(d)&&!token&&!localChanges)cfg=d}}catch{}
 try{const r=await fetch(raw+'/runtime/status.json',{cache:'no-store'});if(!r.ok)throw Error();const d=await r.json();if(d.schemaVersion!==1||!Array.isArray(d.articles)||!d.sources)throw Error();runtime=d;runtimeMessage='Dernière collecte : '+dateFormat(d.updatedAt)}catch{runtimeMessage='Journal momentanément indisponible.'}
 if(!$('#editor').open)draw()
}
const authHeaders=(secret=token)=>({'Authorization':'Bearer '+secret,'Accept':'application/vnd.github+json','Content-Type':'application/json','X-GitHub-Api-Version':'2022-11-28'});
const decode64=s=>new TextDecoder().decode(Uint8Array.from(atob(s),x=>x.charCodeAt(0)));
function encode64(s){let binary='';for(const b of new TextEncoder().encode(s))binary+=String.fromCharCode(b);return btoa(binary)}
async function github(path,opts={}){
 const response=await fetch(api+path,{...opts,headers:authHeaders(),cache:'no-store'});
 if(!response.ok)throw Error('GitHub : HTTP '+response.status+'. Vérifiez les autorisations du jeton.');
 return response;
}
async function refreshSecrets(){
 if(!token)return;
 try{const all=new Set();for(let page=1;page<=10;page++){const res=await github('/actions/secrets?per_page=100&page='+page);const d=await res.json();for(const secret of d.secrets||[])all.add(secret.name);if((d.secrets||[]).length<100)break;}secretNames=all;secretMessage=''}catch{secretNames=null;secretMessage='Statut des secrets indisponible. Autorisation Secrets requise.'}
}
function connectDialog(){
 openEditor('Connexion GitHub',[
 el('p',{class:'sub'},'Créez un jeton fine-grained limité à ce dépôt : Contents (lecture/écriture), Secrets (lecture/écriture), Actions (lecture/écriture pour le message de test). Il reste uniquement en mémoire.'),
 el('a',{href:'https://github.com/settings/personal-access-tokens/new',target:'_blank',rel:'noopener noreferrer'},'Créer un jeton GitHub ↗'),
 field('token','Jeton GitHub','password','',{required:'',autocomplete:'off'})
 ],async f=>{
  const secret=String(f.get('token')).trim();const response=await fetch(api+'/contents/config/live.json?ref=main',{headers:authHeaders(secret),cache:'no-store'});
  if(!response.ok)throw Error('Connexion impossible (HTTP '+response.status+').');
  const p=await response.json(),d=JSON.parse(decode64(p.content));if(!validConfig(d))throw Error('Configuration incompatible.');
  token=secret;remoteSha=p.sha;cfg=d;dirty=false;$('#editor-fields input[name=token]').value='';await refreshSecrets();notify('Configuration GitHub chargée.');
 },'Connecter');
}
async function saveRemote(){
 if(!token||!dirty||remoteBusy)return;
 if(!confirm('Enregistrer la configuration dans le dépôt public '+repo+' ? Les URL de flux et les noms seront publics.'))return;
 remoteBusy=true;updateHeader();
 try{
  const response=await github('/contents/config/live.json',{method:'PUT',body:JSON.stringify({message:'Update feed configuration from dashboard',content:encode64(JSON.stringify(cfg,null,2)+'\n'),sha:remoteSha,branch:'main'})});
  const data=await response.json();remoteSha=data.content.sha;dirty=false;notify('Configuration enregistrée. Collecte déclenchée par GitHub.')
 }catch(e){notify(e.message+' En cas de conflit, reconnectez-vous.')}finally{remoteBusy=false;updateHeader();draw()}
}
function localOrRemote(){return token?'Modification préparée · pensez à enregistrer sur GitHub.':'Modifications enregistrées dans ce navigateur.'}
function destinationNames(s){return [...new Set(routingFor(s).map(r=>cfg.destinations.find(d=>d.id===r.destinationId)?.name).filter(Boolean))]}
function lastArticle(s){
 const value=runtime?.sources?.[s.id]?.lastArticleAt;
 if(value)return value;
 return (runtime?.articles||[]).filter(a=>a.sourceId===s.id&&a.publishedAt).map(a=>a.publishedAt).sort().at(-1)||null;
}
function openSource(source){
 const old=source||{};const assigned=new Map((source?routingFor(source):[]).map(r=>[r.destinationId,r]));
 const destFields=cfg.destinations.map(d=>{
  const r=assigned.get(d.id);return el('div',{class:'route-card'},check('dest:'+d.id,d.name,!!r),advanced?el('div',{class:'route-filters'},field('inc:'+d.id,'Mots à inclure (séparés par une virgule)','text',(r?.include||[]).join(', ')),field('exc:'+d.id,'Mots à exclure','text',(r?.exclude||[]).join(', '))):'')
 });
 openEditor(source?'Actions · '+source.name:'Ajouter une source',[
 field('name','Nom','text',old.name||'',{required:'',maxlength:'120'}),field('url','Adresse du flux','url',old.url||'',{required:''}),
 dropdown('collection','Collection',[['','Sans collection'],...cfg.collections.map(c=>[c.id,c.name])],old.collectionIds?.[0]||''),
 dropdown('interval','Fréquence de collecte',[['15','15 minutes'],['30','30 minutes'],['60','1 heure'],['1440','1 jour']],String(old.intervalMinutes||30)),
 el('section',{class:'editor-section'},el('h3',{},'Salons Discord'),el('p',{class:'sub'},'Choisissez les destinations de ce flux. La publication automatique reste désactivée.'),...destFields,cfg.destinations.length?'':el('p',{class:'sub'},'Créez une destination dans Paramètres.')),
 source?el('div',{class:'actions editor-section'},button(source.enabled?'Suspendre le flux':'Réactiver le flux',()=>{source.enabled=!source.enabled;markChanged();closeEditor();draw()}),button('Supprimer',()=>{if(confirm('Supprimer cette source et ses affectations ?')){directRouting();cfg.sources=cfg.sources.filter(s=>s.id!==source.id);cfg.rules=cfg.rules.filter(r=>!r.sourceIds.includes(source.id));markChanged();closeEditor();draw()}},'danger small')):''
 ],async f=>{
  let url;try{url=new URL(f.get('url'));if(!['http:','https:'].includes(url.protocol)||url.username||url.password||[...url.searchParams.keys()].some(k=>/^(token|access_token|api_key|apikey|password|secret|key)$/i.test(k)))throw Error()}catch{throw Error('Utilisez une URL HTTP ou HTTPS publique, sans identifiant ni clé secrète.')}
  const name=String(f.get('name')).trim();if(!name)throw Error('Le nom est obligatoire.');
  directRouting();
  const id=old.id||crypto.randomUUID();const update={id,name,url:url.href,collectionIds:f.get('collection')?[f.get('collection')]:[],intervalMinutes:Number(f.get('interval')),enabled:old.enabled??true,firstSync:old.firstSync??'future'};
  if(source)Object.assign(source,update);else cfg.sources.push(update);
  cfg.rules=cfg.rules.filter(r=>!r.sourceIds.includes(id));
  const split=v=>String(v||'').split(',').map(s=>s.trim()).filter(Boolean);
  for(const d of cfg.destinations)if(f.has('dest:'+d.id)){
   const existing=assigned.get(d.id)||{};
   cfg.rules.push({...existing,id:crypto.randomUUID(),name:name+' → '+d.name,sourceIds:[id],collectionIds:[],destinationId:d.id,mode:'simulation',enabled:true,include:advanced?split(f.get('inc:'+d.id)):existing.include||[],exclude:advanced?split(f.get('exc:'+d.id)):existing.exclude||[]})
  }
  markChanged();notify(localOrRemote());current='sources';
 })
}
function preview(style){
 const content=el('div',{class:'discord-preview'});const render=()=>{
  const rich=style.format!=='compact',inner=el('div',{class:'discord-message'});
  if(rich){inner.classList.add('embedded');inner.style.borderLeftColor=/^#[0-9a-f]{6}$/i.test(style.color)?style.color:defaults.color}
  inner.append(el('strong',{},(style.prefix?style.prefix+' · ':'')+'Une nouvelle publication'));
  if(style.showDescription)inner.append(el('p',{},'Voici un aperçu de la description d’un article.'));
  if(rich&&style.showImage)inner.append(el('div',{class:'preview-thumbnail'},'Image du flux, si disponible'));
  if(style.showSource||style.showDate)inner.append(el('small',{},[style.showSource?'Nom de la source':'',style.showDate?'23 déc. · 09:30':''].filter(Boolean).join(' · ')));
  content.replaceChildren(el('div',{class:'discord-author'},el('span',{class:'discord-avatar'},'R'),'RSS Discord Bridge'),inner)
 };render();return {content,render}
}
function editCollection(collection){
 const c=collection||{},style=styleOf(c),p=preview(style);
 const fields=[field('name','Nom de la collection','text',c.name||'',{required:'',maxlength:'100'}),el('div',{class:'editor-section'},el('h3',{},'Présentation sur Discord'),
 dropdown('format','Format',[['embed','Article enrichi'],['compact','Texte compact']],style.format),
 field('color','Couleur de l’encadré','color',style.color),field('prefix','Préfixe facultatif','text',style.prefix,{maxlength:'80'}),
 check('showSource','Afficher la source',style.showSource),check('showDescription','Afficher la description',style.showDescription),check('showDate','Afficher la date',style.showDate),check('showImage','Afficher la miniature disponible',style.showImage),p.content)];
 openEditor(collection?'Configurer la collection':'Nouvelle collection',fields,async f=>{
  const name=String(f.get('name')).trim();if(!name)throw Error('Le nom est obligatoire.');
  const result={id:c.id||crypto.randomUUID(),name,style:{...style}};if(collection)Object.assign(collection,result);else cfg.collections.push(result);markChanged();notify(localOrRemote())
 });
 $('#editor-fields').addEventListener('input',()=>{
  const f=new FormData($('#editor-form'));if(!f.has('format'))return;for(const k of ['format','color','prefix'])style[k]=f.get(k);for(const k of ['showSource','showDescription','showDate','showImage'])style[k]=f.has(k);p.render();
 },{once:false,signal:editorSignal()})
}
let activeEditorController=null;
function editorSignal(){if(activeEditorController)activeEditorController.abort();activeEditorController=new AbortController();return activeEditorController.signal}
function editDestination(d){
 openEditor(d?'Modifier la destination':'Nouvelle destination',[field('name','Nom du salon ou de la destination','text',d?.name||'',{required:'',maxlength:'100'}),el('p',{class:'sub'},'Le webhook sera configuré séparément, dans un secret GitHub. Il ne sera jamais enregistré dans la configuration publique.')],async f=>{
  const name=String(f.get('name')).trim();if(!name)throw Error('Nom obligatoire.');
  if(d)d.name=name;else{const id=crypto.randomUUID();cfg.destinations.push({id,name,secretName:'DISCORD_WEBHOOK_'+id.replace(/-/g,'').toUpperCase(),enabled:true})}
  markChanged();notify(localOrRemote())
 })
}
function validateWebhook(value){let u;try{u=new URL(value)}catch{throw Error('Collez une URL de webhook Discord valide.');}if(u.protocol!=='https:'||u.hostname!=='discord.com'||u.port||u.username||u.password||u.search||u.hash||!/^\/api\/(?:v\d+\/)?webhooks\/\d{16,22}\/[\w-]{30,200}$/.test(u.pathname))throw Error('Collez une URL de webhook Discord valide, sans paramètres.');return u.href}
function webhookDialog(d){
 if(!token){notify('Connectez GitHub dans Paramètres > Général.');return}if(dirty){notify('Enregistrez d’abord la configuration sur GitHub.');return}
 if(!/^DISCORD_WEBHOOK_[A-Z0-9_]+$/.test(d.secretName)){notify('Référence de secret invalide.');return}
 openEditor('Webhook · '+d.name,[el('p',{class:'sub'},'Discord : Paramètres du salon → Intégrations → Webhooks → Copier l’URL. Le secret est chiffré localement avant envoi à GitHub. Sa valeur ne peut pas être relue.'),field('webhook','URL du webhook','password','',{required:'',autocomplete:'off'}),el('code',{},d.secretName)],async f=>{
  const url=validateWebhook(String(f.get('webhook')).trim());$('#editor-fields input[name=webhook]').value='';
  if(!window.sodium)throw Error('Module de chiffrement non chargé. Actualisez la page.');
  await window.sodium.ready;
  const res=await github('/actions/secrets/public-key');const key=await res.json();
  const sodium=window.sodium,variant=sodium.base64_variants.ORIGINAL,publicKey=sodium.from_base64(key.key,variant);
  const sealed=sodium.crypto_box_seal(sodium.from_string(url),publicKey);
  await github('/actions/secrets/'+encodeURIComponent(d.secretName),{method:'PUT',body:JSON.stringify({encrypted_value:sodium.to_base64(sealed,variant),key_id:key.key_id})});
  await refreshSecrets();notify('Webhook chiffré et enregistré dans GitHub Secrets.')
 },'Chiffrer et enregistrer')
}
function testDestination(d){
 if(!token||dirty||!secretNames?.has(d.secretName)){notify('Connectez GitHub, enregistrez la configuration et configurez le secret avant le test.');return}
 openEditor('Tester '+d.name,[el('p',{class:'sub'},'Un unique message de test sera envoyé sur le véritable salon Discord. Aucun article ne sera diffusé.'),dropdown('collection','Design de collection',[['','Modèle par défaut'],...cfg.collections.map(c=>[c.id,c.name])],'')],async f=>{
  await github('/actions/workflows/test-destination.yml/dispatches',{method:'POST',body:JSON.stringify({ref:'main',inputs:{destination_id:d.id,secret_name:d.secretName,collection_id:String(f.get('collection')||'')}})});
  notify('Test demandé à GitHub Actions. Vérifiez le résultat dans Actions.')
 },'Envoyer un message de test')
}
function setupSettings(v){
 const tabs=[['general','Général'],['collections','Collections et design'],['destinations','Destinations Discord']];
 v.append(heading('Paramètres','Configuration des collections, salons et accès GitHub.'),el('div',{class:'settings-tabs'},...tabs.map(([id,label])=>button(label,()=>{settingsPage=id;draw()},settingsPage===id?'tab active':'tab'))));
 if(settingsPage==='general'){
  v.append(el('section',{class:'card form-section'},el('h2',{},'Connexion GitHub'),el('p',{class:'sub'},token?'Configuration de '+repo:'Connectez votre dépôt pour synchroniser vos sources et gérer les secrets.'),el('div',{class:'actions'},token?button('Déconnecter',()=>{if(dirty&&!confirm('Abandonner les modifications non enregistrées ?'))return;token='';remoteSha='';dirty=false;secretNames=null;cfg=structuredClone(window.DEMO);try{const s=safeStorage.get(storageKey);if(s)cfg=JSON.parse(s)}catch{}draw();loadRuntime()}):button('Connecter GitHub',connectDialog,'primary')),el('p',{class:'sub'},'Les flux et les noms sont publics. Seuls les webhooks chiffrés sont stockés dans GitHub Secrets.')),
  el('section',{class:'card form-section'},el('h2',{},'Sauvegarde'),el('p',{class:'sub'},'Exportez vos collections, sources et destinations, sans aucun secret.'),el('div',{class:'actions'},button('Exporter JSON',()=>{const a=el('a',{download:'rdb-next-config.json',href:URL.createObjectURL(new Blob([JSON.stringify(cfg,null,2)],{type:'application/json'}))});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}),button('Réinitialiser la démo',()=>{if(token){notify('Déconnectez GitHub avant de réinitialiser.');return}if(confirm('Effacer les changements locaux ?')){cfg=structuredClone(window.DEMO);localChanges=false;safeStorage.remove(storageKey);draw();loadRuntime()}}))))
 }else if(settingsPage==='collections'){
  v.append(el('div',{class:'section-head'},el('h2',{},'Collections'),button('Nouvelle collection',()=>editCollection(),'primary')),el('div',{class:'grid collection-grid'},...cfg.collections.map(c=>{
   const style=styleOf(c),count=cfg.sources.filter(s=>s.collectionIds.includes(c.id)).length;const p=preview(style);
   return el('article',{class:'card'},el('div',{class:'section-head'},el('h2',{},c.name),pill(count+' flux')),p.content,el('div',{class:'actions'},button('Nom et design',()=>editCollection(c)),button('Supprimer',()=>{if(count){notify('Retirez cette collection des sources avant de la supprimer.');return}if(confirm('Supprimer la collection ?')){cfg.collections=cfg.collections.filter(x=>x.id!==c.id);cfg.rules=cfg.rules.map(r=>({...r,collectionIds:r.collectionIds.filter(id=>id!==c.id)}));markChanged();draw()}},'danger small')))
  })))
 }else{
  v.append(el('div',{class:'section-head'},el('h2',{},'Destinations Discord'),button('Ajouter une destination',()=>editDestination(),'primary')),el('p',{class:'sub'},token?secretMessage||'Les valeurs des secrets ne sont jamais affichées.':'Connectez GitHub pour enregistrer ou tester des webhooks. Les destinations peuvent être préparées localement.'),panel(...cfg.destinations.map(d=>{
   const count=cfg.sources.filter(s=>routingFor(s).some(r=>r.destinationId===d.id)).length;
   const registered=secretNames?.has(d.secretName);
   return el('article',{class:'entry destination-row'},el('div',{},el('strong',{},d.name),el('p',{},count+' flux affecté(s) · '+d.secretName),pill(secretNames===null?'État du secret inconnu':registered?'Secret enregistré':'Secret absent',!registered)),el('div',{class:'actions'},button('Modifier',()=>editDestination(d)),button(registered?'Remplacer webhook':'Configurer webhook',()=>webhookDialog(d)),button('Tester',()=>testDestination(d),'secondary small',!token||dirty||!registered),button('Supprimer',()=>{if(count){notify('Retirez d’abord la destination des sources.');return}if(confirm('Supprimer la destination de la configuration ? Le secret GitHub reste conservé.')){cfg.destinations=cfg.destinations.filter(x=>x.id!==d.id);cfg.rules=cfg.rules.filter(r=>r.destinationId!==d.id);markChanged();draw()}},'danger small')))
  })),token?el('div',{class:'actions section-head'},button('Actualiser les secrets',async()=>{await refreshSecrets();draw()}),el('a',{href:'https://github.com/'+repo+'/settings/secrets/actions',target:'_blank',rel:'noopener noreferrer'},'Secrets GitHub ↗'),el('a',{href:'https://github.com/'+repo+'/actions/workflows/test-destination.yml',target:'_blank',rel:'noopener noreferrer'},'Résultats des tests ↗')):'');
 }
}
function sourceTable(v){
 const search=el('input',{placeholder:'Rechercher une source…','aria-label':'Rechercher une source'});search.value=query;const tbody=el('tbody');
 function renderRows(){tbody.replaceChildren(...cfg.sources.filter(s=>(s.name+' '+s.url).toLowerCase().includes(query.toLowerCase())).map(s=>{
 const health=runtime?.sources?.[s.id],status=health?.status==='ok'?'Collecté '+dateFormat(health.lastCheck):health?.error||'En attente';
 return el('tr',{},el('td',{},el('div',{class:'source-name'},s.name),el('div',{class:'source-url',title:s.url},s.url)),el('td',{},s.collectionIds.map(id=>cfg.collections.find(c=>c.id===id)?.name).filter(Boolean).join(', ')||'—'),el('td',{},destinationNames(s).map(n=>pill(n)),destinationNames(s).length?'':'—'),el('td',{},dateFormat(lastArticle(s))),el('td',{},s.intervalMinutes+' min'),el('td',{},pill(s.enabled?'Active':'Pause',!s.enabled),el('div',{class:'source-url'},status)),el('td',{},button('Actions',()=>openSource(s))))
 }));if(!tbody.children.length)tbody.append(el('tr',{},el('td',{colspan:'7',class:'empty'},'Aucune source trouvée.')))}
 search.addEventListener('input',()=>{query=search.value;renderRows()});renderRows();
 v.append(heading('Sources','Vos flux et leurs destinations Discord.',button('Ajouter une source',()=>openSource(),'primary')),panel(el('div',{class:'panel-head'},search,el('span',{class:'muted'},cfg.sources.length+' sources')),el('div',{class:'table-wrap'},el('table',{},el('thead',{},el('tr',{},...['Source','Collection','Destinations','Dernier article','Fréquence','État',''].map(x=>el('th',{},x)))),tbody))))
}
function displayPublications(v){
 const entries=runtime?.articles||[],search=el('input',{placeholder:'Rechercher un article…','aria-label':'Rechercher un article'}),results=el('div',{});
 function render(){
  const q=search.value.toLowerCase(),found=entries.filter(a=>(a.title+' '+a.sourceName+' '+a.description).toLowerCase().includes(q));
  results.replaceChildren(...found.map(a=>{
   const s=cfg.sources.find(s=>s.id===a.sourceId),c=cfg.collections.find(c=>s?.collectionIds.includes(c.id));let href;try{const u=new URL(a.link);if(['http:','https:'].includes(u.protocol))href=u.href}catch{}
   const card=el('article',{class:'entry article'},el('div',{class:'article-copy'},el('div',{class:'article-meta'},el('span',{},a.sourceName+' · '+dateFormat(a.publishedAt||a.observedAt)),c?pill(c.name):'',pill(a.baseline?'Historique initial':'Détecté')),href?el('a',{href,target:'_blank',rel:'noopener noreferrer',class:'article-title'},a.title):el('strong',{},a.title),el('p',{},a.description||''),el('div',{class:'actions'},...(a.routes||[]).map(r=>pill((cfg.destinations.find(d=>d.id===r.destinationId)?.name||r.destinationId)+' · '+(r.status==='filtered'?'Filtré':'Simulation'),r.status==='filtered')))));
   if(c)card.style.borderLeft='3px solid '+(/^#[0-9a-f]{6}$/i.test(styleOf(c).color)?styleOf(c).color:defaults.color);
   if(a.imageUrl&&/^https:\/\//i.test(a.imageUrl) ){
    const img=el('img',{src:a.imageUrl,alt:'',loading:'lazy',referrerpolicy:'no-referrer',class:'article-thumb',onerror:()=>img.remove()});card.append(img)
   }
   return card
  }));
  if(!found.length)results.append(el('div',{class:'empty'},entries.length?'Aucun article correspondant.':runtime?'Aucun article collecté pour le moment.':runtimeMessage))
 }
 search.addEventListener('input',render);render();v.append(heading('Publications','Articles collectés dans vos flux publics.',button('Actualiser',loadRuntime)),panel(el('div',{class:'panel-head'},search,el('span',{class:'muted'},entries.length+' articles · '+runtimeMessage)),results))
}
function draw(){
 updateHeader();$('#nav').replaceChildren(...nav.map(([id,icon,label])=>button(icon+'  '+label,()=>{current=id;query='';draw()},id===current?'active':'')));
 const v=$('#view');v.replaceChildren();
 if(current==='sources')sourceTable(v);
 else if(current==='settings')setupSettings(v);
 else if(current==='publications')displayPublications(v);
 else{
  v.append(heading('Vue d’ensemble','Votre veille, de la source au salon Discord.',button('Ajouter une source',()=>openSource(),'primary')),el('div',{class:'stats'},...[['Sources actives',runtime?.summary?.active??cfg.sources.filter(s=>s.enabled).length],['Articles collectés',runtime?.summary?.stored??'—'],['Sources en erreur',runtime?.summary?.errors??'—']].map(([label,num])=>el('div',{class:'card stat'},el('span',{class:'muted'},label),el('strong',{},num)))),panel(el('div',{class:'panel-head'},el('h2',{},'Sources de veille'),button('Actualiser le journal',loadRuntime)),...cfg.sources.slice(0,5).map(s=>el('div',{class:'entry'},el('strong',{},s.name),' ',pill(s.enabled?'Active':'Suspendue',!s.enabled),el('p',{},'Dernier article : '+dateFormat(lastArticle(s))+' · '+(runtime?.sources?.[s.id]?.status==='ok'?'Collecte réussie':runtime?.sources?.[s.id]?.error||'En attente'))))),el('p',{class:'sub'},runtimeMessage))
 }
}
$('#mode').onclick=()=>{advanced=!advanced;safeStorage.set(storageKey+'-advanced',advanced);draw()};
$('#theme').onclick=()=>{const dark=document.body.classList.toggle('dark');safeStorage.set(storageKey+'-theme',dark?'dark':'light')};
$('#sync').onclick=saveRemote;draw();loadRuntime();
