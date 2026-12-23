'use strict';
const $=s=>document.querySelector(s), desktop=Boolean(window.__TAURI__?.core?.invoke), invoke=(name,args)=>window.__TAURI__.core.invoke(name,args), storageKey=desktop?'rdb-next-desktop-v1':'rdb-next-demo-v1';
if(desktop)document.body.classList.add('desktop');
const safeStorage={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}},remove(k){try{localStorage.removeItem(k)}catch{}}};
let cfg=structuredClone(window.DEMO), localChanges=Boolean(safeStorage.get(storageKey)),advanced=safeStorage.get(storageKey+'-advanced')==='true';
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
const dateFormat=v=>v&&!Number.isNaN(Date.parse(v))?new Date(v).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'}):'—';
const defaults={format:'embed',color:'#41634f',prefix:'',showSource:true,showDescription:true,showDate:true,showImage:true};
const styleOf=c=>({...defaults,...c?.style});
const nav=[['overview','◫','Vue d’ensemble'],['sources','◉','Sources'],['publications','▤','Publications'],['settings','⚙','Paramètres']];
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
 $('#sync').hidden=!token||desktop&&!dirty;$('#sync').disabled=!dirty||remoteBusy;$('#sync').textContent=desktop?'Réessayer l’enregistrement':'Enregistrer sur GitHub';
 $('#connection-status').textContent=token?(remoteBusy?'Synchronisation…':dirty?'Modifications en attente':'GitHub connecté'):'Non connecté';$('#connection-status').classList.toggle('online',!!token);
 const diffusion=cfg.settings?.publishEnabled===true?'Diffusion automatique activée pour les affectations Auto.':'Diffusion automatique en pause.';
 $('#notice').textContent=token?'Connecté à '+repo+' · '+(remoteBusy?'enregistrement en cours':dirty?'modifications à enregistrer':'configuration synchronisée')+' · '+diffusion:'Lecture seule GitHub · '+diffusion+' Les changements de configuration restent locaux sans connexion.';
 $('#mode').textContent=advanced?'Mode simple':'Mode avancé';
}
async function loadRuntime(){
 if(!token&&!localChanges)try{const r=desktop?await nativeResponse('github_request',{repo,path:'/contents/config/live.json?ref=main',method:'GET',authenticated:false}):await fetch(raw()+'/main/config/live.json',{cache:'no-store'});if(r.ok){const p=await r.json(),d=desktop?JSON.parse(decode64(p.content)):p;if(validConfig(d)&&!token&&!localChanges)cfg=d}}catch{}
 try{const r=desktop?await nativeResponse('github_request',{repo,path:'/contents/status.json?ref=runtime',method:'GET',authenticated:!!token}):await fetch(raw()+'/runtime/status.json',{cache:'no-store'});if(!r.ok)throw Error();const d=await r.json();if(d.schemaVersion!==1||!Array.isArray(d.articles)||!d.sources)throw Error();runtime=d;runtimeMessage='Dernière collecte : '+dateFormat(d.updatedAt)}catch{runtimeMessage='Journal momentanément indisponible.'}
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
 try{const all=new Set();for(let page=1;page<=10;page++){const res=await github('/actions/secrets?per_page=100&page='+page);const d=await res.json();for(const secret of d.secrets||[])all.add(secret.name);if((d.secrets||[]).length<100)break;}secretNames=all;secretMessage=''}catch{secretNames=null;secretMessage='Statut des secrets indisponible. Autorisation Secrets requise.'}
}
async function acceptConnection(response){
 if(!response.ok)throw Error('Connexion impossible (HTTP '+response.status+').');
 const p=await response.json(),d=JSON.parse(decode64(p.content));if(!validConfig(d))throw Error('Configuration incompatible.');
 remoteSha=p.sha;cfg=d;dirty=false;localChanges=false;safeStorage.remove(storageKey);await refreshSecrets();
}
function connectDialog(){
 openEditor('Connexion GitHub',[
 desktop?field('repo','Dépôt GitHub (propriétaire/nom)','text',repo,{required:''}):'',
 el('p',{class:'sub'},'Créez un jeton fine-grained limité à ce dépôt : Contents, Secrets et Actions (lecture/écriture). '+(desktop?'Il sera conservé dans le gestionnaire d’identifiants Windows et ne sera pas retourné à l’interface.':'Il reste uniquement en mémoire.')),
 el('a',{href:'https://github.com/settings/personal-access-tokens/new',target:'_blank',rel:'noopener noreferrer'},'Créer un jeton GitHub ↗'),
 field('token','Jeton GitHub','password','',{required:'',autocomplete:'off'})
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
  const data=await response.json();remoteSha=data.content.sha;dirty=revision!==savingRevision;saved=true;notify('Configuration enregistrée. Collecte déclenchée par GitHub.');
 }catch(e){notify(e.message+' Les changements restent en attente. En cas de conflit, reconnectez-vous après avoir exporté votre configuration.')}finally{remoteBusy=false;updateHeader();if(!$('#editor').open)draw();if(saved&&dirty&&desktop)scheduleSave()}
}
function localOrRemote(){return token?(desktop?'Enregistrement automatique sur GitHub…':'Modification préparée · pensez à enregistrer sur GitHub.'):'Modifications enregistrées dans ce navigateur.'}
function destinationNames(s){return [...new Set(routingFor(s).map(r=>cfg.destinations.find(d=>d.id===r.destinationId)?.name).filter(Boolean))]}
function lastArticle(s){
 const value=runtime?.sources?.[s.id]?.lastArticleAt;
 if(value)return value;
 return (runtime?.articles||[]).filter(a=>a.sourceId===s.id&&a.publishedAt).map(a=>a.publishedAt).sort().at(-1)||null;
}
function openSource(source){
 const old=source||{};const assigned=new Map((source?routingFor(source):[]).map(r=>[r.destinationId,r]));
 const destFields=cfg.destinations.map(d=>{
  const r=assigned.get(d.id);return el('div',{class:'route-card'},check('dest:'+d.id,d.name,!!r),dropdown('mode:'+d.id,'Diffusion',[['simulation','Simulation (aucun envoi)'],['auto','Automatique'],['moderated','À valider (aucun envoi automatique)']],r?.mode||'simulation'),advanced?el('div',{class:'route-filters'},field('inc:'+d.id,'Mots à inclure (séparés par une virgule)','text',(r?.include||[]).join(', ')),field('exc:'+d.id,'Mots à exclure','text',(r?.exclude||[]).join(', '))):'')
 });
 openEditor(source?'Actions · '+source.name:'Ajouter une source',[
 field('name','Nom','text',old.name||'',{required:'',maxlength:'120'}),field('url','Adresse du flux','url',old.url||'',{required:''}),
 dropdown('collection','Collection',[['','Sans collection'],...cfg.collections.map(c=>[c.id,c.name])],old.collectionIds?.[0]||''),
 dropdown('interval','Fréquence de collecte',[['15','15 minutes'],['30','30 minutes'],['60','1 heure'],['1440','1 jour']],String(old.intervalMinutes||30)),
 el('section',{class:'editor-section'},el('h3',{},'Salons Discord'),el('p',{class:'sub'},'Choisissez les destinations et le mode de diffusion de ce flux. Seul le mode Automatique envoie si la diffusion globale est activée.'),...destFields,cfg.destinations.length?'':el('p',{class:'sub'},'Créez une destination dans Paramètres.')),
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
   const mode=String(f.get('mode:'+d.id)||'simulation');
   cfg.rules.push({...existing,id:crypto.randomUUID(),name:name+' → '+d.name,sourceIds:[id],collectionIds:[],destinationId:d.id,mode, ...(mode==='auto'&&existing.mode!=='auto'?{publishSince:new Date().toISOString()}:{}),enabled:true,include:advanced?split(f.get('inc:'+d.id)):existing.include||[],exclude:advanced?split(f.get('exc:'+d.id)):existing.exclude||[]})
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
function toggleDelivery(all=false){
 if(!token){notify('Connectez votre dépôt GitHub pour modifier la diffusion.');return}
 cfg.settings??={};
 if(cfg.settings.publishEnabled&&!all){
  if(!confirm('Suspendre la diffusion Discord ? La collecte RSS continue.'))return;
  cfg.settings.publishEnabled=false;
 }else{
  const prompt=all?'Activer toutes les affectations actuellement en simulation ? Les nouveaux articles correspondants seront envoyés aux salons configurés. Aucun historique ne sera envoyé.':'Activer les affectations en mode Automatique ? Seuls les nouveaux articles seront envoyés.';
  if(!confirm(prompt))return;
  const now=new Date().toISOString();
  if(!cfg.settings.publishEnabled){cfg.settings.publishEnabled=true;cfg.settings.publishSince=now;}
  if(all)for(const r of cfg.rules)if(r.mode==='simulation'&&r.enabled!==false){r.mode='auto';r.publishSince=now;}
 }
 markChanged();notify(localOrRemote());draw();
}
function deliverySettings(){
 const active=cfg.settings?.publishEnabled===true,count=cfg.rules.filter(r=>r.mode==='auto'&&r.enabled!==false).length;
 return el('section',{class:'card form-section'},el('h2',{},'Diffusion automatique vers Discord'),pill(active?'Activée':'En pause',!active),el('p',{class:'sub'},count+' affectation(s) en mode automatique. GitHub envoie les nouvelles publications même si le PC est éteint ; les simulations restent sans envoi.'),el('p',{class:'sub'},'Pas de rattrapage de l’historique à l’activation ou à la reprise. En cas de réponse incertaine, le journal demande une vérification du salon plutôt que de risquer un doublon.'),el('div',{class:'actions'},button(active?'Mettre en pause':'Activer les affectations Auto',()=>toggleDelivery(),'primary',!token),button('Activer toutes les affectations simulées',()=>toggleDelivery(true),'secondary',!token),el('a',{href:'https://github.com/'+repo+'/actions/workflows/collect.yml',target:'_blank',rel:'noopener noreferrer'},'Suivre les exécutions ↗')));
}
function setupSettings(v){
 const tabs=[['general','Général'],['collections','Collections et design'],['destinations','Destinations Discord']];
 v.append(heading('Paramètres','Configuration des collections, salons et accès GitHub.'),el('div',{class:'settings-tabs'},...tabs.map(([id,label])=>button(label,()=>{settingsPage=id;draw()},settingsPage===id?'tab active':'tab'))));
 if(settingsPage==='general'){
  v.append(deliverySettings(),el('section',{class:'card form-section'},el('h2',{},'Connexion GitHub'),el('p',{class:'sub'},token?'Configuration de '+repo:'Connectez votre dépôt pour synchroniser vos sources et gérer les secrets.'),el('div',{class:'actions'},token?button('Déconnecter',disconnect):button('Connecter GitHub',connectDialog,'primary')),el('p',{class:'sub'},desktop?'Connexion restaurée automatiquement sur ce profil Windows. La configuration est enregistrée directement sur GitHub.':'Les flux et les noms sont publics. Seuls les webhooks chiffrés sont stockés dans GitHub Secrets.')),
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
 const search=el('input',{placeholder:'Rechercher une source…','aria-label':'Rechercher une source'});search.value=query;const tbody=el('tbody'),collectionFilter=select('sourceCollection',[['','Toutes les collections'],...cfg.collections.map(c=>[c.id,c.name])],sourceCollection),healthFilter=select('sourceHealth',[['','Tous les états'],['ok','Opérationnelles'],['error','En erreur'],['paused','En pause']],sourceHealth);collectionFilter.setAttribute('aria-label','Filtrer les collections');healthFilter.setAttribute('aria-label','Filtrer les états');
 function renderRows(){tbody.replaceChildren(...cfg.sources.filter(s=>(s.name+' '+s.url).toLowerCase().includes(query.toLowerCase())&&(!sourceCollection||s.collectionIds.includes(sourceCollection))&&(!sourceHealth||(sourceHealth==='paused'?!s.enabled:s.enabled&&runtime?.sources?.[s.id]?.status===sourceHealth))).map(s=>{
 const health=runtime?.sources?.[s.id],status=health?.status==='ok'?'Collecté '+dateFormat(health.lastCheck):health?.error||'En attente';
 return el('tr',{},el('td',{},el('div',{class:'source-name'},s.name),el('div',{class:'source-url',title:s.url},s.url)),el('td',{},s.collectionIds.map(id=>cfg.collections.find(c=>c.id===id)?.name).filter(Boolean).join(', ')||'—'),el('td',{},destinationNames(s).map(n=>pill(n)),destinationNames(s).length?'':'—'),el('td',{},dateFormat(lastArticle(s))),el('td',{},s.intervalMinutes+' min'),el('td',{},pill(s.enabled?(health?.status==='error'?'Erreur':'Active'):'Pause',!s.enabled||health?.status==='error'),el('div',{class:'source-url'},status)),el('td',{},button('Actions',()=>openSource(s))))
 }));if(!tbody.children.length)tbody.append(el('tr',{},el('td',{colspan:'7',class:'empty'},'Aucune source trouvée.')))}
 search.addEventListener('input',()=>{query=search.value;renderRows()});collectionFilter.onchange=()=>{sourceCollection=collectionFilter.value;renderRows()};healthFilter.onchange=()=>{sourceHealth=healthFilter.value;renderRows()};renderRows();
 v.append(heading('Sources','Vos flux et leurs destinations Discord.',button('Ajouter une source',()=>openSource(),'primary')),panel(el('div',{class:'panel-head filter-bar'},search,collectionFilter,healthFilter,el('span',{class:'muted'},cfg.sources.length+' sources')),el('div',{class:'table-wrap'},el('table',{},el('thead',{},el('tr',{},...['Source','Collection','Destinations','Dernier article','Fréquence','État',''].map(x=>el('th',{},x)))),tbody))))
}
function displayPublications(v){
 const entries=[...(runtime?.articles||[])].sort((a,b)=>(Date.parse(b.publishedAt||b.observedAt)||0)-(Date.parse(a.publishedAt||a.observedAt)||0)),search=el('input',{placeholder:'Rechercher un article…','aria-label':'Rechercher un article'}),results=el('div',{class:'publications '+publicationMode}),collectionFilter=select('publicationCollection',[['','Toutes les collections'],...cfg.collections.map(c=>[c.id,c.name])],publicationCollection),count=el('span',{class:'muted'});search.value=publicationQuery;collectionFilter.setAttribute('aria-label','Filtrer les publications par collection');
 function render(){
  const q=search.value.toLowerCase(),found=entries.filter(a=>(a.title+' '+a.sourceName+' '+a.description).toLowerCase().includes(q)&&(!publicationCollection||cfg.sources.find(s=>s.id===a.sourceId)?.collectionIds.includes(publicationCollection)));count.textContent=found.length+' article(s) · '+runtimeMessage;results.className='publications '+publicationMode;
  results.replaceChildren(...found.map(a=>{
   const s=cfg.sources.find(s=>s.id===a.sourceId),c=cfg.collections.find(c=>s?.collectionIds.includes(c.id));let href;try{const u=new URL(a.link);if(['http:','https:'].includes(u.protocol))href=u.href}catch{}
   const card=el('article',{class:'entry article'},el('div',{class:'article-copy'},el('div',{class:'article-meta'},el('span',{},a.sourceName+' · '+dateFormat(a.publishedAt||a.observedAt)),c?pill(c.name):'',pill(a.baseline?'Historique initial':'Détecté')),href?el('a',{href,target:'_blank',rel:'noopener noreferrer',class:'article-title'},a.title):el('strong',{},a.title),el('p',{},a.description||''),el('div',{class:'actions'},...(a.routes||[]).map(r=>pill((cfg.destinations.find(d=>d.id===r.destinationId)?.name||r.destinationId)+' · '+(r.status==='filtered'?'Filtré':({pending:'En attente',sending:'En cours',sent:'Publié',retry:'Nouvel essai',uncertain:'À vérifier dans Discord',failed:'Échec',cancelled:'Annulé'}[r.deliveryStatus]||(r.mode==='auto'?'Non envoyé':r.mode==='moderated'?'À valider':'Simulation')))+(r.deliveryReason?' · '+r.deliveryReason:''),r.status==='filtered'||['uncertain','failed'].includes(r.deliveryStatus))))));
   if(c)card.style.borderLeft='3px solid '+(/^#[0-9a-f]{6}$/i.test(styleOf(c).color)?styleOf(c).color:defaults.color);
   if(a.imageUrl&&/^https:\/\//i.test(a.imageUrl)&&!/^https:\/\/avatars\.githubusercontent\.com\//i.test(a.imageUrl)){
    const img=el('img',{src:a.imageUrl,alt:'',loading:'lazy',referrerpolicy:'no-referrer',class:'article-thumb',onerror:()=>img.remove()});card.append(img)
   }
   return card
  }));
  if(!found.length)results.append(el('div',{class:'empty'},entries.length?'Aucun article correspondant.':runtime?'Aucun article collecté pour le moment.':runtimeMessage))
 }
 search.addEventListener('input',()=>{publicationQuery=search.value;render()});collectionFilter.onchange=()=>{publicationCollection=collectionFilter.value;render()};render();v.append(heading('Publications','Le journal de votre veille, article par article.',button('Actualiser',loadRuntime)),panel(el('div',{class:'panel-head filter-bar'},search,collectionFilter,button(publicationMode==='cards'?'Vue liste':'Vue cartes',()=>{publicationMode=publicationMode==='cards'?'list':'cards';draw()}),count),results))
}
function draw(){
 updateHeader();$('.mode-label').textContent=nav.find(x=>x[0]===current)?.[2]||'Espace de veille';$('#nav').replaceChildren(...nav.map(([id,icon,label])=>el('button',{class:id===current?'active':'',type:'button',onclick:()=>{current=id;query='';draw()},'aria-current':id===current?'page':null},el('span',{class:'nav-icon','aria-hidden':'true'},icon),label)));
 const v=$('#view');v.replaceChildren();
 if(current==='sources')sourceTable(v);
 else if(current==='settings')setupSettings(v);
 else if(current==='publications')displayPublications(v);
 else{
  v.append(heading('Vue d’ensemble','Votre veille, de la source au salon Discord.',button('Ajouter une source',()=>openSource(),'primary')),el('div',{class:'stats'},...[['Sources actives',runtime?.summary?.active??cfg.sources.filter(s=>s.enabled).length],['Articles collectés',runtime?.summary?.stored??'—'],['Sources en erreur',runtime?.summary?.errors??'—']].map(([label,num])=>el('div',{class:'card stat'},el('span',{class:'muted'},label),el('strong',{},num)))),panel(el('div',{class:'panel-head'},el('h2',{},'Sources de veille'),button('Actualiser le journal',loadRuntime)),...cfg.sources.filter(s=>runtime?.sources?.[s.id]?.status==='error').concat(cfg.sources.filter(s=>runtime?.sources?.[s.id]?.status!=='error')).slice(0,6).map(s=>el('div',{class:'entry'},el('strong',{},s.name),' ',pill(s.enabled?'Active':'Suspendue',!s.enabled),el('p',{},'Dernier article : '+dateFormat(lastArticle(s))+' · '+(runtime?.sources?.[s.id]?.status==='ok'?'Collecte réussie':runtime?.sources?.[s.id]?.error||'En attente'))))),el('p',{class:'sub'},runtimeMessage))
 }
}
$('#mode').onclick=()=>{advanced=!advanced;safeStorage.set(storageKey+'-advanced',advanced);draw()};
$('#theme').onclick=()=>{const dark=document.body.classList.toggle('dark');safeStorage.set(storageKey+'-theme',dark?'dark':'light')};
$('#sync').onclick=saveRemote;$('#connection-status').onclick=()=>{current='settings';settingsPage='general';draw()};
if(desktop)document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(a&&/^https?:/.test(a.href)){e.preventDefault();invoke('open_link',{url:a.href}).catch(x=>notify(String(x)))}});
if(desktop)window.addEventListener('beforeunload',e=>{if(dirty||remoteBusy){e.preventDefault();e.returnValue=''}});
draw();(async()=>{await restoreConnection();await loadRuntime()})();
