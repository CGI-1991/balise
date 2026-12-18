import {API,flavour,searchBBox,makeRoute,closestPoint,buildProfile,filterRoutes,escapeHTML as e,safeURL,toGPX} from './core.js';
import {openCacheDatabase,readCacheRecord,routeFitPadding} from './compat.js';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const number=(n,d=0)=>new Intl.NumberFormat('fr-BE',{maximumFractionDigits:d}).format(n);
const km=n=>n===null?'—':number(n/1000,n<10000?1:0);
const day=s=>new Date(s).toLocaleDateString('fr-BE');
const PRESETS=[{name:'Genappe',center:[4.449,50.611]},{name:'Namur',center:[4.867,50.466]},{name:'La Roche-en-Ardenne',center:[5.576,50.182]},{name:'Spa',center:[5.866,50.492]}];
const state={center:[4.449,50.611],label:'Genappe',radius:10,activity:'hiking',routes:[],pending:[],selected:null,token:0,loading:false,errors:0,rawCount:0,seed:false,sheetExpanded:false};
let seed=null,controller=null,renderTimer=null,profileRun=0,toastTimer=null,selectedLayer=null,accessMarker=null,profileMarker=null;
let cardsSignature='',mapSignature='',modalScroll=0,modalFocus=null,detailLocked=false;
const compactViewport=matchMedia('(max-width:720px), (max-width:960px) and (max-height:500px)');
const memory=new Map(), profileJobs=new Map();
let storage;try{storage=globalThis.indexedDB;}catch{}
const database=openCacheDatabase(storage);
async function cacheGet(key){if(memory.has(key))return memory.get(key);const v=await readCacheRecord(await database,key);if(v&&Date.now()-v.time<7*864e5){memory.set(key,v.data);return v.data;}return null;}
async function cachePut(key,data){memory.set(key,data);try{const db=await database;if(db)db.transaction('cache','readwrite').objectStore('cache').put({data,time:Date.now()},key);}catch{}}
async function json(url,{signal,timeout=24000}={}) {
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),timeout);
  const abort=()=>c.abort();if(signal?.aborted)c.abort();else signal?.addEventListener('abort',abort,{once:true});
  try{const r=await fetch(url,{signal:c.signal});if(!r.ok)throw new Error(`Service indisponible (${r.status})`);return await r.json();}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
function showToast(message){clearTimeout(toastTimer);$('#toast').textContent=message;$('#toast').hidden=false;toastTimer=setTimeout(()=>$('#toast').hidden=true,4200);}
function status(message,loading=false,error=false){$('#status').classList.toggle('error',error);$('#status').innerHTML=e(message)+(loading?'<span class="loading-line"></span>':'');}
function filters(){return{radius:state.radius,length:$('#length').value,ascent:$('#ascent').value,loops:$('#loops').checked,marked:$('#marked').checked,longroutes:$('#longroutes').checked};}
function filtered(){const result=filterRoutes(state.routes,filters());const sort=$('#sort').value;result.sort((a,b)=>sort==='short'?(a.length??Infinity)-(b.length??Infinity):sort==='long'?(b.length??-Infinity)-(a.length??-Infinity):sort==='up'?(a.ascent??Infinity)-(b.ascent??Infinity):a.nearest.distance-b.nearest.distance);return result;}
function duration(route){if(!route.length)return '—';const speeds={hiking:4500,running:8000,cycling:16000,mtb:11000};const h=route.length/speeds[state.activity]+(route.ascent||0)/(state.activity==='hiking'?600:900);const mins=Math.round(h*60/5)*5;return mins<60?`${mins} min`:`${Math.floor(mins/60)} h${mins%60?' '+String(mins%60).padStart(2,'0'):''}`;}
function typeLabel(r){if(r.tags['network:type']==='node_network')return 'Liaison points-nœuds';return r.loop?(r.inferredLoop?'Boucle estimée':'Boucle'):r.tags.roundtrip==='no'?'Linéaire':'Forme non précisée';}
function symbol(r){return `<span class="route-symbol">${r.symbol_id?`<img src="${API[r.kind]}/symbols/id/${encodeURIComponent(r.symbol_id)}.svg" alt="${e(r.marking)}" loading="lazy" onerror="this.hidden=true;this.nextElementSibling.hidden=false">`:''}<span class="symbol-fallback" ${r.symbol_id?'hidden':''}>${e(r.ref||'⌁')}</span></span>`;}
function ascentText(r){return r.ascent===null?'—':`≈ ${number(r.ascent)}`;}
function profileSVG(route,small=false){
  const p=route.profile;if(!p?.points?.length)return '';
  const W=small?75:335,H=small?28:120,pad=small?1:30,low=p.min-6,span=Math.max(15,p.max-low+6),maxdist=p.points.at(-1).distance||1;
  const points=p.points.filter((_,i)=>i%Math.max(1,Math.floor(p.points.length/(small?45:300)))===0||i===p.points.length-1);
  const xy=points.map(v=>[pad+(W-pad-8)*v.distance/maxdist,H-(small?2:23)-(v.elevation-low)/span*(H-(small?5:35))]);
  const line=xy.map(c=>c.map(x=>x.toFixed(1)).join(',')).join(' '),baseline=H-(small?1:23);
  return `<svg class="${small?'card-chart':'profile'}" viewBox="0 0 ${W} ${H}" ${small?'aria-hidden="true"':`role="img" aria-label="Profil altimétrique, altitude entre ${Math.round(p.min)} et ${Math.round(p.max)} mètres"`}><polygon points="${pad},${baseline} ${line} ${xy.at(-1)[0]},${baseline}" fill="#cfe0ce" stroke="none"/><polyline points="${line}" fill="none" stroke="#42775a" stroke-width="${small?1.5:2}"/>${small?'':`<text class="axis" x="0" y="17">${Math.round(p.max)} m</text><text class="axis" x="0" y="${H-25}">${Math.round(p.min)} m</text><text class="axis" x="${pad}" y="${H-3}">0</text><text class="axis" text-anchor="end" x="${W-8}" y="${H-3}">${number(maxdist/1000,1)} km</text>`}</svg>`;
}

