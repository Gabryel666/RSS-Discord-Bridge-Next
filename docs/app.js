'use strict';
const $=s=>document.querySelector(s), key='rdb-next-demo-v1';
let cfg=structuredClone(window.DEMO), advanced=false, current='overview', query='';
try {const saved=localStorage.getItem(key);if(saved)cfg=JSON.parse(saved);advanced=localStorage.getItem(key+'-advanced')==='true';document.body.classList.toggle('dark',localStorage.getItem(key+'-theme')==='dark');}catch{}
let localChanges=false;try{localChanges=Boolean(localStorage.getItem(key))}catch{}
let runtime=null, runtimeMessage='Lecture du journal GitHub…', token='', remoteSha='', dirty=false, remoteBusy=false;
const pageMatch=location.hostname.match(/^([a-z0-9-]+)\.github\.io$/i);
const pathRepo=location.pathname.split('/').filter(Boolean)[0];
const repo=pageMatch&&/^[a-z0-9_.-]+$/i.test(pathRepo||'')?pageMatch[1]+'/'+pathRepo:'Gabryel666/RSS-Discord-Bridge-Next';
const api='https://api.github.com/repos/'+repo;
const raw='https://raw.githubusercontent.com/'+repo;
const dateFormat=value=>value?new Date(value).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'}):'—';
function updateHeader(){
  $('#sync').hidden=!token;
  $('#sync').disabled=!dirty||remoteBusy;
  $('#notice').textContent=token?'Connecté à '+repo+' · '+(dirty?'modifications à enregistrer':'configuration synchronisée')+' · Aucune publication Discord.':'Collecte GitHub en lecture seule · aucune publication Discord. Les modifications locales restent dans ce navigateur.';
}
async function loadRuntime(){
  if(!token&&!localChanges)try{
    const response=await fetch(raw+'/main/config/live.json',{cache:'no-store'});
    if(response.ok){const data=await response.json();if(data.schemaVersion===1&&Array.isArray(data.sources)&&Array.isArray(data.collections)&&Array.isArray(data.destinations)&&Array.isArray(data.rules)&&!token&&!localChanges)cfg=data}
  }catch{}
  try{
    const r=await fetch(raw+'/runtime/status.json',{cache:'no-store'});
    if(!r.ok)throw Error('Journal non disponible (HTTP '+r.status+')');
    const data=await r.json();if(data.schemaVersion!==1||!Array.isArray(data.articles)||!data.sources)throw Error('Journal incompatible');
    runtime=data;runtimeMessage='Dernière collecte : '+dateFormat(data.updatedAt);
  }catch(e){runtimeMessage='Journal momentanément indisponible. Réessayez après la collecte.'}
  draw();
}
function authHeaders(secret=token){return {'Authorization':'Bearer '+secret,'Accept':'application/vnd.github+json','Content-Type':'application/json'}}
function decode64(s){return new TextDecoder().decode(Uint8Array.from(atob(s),x=>x.charCodeAt(0)))}
function encode64(s){const bytes=new TextEncoder().encode(s);let binary='';for(const b of bytes)binary+=String.fromCharCode(b);return btoa(binary)}
async function connect(secret){
  const res=await fetch(api+'/contents/config/live.json?ref=main',{headers:authHeaders(secret),cache:'no-store'});
  if(!res.ok)throw Error('Connexion impossible (HTTP '+res.status+'). Vérifiez les permissions et le dépôt.');
  const payload=await res.json();const data=JSON.parse(decode64(payload.content));
  if(data.schemaVersion!==1||!Array.isArray(data.sources)||!Array.isArray(data.collections)||!Array.isArray(data.destinations)||!Array.isArray(data.rules))throw Error('Configuration incompatible.');
  token=secret;remoteSha=payload.sha;cfg=data;dirty=false;current='sources';updateHeader();draw();
}
async function saveRemote(){
  if(!token||!dirty||remoteBusy)return;
  if(!confirm('Enregistrer cette configuration dans le dépôt public '+repo+' ? Les URL de flux et les noms seront publics.'))return;
  remoteBusy=true;updateHeader();
  try{
    const response=await fetch(api+'/contents/config/live.json',{method:'PUT',headers:authHeaders(),body:JSON.stringify({message:'Update feed configuration from dashboard',content:encode64(JSON.stringify(cfg,null,2)+'\n'),sha:remoteSha,branch:'main'})});
    if(response.status===409||response.status===422)throw Error('Conflit de configuration : reconnectez-vous pour charger la dernière version avant de modifier.');
    if(!response.ok)throw Error('Échec de l’enregistrement (HTTP '+response.status+').');
    const data=await response.json();remoteSha=data.content.sha;dirty=false;notify('Configuration enregistrée. Collecte déclenchée par GitHub.');
  }catch(e){notify(e.message)}finally{remoteBusy=false;updateHeader()}
}
const nav=[['overview','◫','Vue d’ensemble'],['sources','◉','Sources'],['publications','▤','Publications'],['collections','▱','Collections',true],['destinations','#','Destinations'],['rules','⇄','Diffusions',true],['settings','⚙','Paramètres']];
function el(tag,props={},...children){const n=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(k==='class')n.className=v;else if(k==='onclick')n.addEventListener('click',v);else n.setAttribute(k,v)}for(const child of children.flat())n.append(child instanceof Node?child:document.createTextNode(String(child??'')));return n}
function notify(text){const t=$('#toast');t.textContent=text;t.hidden=false;clearTimeout(notify.timer);notify.timer=setTimeout(()=>t.hidden=true,2500)}
function save(){if(token){dirty=true;updateHeader();return}localChanges=true;try{localStorage.setItem(key,JSON.stringify(cfg))}catch{notify('Stockage local indisponible : exportez vos réglages.');}}
function pill(text,off=false){return el('span',{class:'pill'+(off?' off':'')},text)}
function button(text,onclick,cls='secondary small'){return el('button',{class:cls,onclick},text)}
function head(title,subtitle,action){return el('div',{class:'heading'},el('div',{},el('h1',{},title),el('p',{class:'sub'},subtitle)),action||'')}
function panel(...children){return el('div',{class:'panel'},...children)}
function draw(){updateHeader();const n=$('#nav');n.replaceChildren(...nav.filter(x=>!x[3]||advanced).map(([id,icon,label])=>el('button',{class:id===current?'active':'',onclick:()=>{current=id;query='';draw()}},el('span',{class:'nav-icon','aria-hidden':'true'},icon),label)));$('#mode').textContent=advanced?'Mode simple':'Mode avancé';const v=$('#view');v.replaceChildren();if(current==='overview'){v.append(head('Vue d’ensemble','Votre veille, de la source au salon Discord.',button('Ajouter une source',()=>openSource(),'primary')),el('div',{class:'stats'},...[['Sources actives',runtime?.summary?.active??cfg.sources.filter(s=>s.enabled).length],['Articles collectés',runtime?.summary?.stored??'—'],['Sources en erreur',runtime?.summary?.errors??'—']].map(([label,num])=>el('div',{class:'card stat'},el('span',{class:'muted'},label),el('strong',{},num)))),panel(el('div',{class:'panel-head'},el('h2',{},'Sources de veille'),button('Actualiser le journal',()=>loadRuntime()),button('Toutes les sources',()=>{current='sources';draw()})),...cfg.sources.slice(0,5).map(s=>el('div',{class:'entry'},el('strong',{},s.name),' ',pill(s.enabled?'Active':'Suspendue',!s.enabled),el('p',{},s.url+' · '+(runtime?.sources?.[s.id]?.status==='ok'?'Collecte réussie':runtime?.sources?.[s.id]?.status==='error'?runtime.sources[s.id].error:'Pas encore vérifié'))))),el('p',{class:'sub'},runtimeMessage));}
else if(current==='sources'){const search=el('input',{placeholder:'Rechercher une source…','aria-label':'Rechercher une source'});search.value=query;search.addEventListener('input',()=>{query=search.value;renderRows()});const tbody=el('tbody');function renderRows(){tbody.replaceChildren(...cfg.sources.filter(s=>(s.name+' '+s.url).toLowerCase().includes(query.toLowerCase())).map(s=>el('tr',{},el('td',{},el('div',{class:'source-name'},s.name),el('div',{class:'source-url',title:s.url},s.url)),el('td',{},s.collectionIds.map(id=>cfg.collections.find(c=>c.id===id)?.name).filter(Boolean).join(', ')||'—'),el('td',{},s.intervalMinutes+' min'),el('td',{},pill(s.enabled?'Active':'Pause',!s.enabled),el('div',{class:'source-url'},runtime?.sources?.[s.id]?.status==='ok'?'Collecté '+dateFormat(runtime.sources[s.id].lastCheck):runtime?.sources?.[s.id]?.status==='error'?runtime.sources[s.id].error:'En attente de collecte')),el('td',{},el('div',{class:'actions'},button('Modifier',()=>openSource(s)),button(s.enabled?'Pause':'Reprendre',()=>{s.enabled=!s.enabled;save();renderRows()}))))));if(!tbody.children.length)tbody.append(el('tr',{},el('td',{colspan:'5',class:'empty'},'Aucune source trouvée.')))}renderRows();v.append(head('Sources','Gérer les flux RSS, Atom et vidéo.',button('Ajouter une source',()=>openSource(),'primary')),panel(el('div',{class:'panel-head'},search,el('span',{class:'muted'},cfg.sources.length+' sources')),el('div',{class:'table-wrap'},el('table',{},el('thead',{},el('tr',{},...['Source','Collection','Fréquence','État','Actions'].map(x=>el('th',{},x)))),tbody))));}
else if(current==='publications'){
 const entries=runtime?.articles||[];
 const heading=head('Publications','Articles réellement détectés dans les flux publics. Aucun envoi Discord.',button('Actualiser',()=>loadRuntime()));
 const search=el('input',{placeholder:'Rechercher un article…','aria-label':'Rechercher un article'});const results=el('div',{});
 function render(){const q=search.value.toLowerCase();const found=entries.filter(a=>(a.title+' '+a.sourceName+' '+a.description).toLowerCase().includes(q));
   results.replaceChildren(...found.map(a=>{let href;try{const u=new URL(a.link);if(['http:','https:'].includes(u.protocol))href=u.href}catch{}return el('article',{class:'entry article'},el('div',{class:'article-meta'},el('span',{},a.sourceName+' · '+dateFormat(a.publishedAt||a.observedAt)),pill(a.baseline?'Historique initial':'Détecté')),href?el('a',{href,target:'_blank',rel:'noopener noreferrer',class:'article-title'},a.title):el('strong',{},a.title),el('p',{},a.description||''),el('div',{class:'actions'},...(a.routes||[]).map(r=>pill((cfg.destinations.find(d=>d.id===r.destinationId)?.name||r.destinationId)+' · '+(r.status==='filtered'?'Filtré':'Simulation'),r.status==='filtered'))))}));
   if(!found.length)results.append(el('div',{class:'empty'},entries.length?'Aucun article correspondant.':runtime?'Aucun article collecté pour le moment.':runtimeMessage))
 }
 search.addEventListener('input',render);render();v.append(heading,panel(el('div',{class:'panel-head'},search,el('span',{class:'muted'},entries.length+' articles · '+runtimeMessage)),results));
}
else if(current==='collections'||current==='destinations'||current==='rules'){const labels={collections:['Collections','Regrouper les sources autour de vos thématiques.'],destinations:['Destinations','Salons Discord configurables dans la version connectée.'],rules:['Diffusions','Les règles définissent comment une source alimente un salon.']};v.append(head(...labels[current]),el('div',{class:'grid'},...cfg[current].map(x=>el('article',{class:'card'},el('h2',{},x.name),el('p',{class:'sub'},current==='collections'?cfg.sources.filter(s=>s.collectionIds.includes(x.id)).length+' sources':current==='destinations'?'Webhook non connecté':x.mode==='simulation'?'Mode simulation':x.mode)))));}
else if(current==='settings'){v.append(head('Paramètres','Configuration locale et export de la démonstration.'),el('div',{class:'card form-section'},el('h2',{},'Configuration'),el('p',{class:'sub'},token?'Configuration de '+repo:'Connectez le dépôt pour synchroniser vos modifications. Le journal public reste lisible sans jeton.'),el('div',{class:'actions'},token?button('Déconnecter',()=>{if(dirty&&!confirm('Abandonner les modifications non enregistrées ?'))return;token='';remoteSha='';dirty=false;cfg=structuredClone(window.DEMO);try{const saved=localStorage.getItem(key);if(saved)cfg=JSON.parse(saved)}catch{}draw()}):button('Connecter GitHub',()=>{$('#connect-error').textContent='';$('#connect-form').reset();$('#connect-dialog').showModal()})),el('p',{class:'sub'},'Dépôt public : n’ajoutez pas de flux privés, d’identifiants ou de webhooks.'),el('div',{class:'actions',style:'margin-top:16px'},button('Exporter JSON',()=>{const a=el('a',{download:'rdb-next-config.json',href:URL.createObjectURL(new Blob([JSON.stringify(cfg,null,2)],{type:'application/json'}))});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}),button('Réinitialiser la démo',()=>{if(token){notify('Déconnectez GitHub avant de réinitialiser la démo.');return}if(confirm('Remplacer les réglages locaux par les données de démonstration ?')){cfg=structuredClone(window.DEMO);localChanges=false;try{localStorage.removeItem(key)}catch{}draw();loadRuntime();notify('Démonstration réinitialisée')}}))));}}
function openSource(s){const f=$('#source-form');f.reset();f.elements.id.value=s?.id||'';f.elements.name.value=s?.name||'';f.elements.url.value=s?.url||'';f.elements.collection.replaceChildren(el('option',{value:''},'Sans collection'),...cfg.collections.map(c=>el('option',{value:c.id},c.name)));f.elements.collection.value=s?.collectionIds?.[0]||'';f.elements.interval.value=s?.intervalMinutes||30;$('.advanced-field').hidden=!advanced;$('#form-title').textContent=s?'Modifier la source':'Nouvelle source';$('#form-error').textContent='';$('#source-dialog').showModal()}
$('#source-form').addEventListener('submit',e=>{e.preventDefault();const f=e.target;let url;try{url=new URL(f.elements.url.value);if(!['http:','https:'].includes(url.protocol)||url.username||url.password||[...url.searchParams.keys()].some(k=>/^(token|access_token|api_key|apikey|password|secret|key)$/i.test(k)))throw Error()}catch{$('#form-error').textContent='Utilisez une URL HTTP ou HTTPS publique, sans identifiant ni clé secrète.';return}const name=f.elements.name.value.trim();if(!name){$('#form-error').textContent='Le nom est obligatoire.';return}const id=f.elements.id.value||crypto.randomUUID();const old=cfg.sources.find(s=>s.id===id);const s={id,name,url:url.href,collectionIds:f.elements.collection.value?[f.elements.collection.value]:[],intervalMinutes:Number(f.elements.interval.value),enabled:old?.enabled??true,firstSync:old?.firstSync??'future'};if(old)Object.assign(old,s);else cfg.sources.push(s);save();$('#source-dialog').close();current='sources';query='';draw();notify('Source enregistrée localement')});
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>$('#source-dialog').close());$('#mode').onclick=()=>{advanced=!advanced;try{localStorage.setItem(key+'-advanced',advanced)}catch{}if(!advanced&&['collections','rules'].includes(current))current='overview';draw()};$('#theme').onclick=()=>{const dark=document.body.classList.toggle('dark');try{localStorage.setItem(key+'-theme',dark?'dark':'light')}catch{}};$('#sync').onclick=saveRemote;
$('#close-connect').onclick=()=>$('#connect-dialog').close();
$('#connect-form').addEventListener('submit',async e=>{e.preventDefault();const f=e.target;const secret=f.elements.token.value.trim();f.elements.token.value='';const submit=f.querySelector('button[type=submit]');submit.disabled=true;try{await connect(secret);$('#connect-dialog').close();notify('Configuration GitHub chargée')}catch(err){$('#connect-error').textContent=err.message}finally{submit.disabled=false}});
draw();loadRuntime();