const map=L.map('map',{zoomControl:false,preferCanvas:true,scrollWheelZoom:true}).setView([state.center[1],state.center[0]],11);
L.control.zoom({position:'topleft'}).addTo(map);
const tile=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(map);
tile.on('tileerror',()=>{$('#map-warning').hidden=false;});tile.on('tileload',()=>{$('#map-warning').hidden=true;});
const routeLayers=L.layerGroup().addTo(map);
const circle=L.circle([state.center[1],state.center[0]],{radius:state.radius*1000,color:'#4b8260',weight:1.3,dashArray:'6 7',fillColor:'#85b888',fillOpacity:.07,interactive:false}).addTo(map);
const centerMarker=L.marker([state.center[1],state.center[0]],{icon:L.divIcon({className:'',html:'<div class="zone-marker"></div>',iconSize:[16,16],iconAnchor:[8,8]}),interactive:false}).addTo(map);
map.on('click',event=>{if(compactViewport.matches&&state.selected)return;choosePlace([event.latlng.lng,event.latlng.lat],'le point choisi');});
$('#center-zone').addEventListener('click',()=>{if(compactViewport.matches&&state.selected&&selectedLayer)fitSelection();else map.fitBounds(circle.getBounds(),{padding:[35,35],maxZoom:13});});
let resizeFrame;
function fitSelection(){if(!selectedLayer?.getBounds().isValid())return;const size=map.getSize();map.fitBounds(selectedLayer.getBounds(),routeFitPadding(compactViewport.matches,compactViewport.matches?size.x:innerWidth,compactViewport.matches?size.y:innerHeight));}
function syncMapSize(){cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{map.invalidateSize({pan:false,debounceMoveend:true});if(compactViewport.matches&&state.selected&&detailLocked)fitSelection();});}
if('ResizeObserver' in window)new ResizeObserver(syncMapSize).observe($('#map'));
if('ResizeObserver' in window)new ResizeObserver(()=>{if(compactViewport.matches&&!$('#detail').hidden)updateSheetHeight();}).observe($('#detail'));
window.addEventListener('resize',syncMapSize,{passive:true});
window.visualViewport?.addEventListener('resize',syncMapSize,{passive:true});
function syncTouchMode(){
  const compact=compactViewport.matches;
  if(!$('#detail').hidden){if(compact)lockDetail();else unlockDetail();}
  if(compact&&!detailLocked)map.dragging.disable();else map.dragging.enable();
  if(compact)map.scrollWheelZoom.disable();else map.scrollWheelZoom.enable();
  $('#map-hint').innerHTML=compact?(detailLocked?'Parcours sélectionné · carte déplaçable':'Touchez pour choisir · 2 doigts pour déplacer'):'<span class="pin-small"></span>Cliquez où vous voulez partir';
  $('#center-zone').setAttribute('aria-label',detailLocked?'Recentrer le parcours':'Recentrer la zone');
  $('#center-zone').title=detailLocked?'Recentrer le parcours':'Recentrer la zone';
  updateSheetHeight();
  syncMapSize();
}
if(compactViewport.addEventListener)compactViewport.addEventListener('change',syncTouchMode);else compactViewport.addListener(syncTouchMode);
syncTouchMode();
function setZone(){circle.setLatLng([state.center[1],state.center[0]]).setRadius(state.radius*1000);centerMarker.setLatLng([state.center[1],state.center[0]]);map.fitBounds(circle.getBounds(),{padding:[35,35],maxZoom:13});}
function updateHash(){const p=new URLSearchParams({lat:state.center[1].toFixed(5),lon:state.center[0].toFixed(5),r:state.radius,sport:state.activity,place:state.label});if(state.selected)p.set('id',state.selected);history.replaceState(null,'','#'+p);}
function drawRoutes(list){
  const signature=JSON.stringify([state.token,state.selected,...list.map(r=>r.key)]);
  if(signature===mapSignature)return;
  mapSignature=signature;
  routeLayers.clearLayers();
  list.forEach((r,i)=>{
    const active=String(state.selected)===String(r.id);
    const layer=L.polyline(r.paths.map(p=>p.map(c=>[c[1],c[0]])),{color:active?'#ce5c2c':['#287a54','#4a855d','#236457','#6c8c42'][i%4],weight:active?6:3,opacity:active?1:.72,bubblingMouseEvents:false}).addTo(routeLayers);
    layer.on('click',()=>selectRoute(r.id));layer.bindTooltip(r.name||r.ref||'Itinéraire',{sticky:true});
    layer.on('mouseover',()=>layer.setStyle({weight:6,opacity:1}));layer.on('mouseout',()=>layer.setStyle({weight:active?6:3,opacity:active?1:.72}));
  });
  if(selectedLayer)selectedLayer.bringToFront();
}
function render(){
  const list=filtered(),f=filters();
  $('#result-title').textContent=`Autour ${state.label==='le point choisi'?'du point choisi':'de '+state.label}`;
  $('#result-subtitle').textContent=`${list.length} parcours ${list.length===1?'affiché':'affichés'} dans un rayon de ${state.radius} km`;
  const signature=JSON.stringify([state.token,state.activity,...list.map(r=>r.key)]);
  if(signature!==cardsSignature){
    cardsSignature=signature;
    $('#route-list').innerHTML=list.map(r=>`<article class="route-card" data-id="${r.id}"><div class="route-card-main">${symbol(r)}<div class="route-copy"><h3><button class="route-open" type="button" aria-label="Voir ${e(r.name||r.ref)}">${e(r.name||r.ref||'Parcours sans nom')}</button></h3><div class="route-context"><span>${e(typeLabel(r))}</span>${r.ref?`<span>· ${e(r.ref)}</span>`:''}</div></div></div><button class="save-card" type="button" aria-label="Enregistrer la fiche de ${e(r.name)}" title="Enregistrer la fiche"><svg viewBox="0 0 20 24"><path d="M4 3h12v18l-6-4-6 4z"/></svg></button><div class="route-stats"><span><strong>${km(r.length)} <small>km</small></strong></span><span title="Dénivelé positif estimé"><strong><span data-ascent>${ascentText(r)}</span> <small>m D+</small></strong></span></div><span class="card-chart-slot">${profileSVG(r,true)}</span><div class="route-footer"><span class="mark-tag ${r.marked?'':'unknown'}">${r.marked?'Balisage renseigné':'Balisage à vérifier'}</span><span title="Distance à vol d’oiseau jusqu’au tracé">à ${r.nearest.distance<1000?number(r.nearest.distance/1000,1):number(r.nearest.distance/1000,0)} km</span></div></article>`).join('');
  }
  const byID=new Map(list.map(r=>[String(r.id),r]));
  $$('.route-card').forEach(card=>{const r=byID.get(card.dataset.id);if(!r)return;card.classList.toggle('selected',String(r.id)===String(state.selected));const value=ascentText(r);if(card.querySelector('[data-ascent]').textContent!==value)card.querySelector('[data-ascent]').textContent=value;const slot=card.querySelector('.card-chart-slot');if(r.profile&&!slot.hasChildNodes())slot.innerHTML=profileSVG(r,true);});
  $('#mobile-results').textContent=compactViewport.matches&&state.selected?'Retour à la liste':list.length?`Voir les parcours (${list.length})`:'Voir les résultats';
  if(!list.length&&!state.loading){$('#route-list').innerHTML=`<div class="empty"><strong>${f.ascent!=='all'&&state.routes.some(r=>r.profileState==='loading')?'Calcul des dénivelés…':'Aucun parcours avec ces critères'}</strong>${state.routes.length?'Élargissez les filtres ou le rayon. Une absence de données ne signifie pas une absence de sentiers.':'Cliquez ailleurs ou augmentez le rayon. La couverture dépend des itinéraires renseignés dans la source.'}<button type="button" id="empty-reset">Élargir la recherche</button><div class="presets">${PRESETS.map((x,i)=>`<button data-preset="${i}" type="button">${e(x.name)}</button>`).join('')}</div></div>`;}
  else if(!list.length&&state.loading)$('#route-list').innerHTML='<div class="skeleton"></div><div class="skeleton"></div>';
  const count=Number(f.length!=='all')+Number(f.ascent!=='all')+Number(f.loops)+Number(!f.marked)+Number(f.longroutes);
  $('#filter-count').hidden=!count;$('#filter-count').textContent=count;
  $('#load-more').hidden=!state.pending.length||state.loading;$('#load-more').textContent=`Charger d’autres parcours (${state.pending.length})`;
  drawRoutes(list);
}
function scheduleRender(){clearTimeout(renderTimer);renderTimer=setTimeout(render,180);}

async function choosePlace(center,label){$('#place-input').blur();closeDetail();state.center=center;state.label=label;$('#place-results').hidden=true;setZone();updateHash();await discover();}
async function discover(){
  controller?.abort();controller=new AbortController();const signal=controller.signal, token=++state.token;profileRun++;
  state.routes=[];state.pending=[];state.loading=true;state.errors=0;state.seed=false;render();status('Recherche des itinéraires dans cette zone…',true);updateHash();
  const kind=flavour(state.activity), useSeed=kind==='hiking'&&seed&&!$('#longroutes').checked&&Date.now()-new Date(seed.retrievedAt).getTime()<7*864e5&&closestPoint(state.center,[[seed.center]]).distance<20&&state.radius<=10;
  if(useSeed){
    state.routes=seed.routes.map(x=>makeRoute(x.summary,x.detail,state.center,kind));state.rawCount=seed.rawCount||state.routes.length;state.seed=true;
    state.loading=false;status(`Données consultées le ${day(seed.retrievedAt)} · balisage renseigné dans OpenStreetMap.`);render();enrichProfiles();return;
  }
  try{
    const bbox=searchBBox(state.center,state.radius),url=`${API[kind]}/list/by_area?bbox=${bbox.map(x=>x.toFixed(2)).join(',')}&limit=100&locale=fr`;
    const areaKey='area:'+url;let data=await cacheGet(areaKey);if(!data){data=await json(url,{signal});cachePut(areaKey,data);}
    if(token!==state.token)return;
    state.rawCount=data.results?.length||0;
    const candidates=(data.results||[]).filter(r=>r.type==='relation'&&($('#longroutes').checked||!['INT','NAT'].includes(r.group))).sort((a,b)=>(a.group==='LOC'?0:1)-(b.group==='LOC'?0:1));
    state.pending=candidates;
    if(state.selected){const i=state.pending.findIndex(r=>String(r.id)===String(state.selected));if(i>0)state.pending.unshift(...state.pending.splice(i,1));}
    await loadBatch(token,signal);
  }catch(error){if(token!==state.token||signal.aborted)return;state.loading=false;status('La source des itinéraires ne répond pas. Réessayez ou choisissez une autre zone.',false,true);render();$('#route-list').insertAdjacentHTML('beforeend','<div class="empty"><button id="retry" type="button">Réessayer</button></div>');}
}
async function loadBatch(token=state.token,signal=controller.signal){
  const kind=flavour(state.activity),batch=state.pending.splice(0,40);let done=0;
  state.loading=true;render();
  async function worker(){
    while(batch.length&&token===state.token&&!signal.aborted){const summary=batch.shift();
      try{const key=`detail:${kind}:${summary.id}`;let data=await cacheGet(key);if(!data){data=await json(`${API[kind]}/details/relation/${summary.id}?locale=fr`,{signal});cachePut(key,data);}if(token!==state.token)return;const route=makeRoute(summary,data,state.center,kind);state.routes.push(route);done++;status(`${state.routes.length} tracés chargés${batch.length?' · recherche en cours…':''}`,true);scheduleRender();}
      catch(error){if(signal.aborted||token!==state.token)return;state.errors++;}
    }
  }
  await Promise.all([worker(),worker(),worker()]);
  if(token!==state.token||signal.aborted)return;
  state.loading=false;
  const tail=state.rawCount===100?' Limite de 100 résultats : réduisez le rayon pour une vue plus complète.':'';
  status((state.errors?`${state.errors} fiches n’ont pas pu être chargées. `:'')+'Balisage renseigné dans OpenStreetMap, non vérifié sur place.'+tail,false,state.errors>0&&state.routes.length===0);render();enrichProfiles();
  if(state.selected){const r=state.routes.find(x=>String(x.id)===String(state.selected));if(r)selectRoute(r.id,false);}
}

async function fetchProfile(route){
  if(route.profileState==='loaded'||route.profileState==='unavailable')return;
  if(profileJobs.has(route.key)){await profileJobs.get(route.key);if(route.profileState==='loaded'||route.profileState==='unavailable')return;return fetchProfile(route);}
  if(!route.isContinuous||!route.length||route.length>150000){route.profileState='unavailable';return;}
  route.profileState='loading';
  const job=(async()=>{try{const key='profile:'+route.key;let data=await cacheGet(key);if(!data){data=await json(`${API[route.kind]}/details/relation/${route.id}/way-elevation?simplify=50`,{timeout:22000});cachePut(key,data);}const profile=buildProfile(route,data);if(profile){route.profile=profile;route.ascent=profile.ascent;route.descent=profile.descent;route.profileState='loaded';}else route.profileState='unavailable';}catch{route.profileState='unavailable';}finally{profileJobs.delete(route.key);scheduleRender();if(String(state.selected)===String(route.id))renderDetail(route);}})();
  profileJobs.set(route.key,job);return job;
}
async function enrichProfiles(){
  const run=++profileRun,token=state.token;
  const candidates=[...state.routes].filter(r=>r.nearest.distance<=state.radius*1000&&r.profileState==='idle').sort((a,b)=>a.nearest.distance-b.nearest.distance);
  const complete=$('#ascent').value!=='all'||$('#sort').value==='up';
  const queue=complete?candidates:candidates.slice(0,16);
  if(complete&&queue.length)status('Chargement des dénivelés disponibles…',true);
  async function worker(){while(queue.length&&run===profileRun&&token===state.token){await fetchProfile(queue.shift());}}
  await Promise.all([worker(),worker()]);
  if(complete&&run===profileRun&&token===state.token){status('Dénivelés estimés sur les profils disponibles. Les valeurs absentes sont exclues du filtre.');render();}
}

function updateSheetHeight(){
  const el=$('#detail');
  el.classList.toggle('sheet-expanded',state.sheetExpanded);
  el.classList.toggle('sheet-peek',!state.sheetExpanded);
  const toggle=$('#sheet-toggle');if(toggle){toggle.textContent=state.sheetExpanded?'Réduire la fiche':'Afficher les détails';toggle.setAttribute('aria-expanded',String(state.sheetExpanded));}
  if(compactViewport.matches&&!el.hidden){const height=Math.ceil(el.getBoundingClientRect().height);if(document.body.style.getPropertyValue('--sheet-height')!==height+'px'){document.body.style.setProperty('--sheet-height',height+'px');syncMapSize();}}
}
function setSheetExpanded(value){state.sheetExpanded=value;$('#detail').scrollTop=0;updateSheetHeight();syncMapSize();}
function lockDetail(){
  if(detailLocked||!compactViewport.matches)return;
  modalScroll=window.scrollY;modalFocus=document.activeElement;detailLocked=true;
  document.body.style.setProperty('--scroll-lock-top',`${-modalScroll}px`);document.body.classList.add('detail-open');
  $('#detail').setAttribute('role','region');$('#detail').removeAttribute('aria-modal');
  $('#sheet-toggle')?.focus({preventScroll:true});
  $$('.explorer-top,.results-toolbar,#status,#route-list,#load-more,.explorer-bottom,.topbar').forEach(el=>{el.inert=true;el.setAttribute('aria-hidden','true');});
  updateSheetHeight();
}
function unlockDetail(restoreFocus=true){
  if(!detailLocked)return;detailLocked=false;document.body.classList.remove('detail-open');document.body.style.removeProperty('--scroll-lock-top');document.body.style.removeProperty('--sheet-height');
  $$('.explorer-top,.results-toolbar,#status,#route-list,#load-more,.explorer-bottom,.topbar').forEach(el=>{el.inert=false;el.removeAttribute('aria-hidden');});
  $('#detail').removeAttribute('aria-modal');$('#detail').removeAttribute('role');window.scrollTo(0,modalScroll);
  if(restoreFocus&&modalFocus?.isConnected)modalFocus.focus({preventScroll:true});
}
function closeDetail(){state.selected=null;state.sheetExpanded=false;$('#detail').hidden=true;if(selectedLayer){map.removeLayer(selectedLayer);selectedLayer=null;}if(accessMarker){map.removeLayer(accessMarker);accessMarker=null;}if(profileMarker){map.removeLayer(profileMarker);profileMarker=null;}unlockDetail();syncTouchMode();render();updateHash();}
async function selectRoute(id,fit=true){
  const route=state.routes.find(r=>String(r.id)===String(id));if(!route)return;
  const opening=$('#detail').hidden||String(state.selected)!==String(route.id);
  if(opening)state.sheetExpanded=false;
  state.selected=route.id;$('#detail').hidden=false;$('#detail').scrollTop=0;renderDetail(route);render();updateHash();
  lockDetail();if(opening)$(compactViewport.matches?'#sheet-toggle':'#close-detail').focus({preventScroll:true});
  if(selectedLayer)map.removeLayer(selectedLayer);if(accessMarker)map.removeLayer(accessMarker);
  selectedLayer=L.polyline(route.paths.map(p=>p.map(c=>[c[1],c[0]])),{color:'#cf5b29',weight:6,opacity:1,bubblingMouseEvents:false}).addTo(map);
  if(route.nearest.point){const p=route.nearest.point;accessMarker=L.marker([p[1],p[0]],{icon:L.divIcon({className:'',html:'<span class="access-marker">A</span>',iconSize:[27,27],iconAnchor:[13,13]})}).addTo(map).bindTooltip('Accès au tracé proposé');}
  syncTouchMode();if(fit)fitSelection();
  await fetchProfile(route);
}
function renderDetail(r){
  if(String(state.selected)!==String(r.id))return;
  const el=$('#detail'),scroll=el.scrollTop,sourceOpen=el.querySelector('details')?.open||false;
  const focusedID=el.contains(document.activeElement)?document.activeElement.id:null;
  const website=safeURL(r.url||r.tags.website||r.tags.url);
  const note=r.note||r.tags.note||'',desc=r.description||r.tags['description:fr']||r.tags.description||'';
  const direction=r.tags.direction||r.tags['oneway:foot']||(r.tags.oneway==='yes'?'Sens unique renseigné':null);
  const difficulty=r.tags.sac_scale||r.tags['mtb:scale']||r.tags.difficulty;
  const access=r.nearest.point;
  const profile=r.profile?profileSVG(r):`<div class="profile-message">${r.profileState==='loading'?'Chargement du profil…':!r.isContinuous?'Tracé avec variantes ou interruptions : profil continu indisponible.':r.profileState==='unavailable'?'Profil altimétrique indisponible dans la source.':'Chargement du profil…'}</div>`;
  el.innerHTML=`<div class="detail-controls"><button id="sheet-toggle" type="button" aria-controls="detail-content" aria-expanded="false">Afficher les détails</button><button class="close-button detail-close" id="close-detail" aria-label="Fermer la fiche">×</button></div><div class="detail-heading">${symbol(r)}<div><h2>${e(r.name||r.ref||'Itinéraire')}</h2><span class="detail-kicker">${e(typeLabel(r))}${r.ref?' · '+e(r.ref):''}</span></div></div><div class="detail-badge"><span class="mark-tag ${r.marked?'':'unknown'}">${r.marked?'Balisage décrit dans OpenStreetMap':'Balisage à vérifier'}</span></div><div class="stats-grid"><div><strong>${km(r.length)} <small>km</small></strong><span>Distance du parcours</span></div><div><strong>${ascentText(r)} <small>m</small></strong><span>Dénivelé positif estimé</span></div><div><strong>${duration(r)}</strong><span>Durée indicative</span></div></div><div class="detail-content" id="detail-content"><h3>Le relief</h3><div class="profile-wrap" id="profile-interactive">${profile}</div><p class="fine-print" id="profile-readout">${r.profile?`Altitude : ${number(r.profile.min)} à ${number(r.profile.max)} m. Modèle de terrain, valeurs estimées.`:'Une donnée absente reste absente.'}</p><h3>La balise à suivre</h3><div class="marking-box">${symbol(r)}<div><strong>${e(r.marking)}</strong><p>${direction?'Sens : '+e(direction):'Sens de balisage non renseigné.'}</p></div></div><p class="fine-print">Symbole reproduit à partir de la source, sans contrôle récent sur le terrain.</p>${desc?`<p class="detail-description">${e(desc)}</p>`:''}${note?`<div class="route-alert">Note de la source : ${e(note)}</div>`:''}${!r.isContinuous?'<div class="route-alert">Le tracé comporte des variantes ou des interruptions dans les données. Vérifiez le parcours avant de partir.</div>':''}${r.tags['network:type']==='node_network'?'<div class="route-alert">Cette fiche décrit une liaison du réseau points-nœuds, pas une boucle complète. Suivez les numéros indiqués sur place.</div>':''}<h3>Rejoindre le parcours</h3><p class="detail-description">Accès proposé à ${number(r.nearest.distance/1000,1)} km à vol d’oiseau du point choisi. Ce point n’est pas nécessairement un parking ou le départ officiel.</p><div class="detail-actions">${access?`<a class="primary" href="https://www.google.com/maps/dir/?api=1&destination=${access[1].toFixed(6)},${access[0].toFixed(6)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg>Rejoindre cet accès</a>`:''}<button type="button" id="download-sheet"><svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z"/></svg>Garder la fiche</button><button type="button" id="download-gpx"><svg viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/></svg>Exporter le GPX</button></div><button class="text-button" id="copy-link" style="margin-top:15px">Copier le lien de ce parcours</button><details ${sourceOpen?'open':''}><summary>Informations et source</summary><dl><dt>Gestionnaire</dt><dd>${e(r.operator||'Non renseigné')}</dd><dt>Distance</dt><dd>${r.official_length?'Longueur indiquée dans la source':'Calculée sur le tracé cartographié'}</dd><dt>Revêtement</dt><dd>${e(r.surface||'Non renseigné suffisamment')}${r.surface?' (dominant parmi les surfaces renseignées)':''}</dd><dt>Difficulté</dt><dd>${e(difficulty||'Non renseignée')}</dd><dt>Consultation</dt><dd>${day(seed&&state.seed?seed.retrievedAt:r.loadedAt)} — pas une date de vérification terrain</dd>${access?`<dt>Coordonnées accès</dt><dd>${access[1].toFixed(6)}, ${access[0].toFixed(6)}</dd>`:''}</dl><div class="source-links">${website?`<a href="${e(website)}" target="_blank" rel="noopener">Site du parcours</a>`:''}<a href="https://${r.kind}.waymarkedtrails.org/#route?id=${r.id}&type=relation" target="_blank" rel="noopener">Waymarked Trails</a><a href="https://www.openstreetmap.org/relation/${r.id}" target="_blank" rel="noopener">OpenStreetMap</a></div><p class="fine-print">Vérifiez les éventuelles fermetures locales et respectez les panneaux rencontrés. Données © contributeurs OpenStreetMap, ODbL.</p></details></div>`;
  el.scrollTop=scroll;
  updateSheetHeight();
  if(focusedID)document.getElementById(focusedID)?.focus({preventScroll:true});
  $('#sheet-toggle').addEventListener('click',()=>setSheetExpanded(!state.sheetExpanded));
  $('#close-detail').addEventListener('click',closeDetail);$('#download-sheet').addEventListener('click',()=>downloadSheet(r));$('#download-gpx').addEventListener('click',()=>download(toGPX(r),filename(r)+'.gpx','application/gpx+xml'));$('#copy-link').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(location.href);showToast('Lien du parcours copié.');}catch{showToast('Copiez l’adresse affichée dans votre navigateur.');}});
  if(r.profile){$('#profile-interactive').addEventListener('pointermove',ev=>{const rect=ev.currentTarget.getBoundingClientRect(),t=Math.max(0,Math.min(1,(ev.clientX-rect.left-30)/(rect.width-38))),distance=t*r.profile.points.at(-1).distance;const p=r.profile.points.reduce((best,p)=>Math.abs(p.distance-distance)<Math.abs(best.distance-distance)?p:best);$('#profile-readout').textContent=`${number(p.distance/1000,1)} km · altitude estimée ${number(p.elevation)} m`;if(profileMarker)profileMarker.setLatLng([p.point[1],p.point[0]]);else profileMarker=L.circleMarker([p.point[1],p.point[0]],{radius:6,color:'#fff',weight:2,fillColor:'#cf5b29',fillOpacity:1,interactive:false}).addTo(map);});$('#profile-interactive').addEventListener('pointerleave',()=>{if(profileMarker){map.removeLayer(profileMarker);profileMarker=null;}});}
}
function filename(r){return 'Balise-'+String(r.name||r.id).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9-]+/g,'-').slice(0,85);}
function download(content,name,type){const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
function downloadSheet(r){
  const all=r.paths.flat(),minX=Math.min(...all.map(x=>x[0])),maxX=Math.max(...all.map(x=>x[0])),minY=Math.min(...all.map(x=>x[1])),maxY=Math.max(...all.map(x=>x[1]));
  const aspect=Math.cos((minY+maxY)/2*Math.PI/180),sx=(maxX-minX)*aspect,sy=maxY-minY,scale=Math.min(490/(sx||1),300/(sy||1));
  const line=r.paths.map(path=>`<polyline points="${path.filter((_,i)=>i%2===0||i===path.length-1).map(c=>`${(30+(c[0]-minX)*aspect*scale).toFixed(1)},${(330-(c[1]-minY)*scale).toFixed(1)}`).join(' ')}"/>`).join('');
  const content=`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(r.name)} · Balise</title><style>body{font:17px/1.6 system-ui,sans-serif;max-width:680px;margin:auto;padding:28px;color:#19352e}h1{line-height:1.2;font-size:30px}h2{font-size:20px;margin-top:30px}small{color:#60766c}svg{width:100%;height:auto}.stats{display:flex;gap:26px;font-size:22px;font-weight:650}p{overflow-wrap:anywhere}a{color:#174c3e}.axis{font-size:11px;fill:#60766c}.route{background:#edf4ef;border-radius:12px;padding:12px}.route polyline{fill:none;stroke:#174c3e;stroke-width:3}.note{font-size:14px;color:#60766c}</style><p><strong>balise.</strong> <small>Fiche à emporter</small></p><h1>${e(r.name||r.ref)}</h1><p>${e(typeLabel(r))}</p><div class="stats"><span>${km(r.length)} km</span><span>${ascentText(r)} m D+</span><span>${duration(r)}</span></div><h2>Balise : ${e(r.marking)}</h2><p>${e(r.tags.direction||'Sens de balisage non renseigné.')}</p><p class="note">Symbole décrit dans la source ; état du balisage non vérifié sur le terrain.</p><div class="route"><svg viewBox="0 0 550 365" role="img" aria-label="Schéma du tracé sans fond de carte">${line}<text x="10" y="355" fill="#60766c" font-size="13">Schéma du tracé — sans fond de carte · nord en haut</text></svg></div>${r.profile?'<h2>Profil altimétrique estimé</h2>'+profileSVG(r):'<p>Profil altimétrique indisponible.</p>'}${r.nearest.point?`<h2>Accès proposé</h2><p>${r.nearest.point[1].toFixed(6)}, ${r.nearest.point[0].toFixed(6)}</p><p class="note">Point du tracé proche du lieu choisi. Ni parking ni départ officiel garantis.</p>`:''}${r.description?'<p>'+e(r.description)+'</p>':''}${r.note?'<p>Note de la source : '+e(r.note)+'</p>':''}<h2>Avant de partir</h2><p class="note">Les fermetures locales et panneaux sur place priment sur cette fiche. ${!r.isContinuous?'Tracé comportant des variantes ou interruptions : vérification nécessaire.':''}</p><p class="note">Gestionnaire : ${e(r.operator||'non renseigné')}. Fiche enregistrée le ${day(new Date())}. Cette date ne constitue pas un contrôle du parcours.</p><p class="note">Données © contributeurs OpenStreetMap, <a href="https://www.openstreetmap.org/copyright">ODbL</a>, via Waymarked Trails. <a href="https://www.openstreetmap.org/relation/${r.id}">Voir la source</a>.</p></html>`;
  download(content,filename(r)+'.html','text/html');showToast('Fiche enregistrée pour la consulter sans connexion.');
}

$('#route-list').addEventListener('click',event=>{const card=event.target.closest('.route-card');if(card){const r=state.routes.find(r=>String(r.id)===card.dataset.id);if(event.target.closest('.save-card'))downloadSheet(r);else selectRoute(r.id);return;}if(event.target.closest('#retry'))discover();if(event.target.closest('#empty-reset')){resetFilters();if(state.radius<50){state.radius=state.radius<15?15:Math.min(50,state.radius*2);$('#radius').value=state.radius;}setZone();discover();}const preset=event.target.closest('[data-preset]');if(preset){const p=PRESETS[Number(preset.dataset.preset)];choosePlace(p.center,p.name);}});
$('#route-list').addEventListener('keydown',event=>{if((event.key==='Enter'||event.key===' ')&&event.target.matches('.route-card')){event.preventDefault();selectRoute(event.target.dataset.id);}});
function toggleFilters(open){$('#filters').hidden=!open;$('#filter-toggle').setAttribute('aria-expanded',open);}
$('#filter-toggle').addEventListener('click',()=>toggleFilters($('#filters').hidden));
$('#apply-filters').addEventListener('click',()=>{toggleFilters(false);if(compactViewport.matches)$('.results-toolbar').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});else $('.results-toolbar').focus({preventScroll:true});});
document.addEventListener('pointerdown',event=>{if(!compactViewport.matches&&!$('#filters').hidden&&!event.target.closest('#filters,#filter-toggle'))toggleFilters(false);});
function resetFilters(){$('#length').value='all';$('#ascent').value='all';$('#loops').checked=false;$('#marked').checked=true;$('#longroutes').checked=false;}
$('#reset-filters').addEventListener('click',()=>{const reload=$('#longroutes').checked;resetFilters();reload?discover():render();});
for(const id of ['length','ascent','loops','marked','sort'])$('#'+id).addEventListener('change',()=>{render();if(id==='ascent'||id==='sort'&&$('#sort').value==='up')enrichProfiles();});
$('#longroutes').addEventListener('change',()=>discover());
$('#radius').addEventListener('change',()=>{state.radius=Number($('#radius').value);closeDetail();setZone();discover();});
$$('[data-activity]').forEach(button=>button.addEventListener('click',()=>{const next=button.dataset.activity;if(next===state.activity)return;const old=flavour(state.activity);state.activity=next;$$('[data-activity]').forEach(b=>{b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',b===button);});$('#running-note').hidden=next!=='running';closeDetail();if(old===flavour(next)){updateHash();render();}else discover();}));
$('#load-more').addEventListener('click',()=>loadBatch());
$('#locate').addEventListener('click',()=>{if(!navigator.geolocation){showToast('La localisation est indisponible. Cliquez sur la carte.');return;}$('#locate').disabled=true;navigator.geolocation.getCurrentPosition(p=>{$('#locate').disabled=false;choosePlace([p.coords.longitude,p.coords.latitude],'votre position');},()=>{$('#locate').disabled=false;showToast('Localisation inaccessible. Choisissez un point sur la carte.');},{timeout:12000,maximumAge:60000,enableHighAccuracy:false});});
$('#place-form').addEventListener('submit',async event=>{
  event.preventDefault();if($('#place-submit').disabled)return;const query=$('#place-input').value.trim();if(query.length<2)return;
  const coordinates=query.match(/^(-?\d+(?:\.\d+)?)\s*[,;]\s*(-?\d+(?:\.\d+)?)$/);if(coordinates){const lat=Number(coordinates[1]),lon=Number(coordinates[2]);if(Math.abs(lat)<=85&&Math.abs(lon)<=180){choosePlace([lon,lat],'le point choisi');return;}}
  const preset=PRESETS.find(p=>p.name.toLocaleLowerCase()===query.toLocaleLowerCase());if(preset){choosePlace(preset.center,preset.name);return;}
  $('#place-submit').disabled=true;$('#place-submit').textContent='…';
  try{const key='place-v2:'+query.toLocaleLowerCase();let data=await cacheGet(key);if(!data){const result=await json('https://geocoding-api.open-meteo.com/v1/search?name='+encodeURIComponent(query)+'&count=5&language=fr&format=json',{timeout:16000});data={features:(result.results||[]).map(p=>({geometry:{coordinates:[p.longitude,p.latitude]},properties:{name:p.name,city:p.admin2,state:p.admin1,country:p.country}}))};cachePut(key,data);}const features=data.features||[];$('#place-results').hidden=false;$('#place-results').innerHTML=features.length?features.map((f,i)=>`<button type="button" data-place="${i}">${e(f.properties.name||f.properties.city||query)}<small>${e([f.properties.city,f.properties.state,f.properties.country].filter(Boolean).join(', '))}</small></button>`).join(''):'<p class="fine-print" style="padding:8px 12px">Aucun lieu trouvé. Cliquez sur la carte.</p>';$$('[data-place]').forEach(button=>button.addEventListener('click',()=>{const f=features[Number(button.dataset.place)];choosePlace(f.geometry.coordinates,f.properties.name||query);}));}
  catch{$('#place-results').hidden=false;$('#place-results').innerHTML='<p class="fine-print" style="padding:8px 12px">La recherche de lieux ne répond pas. Cliquez sur la carte pour choisir votre zone.</p>';}
  finally{$('#place-submit').disabled=false;$('#place-submit').textContent='Chercher';}
});
$$('.about-open').forEach(button=>button.addEventListener('click',()=>$('#about-dialog').showModal()));$('#close-about').addEventListener('click',()=>$('#about-dialog').close());$('#about-dialog').addEventListener('click',event=>{if(event.target===$('#about-dialog')){const r=event.currentTarget.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)event.currentTarget.close();}});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('#about-dialog').open){if(!$('#filters').hidden){toggleFilters(false);$('#filter-toggle').focus({preventScroll:true});}else closeDetail();}});
$('#mobile-results').addEventListener('click',()=>{if(state.selected)closeDetail();$('.results-toolbar').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});});
$('#back-to-map').addEventListener('click',()=>{$('.map-section').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});syncMapSize();});

async function init(){
  try{const p=new URLSearchParams(location.hash.slice(1)),lat=Number(p.get('lat')),lon=Number(p.get('lon'));if(p.has('lat')&&p.has('lon')&&Math.abs(lat)<85&&Math.abs(lon)<=180){state.center=[lon,lat];state.label=p.get('place')||'le point choisi';}if([5,10,15,25,50].includes(Number(p.get('r'))))state.radius=Number(p.get('r'));if(['hiking','running','cycling','mtb'].includes(p.get('sport')))state.activity=p.get('sport');if(/^\d+$/.test(p.get('id')||''))state.selected=p.get('id');}catch{}
  $('#radius').value=state.radius;$$('[data-activity]').forEach(b=>{const active=b.dataset.activity===state.activity;b.classList.toggle('active',active);b.setAttribute('aria-pressed',active);});$('#running-note').hidden=state.activity!=='running';
  setZone();
  try{seed=await json('./data/genappe.json',{timeout:6000});for(const x of seed.routes)memory.set(`detail:hiking:${x.summary.id}`,x.detail);}catch{}
  await discover();
  if(state.selected){const r=state.routes.find(r=>String(r.id)===String(state.selected));if(r)selectRoute(r.id);}
}
init();
