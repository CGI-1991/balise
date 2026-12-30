import {linearTrip,linearEligible,modeOf,bridgeLinear} from './linear.js?v=2.5.0';
import {linkIndex} from './links.js?v=2.4.0';
import {editTrip,locate} from './outing.js?v=2.5.0';
import {createLibrary,entryKey} from './library.js?v=2.5.0';
import {parseGPX,collectRoutes,importedRoute} from './gpx.js?v=2.5.0';
import {createFollow} from './follow.js?v=2.5.0';
import {shapeLabel} from './shape.js?v=2.5.0';
import {saveSettings,loadSettings} from './preferences.js?v=2.4.0';
import {createMobileNavigation} from './navigation.js?v=2.4.0';
import {joiningRoutes,composeLoops,PIECE_COLOURS,MAX_ROUTES,LINK_COLOR} from './composer.js?v=2.4.1';
import {distance as geoDistance,pathLength} from './geometry.js?v=2.4.0';
import {samplePaths,makeProfile} from './elevation.js?v=2.5.0';
import {symbolHTML,chartHTML,panelHTML,sheetHTML} from './panels.js?v=2.5.0';
import {API,flavour,searchBBox,makeRoute,closestPoint,buildProfile,filterRoutes,escapeHTML as e,safeURL,toGPX} from './core.js?v=2.5.0';
import {openCacheDatabase,readCacheRecord,routeFitPadding} from './compat.js?v=2.4.0';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const number=(n,d=0)=>new Intl.NumberFormat('fr-BE',{maximumFractionDigits:d}).format(n);
const km=n=>n===null?'—':number(n/1000,1);
const day=s=>new Date(s).toLocaleDateString('fr-BE');
const PRESETS=[{name:'Genappe',center:[4.449,50.611]},{name:'Namur',center:[4.867,50.466]},{name:'La Roche-en-Ardenne',center:[5.576,50.182]},{name:'Spa',center:[5.866,50.492]}];
const state={center:[4.449,50.611],label:'Genappe',radius:10,activity:'hiking',routes:[],pending:[],selected:null,token:0,loading:false,errors:0,rawCount:0,seed:false,sheetExpanded:false};
const basket=new Map();let variants=[],compositionDeparture=null,activeMode='explore',pickingDeparture=false,currentPositionLayer=null;
let links=null;
let matching=false, matchOptions=[], calculation=0;
let seed=null,controller=null,renderTimer=null,profileRun=0,toastTimer=null,selectedLayer=null,accessMarker=null,profileMarker=null;
let mobile=null,filterFrame=0,filterProfileTimer=0;
let cardsSignature='',mapSignature='',modalScroll=0,modalFocus=null,detailLocked=false;
const compactViewport=matchMedia('(max-width:720px), (max-width:960px) and (max-height:500px)');
const memory=new Map(), profileJobs=new Map();
let storage;try{storage=globalThis.indexedDB;}catch{}
const database=openCacheDatabase(storage);
let legacy;try{legacy=localStorage;}catch{}
const library=createLibrary(storage,legacy);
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
function filters(){return {radius:state.radius,shape:$('#shape').value,length:$('#length').value,ascent:$('#ascent').value,loops:$('#loops').checked,marked:$('#marked').checked,longroutes:$('#longroutes').checked};}
function filtered(){const f=filters(),query=$('#route-query').value.toLocaleLowerCase().trim();let result=filterRoutes(state.routes,{...f,includeUnknownAscent:$('#unknown-ascent').checked});
  result=result.filter(r=>{
    const continuity=$('#continuity').value,network=$('#network').value,surface=$('#surface').value,difficulty=$('#difficulty').value,operator=$('#operator').value;
    if(state.activity==='snowshoe'&&!isWinterRoute(r))return false;
    if(query&&![r.name,r.ref,r.marking].join(' ').toLocaleLowerCase().includes(query))return false;
    if(continuity==='continuous'&&!r.isContinuous||continuity==='broken'&&r.isContinuous)return false;
    const net=r.tags.network||'',group=['lwn','lcn','lhn'].includes(net)||r.group==='LOC'?'local':['rwn','rcn','rhn'].includes(net)||r.group==='REG'?'regional':['nwn','iwn','ncn','icn'].includes(net)||['NAT','INT'].includes(r.group)?'national':'unknown';
    if(network!=='all'&&network!==group)return false;
    if(surface==='known'&&!r.surface||surface==='unknown'&&r.surface)return false;
    if(surface==='hard'&&!['Asphalte','Revêtu','Pavés','Béton'].includes(r.surface))return false;if(surface==='unsealed'&&!['Non revêtu','Gravier','Gravier fin','Terre','Herbe','Stabilisé','Sable','Bois'].includes(r.surface))return false;
    const d=r.tags.sac_scale||r.tags['mtb:scale']||r.tags['piste:difficulty']||'',level=!d?'unknown':['hiking','0','novice','easy'].includes(d)?'easy':['mountain_hiking','1','intermediate'].includes(d)?'moderate':'hard';
    if(difficulty!=='all'&&difficulty!==level)return false;
    if(operator!=='all'&&(r.operator||r.tags.operator||'')!==operator)return false;return true;
  });
  const sort=$('#sort').value;result.sort((a,b)=>sort==='short'?(a.length??Infinity)-(b.length??Infinity):sort==='long'?(b.length??-1)-(a.length??-1):sort==='up'?(a.ascent??Infinity)-(b.ascent??Infinity):a.nearest.distance-b.nearest.distance);return result;
}
function isWinterRoute(r){return (r.tags['piste:type']||'').split(';').some(x=>['hike','snowshoe'].includes(x.trim()));}
function duration(route){if(!route.length)return '—';const speeds={hiking:4500,running:8000,cycling:16000,mtb:11000};const h=route.length/speeds[state.activity]+(route.ascent||0)/(state.activity==='hiking'?600:900);const mins=Math.round(h*60/5)*5;return mins<60?`${mins} min`:`${Math.floor(mins/60)} h${mins%60?' '+String(mins%60).padStart(2,'0'):''}`;}
function symbol(r){return symbolHTML(r);}
function ascentText(r){return r.ascent===null?'—':`≈ ${number(r.ascent)}`;}
function profileSVG(r,small=false){return chartHTML(r,small);}

const map=L.map('map',{zoomControl:false,preferCanvas:true,scrollWheelZoom:true}).setView([state.center[1],state.center[0]],11);
L.control.zoom({position:'topleft'}).addTo(map);
const tile=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(map);
tile.on('tileerror',()=>{$('#map-warning').hidden=false;});tile.on('tileload',()=>{$('#map-warning').hidden=true;});
const routeLayers=L.layerGroup().addTo(map);
const edits=new WeakMap(),arrows=L.layerGroup().addTo(map);
let movingStart=false,pinned=null;
const follow=createFollow({map,leaflet:L,notify:showToast,restore:()=>{
  map.invalidateSize({pan:false});fitSelection();refreshSymbols();$('#follow-start')?.focus({preventScroll:true});
}});
const circle=L.circle([state.center[1],state.center[0]],{radius:state.radius*1000,color:'#4b8260',weight:1.3,dashArray:'6 7',fillColor:'#85b888',fillOpacity:.07,interactive:false}).addTo(map);
const centerMarker=L.marker([state.center[1],state.center[0]],{icon:L.divIcon({className:'',html:'<div class="zone-marker"></div>',iconSize:[16,16],iconAnchor:[8,8]}),interactive:false}).addTo(map);
map.on('click',event=>pickMap(event.latlng));
map.on('contextmenu',event=>pickStart(event.latlng));
map.on('moveend zoomend',drawArrows);
$('#center-zone').addEventListener('click',()=>{if(compactViewport.matches&&state.selected&&selectedLayer)fitSelection();else map.fitBounds(circle.getBounds(),{padding:[35,35],maxZoom:13});});
let resizeFrame;
function fitSelection(){if(follow.active||!selectedLayer?.getBounds().isValid())return;const size=map.getSize();map.fitBounds(selectedLayer.getBounds(),routeFitPadding(compactViewport.matches,compactViewport.matches?size.x:innerWidth,compactViewport.matches?size.y:innerHeight));}
function syncMapSize(){cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{map.invalidateSize({pan:false,debounceMoveend:true});if(compactViewport.matches&&state.selected&&detailLocked)fitSelection();});}
if('ResizeObserver' in window)new ResizeObserver(syncMapSize).observe($('#map'));
if('ResizeObserver' in window)new ResizeObserver(()=>{if(compactViewport.matches&&!$('#detail').hidden)updateSheetHeight();}).observe($('#detail'));
window.addEventListener('resize',syncMapSize,{passive:true});
window.visualViewport?.addEventListener('resize',syncMapSize,{passive:true});
function syncTouchMode(){
  const compact=compactViewport.matches;
  if(!$('#detail').hidden){if(compact)lockDetail();else unlockDetail();}
  map.dragging.enable();
  if(compact)map.scrollWheelZoom.disable();else map.scrollWheelZoom.enable();
  $('#map-hint').innerHTML=compact?(detailLocked?'Parcours sélectionné · carte déplaçable':'Touchez pour choisir · 2 doigts pour déplacer'):'<span class="pin-small"></span>Cliquez où vous voulez partir';
  $('#center-zone').setAttribute('aria-label',detailLocked?'Recentrer le parcours':'Recentrer la zone');
  $('#center-zone').title=detailLocked?'Recentrer le parcours':'Recentrer la zone';
  updateSheetHeight();
  syncMapSize();
}
if(compactViewport.addEventListener)compactViewport.addEventListener('change',syncTouchMode);else compactViewport.addListener(syncTouchMode);
syncTouchMode();
function syncRadiusControl(value=state.radius){
  const radius=Math.max(1,Math.min(50,Math.round(Number(value)||10))),input=$('#radius');
  input.value=radius;input.setAttribute('aria-valuetext',`${radius} kilomètres`);input.style.setProperty('--radius-progress',(radius-1)/49*100+'%');$('#radius-readout').value=`${radius} km`;return radius;
}
function setZone(){syncRadiusControl();circle.setLatLng([state.center[1],state.center[0]]).setRadius(state.radius*1000);centerMarker.setLatLng([state.center[1],state.center[0]]);map.fitBounds(circle.getBounds(),{padding:[35,35],maxZoom:13});}
const byId=id=>document.getElementById(id);
function persist(){
  try{
    const gps=state.label==='votre position',digits=gps?3:5;
    const zone=new URLSearchParams({lat:state.center[1].toFixed(digits),lon:state.center[0].toFixed(digits),place:gps?'la dernière zone':state.label,sport:state.activity,r:state.radius});
    saveSettings(localStorage,byId,zone.toString());
  }catch{}
}
function updateHash(){persist();const p=new URLSearchParams({lat:state.center[1].toFixed(5),lon:state.center[0].toFixed(5),r:state.radius,sport:state.activity,place:state.label});if(state.selected&&!pinned&&/^\d+$/.test(state.selected))p.set('id',state.selected);history.replaceState(history.state,'','#'+p);}
const symbolLayers=L.layerGroup().addTo(map),junctionLayers=L.layerGroup().addTo(map);
function routeByID(id){
  const original=sourceRoute(id);return edits.get(original)||original;
}
function sourceRoute(id){if(pinned&&String(pinned.id)===String(id))return pinned;return state.routes.find(r=>String(r.id)===String(id))||variants.find(r=>String(r.id)===String(id));}
function routeColour(r,i=0){const chosen=[...basket.keys()].indexOf(r.key);if((matching||activeMode==='compose')&&chosen>=0)return PIECE_COLOURS[chosen];return ({red:'#bc343b',blue:'#226fae',green:'#287a54',yellow:'#a27f12',orange:'#c25e21',purple:'#8552a3',white:'#526b64',black:'#333'})[r.tags['osmc:symbol']?.split(':')[0]]||['#287a54','#4a855d','#236457','#6c8c42'][i%4];}
function mapChoice(id){
  if(follow.active)return;
  const route=routeByID(id);if(!route)return;
  if(matching&&state.selected)return;
  if(!matching)return selectRoute(id);
  if(!matchOptions.some(option=>option.key===route.key))return;
  toggleBasket(route);
  if(basket.size>=2)calculateLoops(true);
}
function pickMap(latlng){
  if(follow.active)return;
  if(movingStart)return pickStart(latlng);
  if(pickingDeparture){variants=[];compositionDeparture=[latlng.lng,latlng.lat];pickingDeparture=false;$('#set-departure').classList.remove('active');showToast('Départ choisi. Calculez vos variantes.');renderComposer();if(compactViewport.matches)mobile?.navigate('compose');return;}
  if(matching&&state.selected)return;
  const point=[latlng.lng,latlng.lat],pixel=map.latLngToContainerPoint(latlng),near=(matching?matchOptions:filtered()).map(r=>({r,near:closestPoint(point,r.paths)})).filter(x=>{const p=map.latLngToContainerPoint([x.near.point?.[1]||0,x.near.point?.[0]||0]);return p.distanceTo(pixel)<=14;}).sort((a,b)=>a.near.distance-b.near.distance);
  const box=$('#map-picker');if(!near.length){box.hidden=true;return;}if(near.length===1){box.hidden=true;mapChoice(near[0].r.id);return;}
  box.hidden=false;box.innerHTML=`<div class="picker-heading"><strong>${near.length} parcours ici</strong><button id="close-picker" aria-label="Fermer la liste">×</button></div>${near.slice(0,20).map(x=>`<button data-pick-route="${x.r.id}">${symbol(x.r)}<span>${e(x.r.name||x.r.ref)}<small>${km(x.r.length)} km · ${e(x.r.marking)}</small></span></button>`).join('')}`;
  $('#close-picker').onclick=()=>box.hidden=true;$$('[data-pick-route]').forEach(b=>b.onclick=()=>{box.hidden=true;mapChoice(b.dataset.pickRoute);});
}
function refreshSymbols(){
  symbolLayers.clearLayers();if(follow.active)return;const occupied=[],selected=routeByID(state.selected),list=selected?.pieces?selected.pieces.filter(p=>!p.link&&!p.unknown).map(p=>({...p,paths:[p.points],id:selected.id})):selected?[selected]:matching?matchOptions:activeMode==='compose'?[...basket.values()]:filtered();
  for(const r of list){if(selected&&selected.kind!=='composite'&&r.id!==selected.id)continue;const path=[...r.paths].sort((a,b)=>b.length-a.length)[0];if(!path?.length)continue;const bounds=map.getBounds(),size=map.getSize();
    const visible=path.filter(c=>{
      if(!bounds.contains([c[1],c[0]]))return false;
      const pos=map.latLngToContainerPoint([c[1],c[0]]);
      return pos.x>=15&&pos.x<=size.x-15&&pos.y>=65&&pos.y<=size.y-(matching&&!state.selected?105:28);
    });if(!visible.length)continue;let p,xy;
    for(const t of [.5,.25,.75,.1,.9]){p=visible[Math.floor(visible.length*t)];xy=map.latLngToContainerPoint([p[1],p[0]]);
      if(!occupied.some(q=>Math.abs(q.x-xy.x)<44&&Math.abs(q.y-xy.y)<44))break;xy=null;}
    if(!xy)continue;occupied.push(xy);if(occupied.length>30)break;
    L.marker([p[1],p[0]],{icon:L.divIcon({className:'map-symbol',html:symbol(r),iconSize:[44,44],iconAnchor:[22,22]}),keyboard:true,title:(matching&&!state.selected?'Combiner avec ':'')+r.name}).on('click',event=>movingStart||pickingDeparture?pickMap(event.latlng):mapChoice(r.id)).addTo(symbolLayers);
  }
}
map.on('zoomend moveend',refreshSymbols);
function drawRoutes(list){
  const bar=$('#combine-bar');
  bar.hidden=!matching||!!state.selected;
  if(matching){
    matchOptions=joiningRoutes([...basket.values()],list,links);
    const n=matchOptions.length;
    $('#combine-hint').textContent=!basket.size?'Touchez un premier tracé':basket.size===MAX_ROUTES?'5 parcours sélectionnés':n?`Touchez un tracé en transparence · ${n} possible${n>1?'s':''}`:state.loading?'Recherche des jonctions…':'Aucune jonction trouvée. Élargissez vos filtres.';
    $('#undo-combine').hidden=!basket.size;
    list=state.selected?[]:[...matchOptions,...basket.values()];
  }
  document.body.classList.toggle('matching',!bar.hidden);
  const signature=JSON.stringify([state.token,state.selected,activeMode,matching,[...basket.keys()],...list.map(r=>r.key)]);if(signature===mapSignature)return;mapSignature=signature;routeLayers.clearLayers();
  list.forEach((r,i)=>{const active=String(state.selected)===String(r.id),chosen=basket.has(r.key),muted=!!state.selected&&!active||activeMode==='compose'&&!chosen;
    const style={weight:active||chosen?5:matching?4:3,opacity:matching&&!state.selected?(chosen?1:.5):muted?.16:.8};
    const layer=L.polyline(r.paths.map(p=>p.map(c=>[c[1],c[0]])),{color:routeColour(r,i),...style,bubblingMouseEvents:false}).addTo(routeLayers);layer.on('click',event=>pickMap(event.latlng));layer.bindTooltip(e(r.name||r.ref||'Parcours'),{sticky:true});
    layer.on('mouseover',()=>layer.setStyle({weight:6,opacity:1}));layer.on('mouseout',()=>layer.setStyle(style));
  });if(selectedLayer)selectedLayer.bringToFront?.();refreshSymbols();
}
function render(){
  const list=filtered(),f=filters();
  $('#mobile-zone').textContent=state.label;
  $('#result-title').textContent=`Autour ${state.label==='le point choisi'?'du point choisi':'de '+state.label}`;
  $('#result-subtitle').textContent=`${list.length} parcours ${list.length===1?'affiché':'affichés'} dans un rayon de ${state.radius} km`;
  const signature=JSON.stringify([state.token,state.activity,[...basket.keys()],...list.map(r=>r.key)]);
  if(signature!==cardsSignature){
    cardsSignature=signature;
    $('#route-list').innerHTML=list.map(r=>`<article class="route-card" data-id="${r.id}"><div class="route-card-main">${symbol(r)}<div class="route-copy"><h3><button class="route-open" type="button" aria-label="Voir ${e(r.name||r.ref)}">${e(r.name||r.ref||'Parcours sans nom')}</button></h3><div class="route-context"><span>${e(shapeLabel(r))}</span>${r.ref?`<span>· ${e(r.ref)}</span>`:''}</div></div></div><button class="compose-card" type="button" data-compose="${r.id}" aria-label="${basket.has(r.key)?'Retirer':'Ajouter'} ${e(r.name)} ${basket.has(r.key)?'de':'à'} ma boucle">${basket.has(r.key)?'✓':'+'}</button><button class="save-card" type="button" aria-label="Enregistrer la fiche de ${e(r.name)}" title="Enregistrer la fiche"><svg viewBox="0 0 20 24"><path d="M4 3h12v18l-6-4-6 4z"/></svg></button><div class="route-stats"><span><strong>${km(r.length)} <small>km</small></strong></span><span title="Dénivelé positif estimé"><strong><span data-ascent>${ascentText(r)}</span> <small>m D+</small></strong></span></div><span class="card-chart-slot">${profileSVG(r,true)}</span><div class="route-footer"><span class="mark-tag ${r.marked?'':'unknown'}">${r.kind==='snowshoe'&&!r.tags['osmc:symbol']&&!r.tags.symbol?'Circuit hivernal OSM':r.marked?'Balisage renseigné':'Balisage à vérifier'}</span><span title="Distance à vol d’oiseau jusqu’au tracé">à ${r.nearest.distance<1000?number(r.nearest.distance/1000,1):number(r.nearest.distance/1000,0)} km</span></div></article>`).join('');
  }
  const byID=new Map(list.map(r=>[String(r.id),r]));
  $$('.route-card').forEach(card=>{const r=byID.get(card.dataset.id);if(!r)return;card.classList.toggle('selected',String(r.id)===String(state.selected));const value=ascentText(r);if(card.querySelector('[data-ascent]').textContent!==value)card.querySelector('[data-ascent]').textContent=value;const slot=card.querySelector('.card-chart-slot');if(r.profile&&!slot.hasChildNodes())slot.innerHTML=profileSVG(r,true);});
  $('#mobile-results').textContent=compactViewport.matches&&state.selected?'Retour à la liste':list.length?`Voir les parcours (${list.length})`:'Voir les résultats';
  if(!list.length&&!state.loading){$('#route-list').innerHTML=`<div class="empty"><strong>${f.ascent!=='all'&&state.routes.some(r=>r.profileState==='loading')?'Calcul des dénivelés…':'Aucun parcours avec ces critères'}</strong>${state.routes.length?'Élargissez les filtres ou le rayon. Une absence de données ne signifie pas une absence de sentiers.':'Cliquez ailleurs ou augmentez le rayon. La couverture dépend des itinéraires renseignés dans la source.'}<button type="button" id="empty-reset">Élargir la recherche</button><div class="presets">${PRESETS.map((x,i)=>`<button data-preset="${i}" type="button">${e(x.name)}</button>`).join('')}</div></div>`;}
  else if(!list.length&&state.loading)$('#route-list').innerHTML='<div class="skeleton"></div><div class="skeleton"></div>';
  const count=Number(f.length!=='all')+Number(f.ascent!=='all')+Number(f.loops)+Number(!f.marked)+Number(f.longroutes)+['shape','continuity','network','surface','difficulty','operator'].filter(id=>$('#'+id).value!=='all').length+Number(!$('#unknown-ascent').checked);
  $('#filter-count').hidden=!count;$('#filter-count').textContent=count;
  $('#load-more').hidden=!state.pending.length||state.loading;$('#load-more').textContent=`Charger d’autres parcours (${state.pending.length})`;
  const names=[...new Set(state.routes.map(r=>r.operator||r.tags.operator).filter(Boolean))].sort(),oldOperator=$('#operator').value;
  if(JSON.stringify(names)!==$('#operator').dataset.names){$('#operator').dataset.names=JSON.stringify(names);$('#operator').innerHTML='<option value="all">Tous</option>'+names.map(n=>`<option value="${e(n)}">${e(n)}</option>`).join('');$('#operator').value=names.includes(oldOperator)?oldOperator:'all';}
  $('#route-list').hidden=activeMode==='compose';$('.route-search').hidden=activeMode==='compose';$('#load-more').hidden||=activeMode==='compose';
  drawRoutes(list);
  if(compactViewport.matches)$('#apply-filters').textContent=`Afficher ${list.length} parcours`;
  mobile?.refresh();
}
function scheduleRender(){clearTimeout(renderTimer);renderTimer=setTimeout(render,180);}

async function choosePlace(center,label){
  if(matching)endMatching();
  basket.clear();variants=[];compositionDeparture=null;calculation++;renderComposer();
  $('#place-input').blur();closeDetail();state.center=center;state.label=label;$('#place-results').hidden=true;setZone();updateHash();await discover();}
function refreshLinks(){
  links=linkIndex(state.routes);
  state.routes=state.routes.map(r=>{
    if(r.paths.length<2)return r;
    const updated=bridgeLinear(r,links);
    if(!updated)return r;
    updated.nearest=closestPoint(state.center,updated.paths);
    if(basket.has(r.key))basket.set(r.key,updated);
    cardsSignature=mapSignature='';
    return updated;
  });
}
async function discover(){
  links=null;
  if(basket.size&&[...basket.values()].some(r=>r.kind!==flavour(state.activity))){basket.clear();variants=[];compositionDeparture=null;calculation++;matching=false;renderComposer();}
  controller?.abort();controller=new AbortController();const signal=controller.signal, token=++state.token;profileRun++;
  state.routes=[];state.pending=[];state.loading=true;state.errors=0;state.seed=false;render();status('Recherche des itinéraires dans cette zone…',true);updateHash();
  const kind=flavour(state.activity), useSeed=kind==='hiking'&&seed&&!$('#longroutes').checked&&Date.now()-new Date(seed.retrievedAt).getTime()<7*864e5&&closestPoint(state.center,[[seed.center]]).distance<20&&state.radius<=10;
  if(useSeed){
    state.routes=seed.routes.map(x=>makeRoute(x.summary,x.detail,state.center,kind));state.rawCount=seed.rawCount||state.routes.length;state.seed=true;refreshLinks();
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
      try{const key=`detail:${kind}:${summary.id}`;let data=await cacheGet(key);if(!data){data=await json(`${API[kind]}/details/relation/${summary.id}?locale=fr`,{signal});cachePut(key,data);}if(token!==state.token)return;const route=makeRoute(summary,data,state.center,kind);if(kind!=='snowshoe'||isWinterRoute(route))state.routes.push(route);done++;status(`${state.routes.length} tracés chargés${batch.length?' · recherche en cours…':''}`,true);scheduleRender();}
      catch(error){if(signal.aborted||token!==state.token)return;state.errors++;}
    }
  }
  await Promise.all([worker(),worker(),worker()]);
  if(token!==state.token||signal.aborted)return;
  state.loading=false;refreshLinks();
  const tail=state.rawCount===100?' Limite de 100 résultats : réduisez le rayon pour une vue plus complète.':'';
  status((state.errors?`${state.errors} fiches n’ont pas pu être chargées. `:'')+(state.activity==='snowshoe'?'Circuits hivernaux renseignés dans OpenStreetMap. Enneigement non vérifié.':'Balisage renseigné dans OpenStreetMap, non vérifié sur place.')+tail,false,state.errors>0&&state.routes.length===0);render();enrichProfiles();
  if(state.selected&&!pinned){const r=state.routes.find(x=>String(x.id)===String(state.selected));if(r&&($('#detail').hidden||r.links&&!follow.active))selectRoute(r.id);}
}

async function fetchProfile(route,{fallback=false}={}){
  if((route.triedFallback&&route.profileState!=='loading')||(route.profileState==='loaded'&&!route.profile?.partial))return;
  if(profileJobs.has(route)){await profileJobs.get(route);if(fallback&&(!route.profile||route.profile.partial)&&!route.triedFallback)return fetchProfile(route,{fallback});return;}
  route.profileState='loading';let profile=route.profile;
  const job=(async()=>{try{
    if(route.kind!=='composite'){try{const key='profile:'+route.key;let data=await cacheGet(key);if(!data){data=await json(`${API[route.kind]}/details/relation/${route.id}/way-elevation?simplify=30`,{timeout:18000});cachePut(key,data);}profile=buildProfile(route,data)||profile;}catch{}}
    if(fallback&&(!profile||profile.partial)){
      route.triedFallback=true;const sections=samplePaths(route.paths,90,800),points=sections.flat();
      for(let i=0;i<points.length;i+=100){const batch=points.slice(i,i+100),lat=batch.map(p=>p.point[1].toFixed(5)).join(','),lon=batch.map(p=>p.point[0].toFixed(5)).join(','),key='terrain:'+lat+':'+lon;try{let data=await cacheGet(key);if(!data){data=await json(`https://api.open-meteo.com/v1/elevation?latitude=${lat}&longitude=${lon}`,{timeout:16000});cachePut(key,data);}batch.forEach((p,j)=>{if(Number.isFinite(data.elevation?.[j]))p.elevation=data.elevation[j];});}catch{break;}}
      const alternative=makeProfile(sections,'Copernicus GLO-90 / Open-Meteo · 90 m');if(alternative&&(!profile||alternative.coverage>=profile.coverage))profile=alternative;

    }
    route.profile=profile;route.ascent=profile?.ascent??null;route.descent=profile?.descent??null;route.profileState=profile?'loaded':'unavailable';
  }catch{route.profileState='unavailable';}finally{profileJobs.delete(route);scheduleRender();if(routeByID(state.selected)===route)renderDetail(route);if(activeMode==='compose'&&variants.includes(route))renderComposer();}})();profileJobs.set(route,job);return job;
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
  const toggle=$('#sheet-toggle');if(toggle){toggle.textContent=state.sheetExpanded?'Réduire la fiche':'Détails du parcours';toggle.setAttribute('aria-expanded',String(state.sheetExpanded));}
  if(compactViewport.matches&&!el.hidden){const height=Math.ceil(el.getBoundingClientRect().height);if(document.body.style.getPropertyValue('--sheet-height')!==height+'px'){document.body.style.setProperty('--sheet-height',height+'px');syncMapSize();}}
}
function setSheetExpanded(value){state.sheetExpanded=value;$('#detail').scrollTop=0;updateSheetHeight();syncMapSize();}
function lockDetail(){
  if(detailLocked||!compactViewport.matches)return;
  modalScroll=window.scrollY;modalFocus=document.activeElement;detailLocked=true;
  document.body.style.setProperty('--scroll-lock-top',`${-modalScroll}px`);document.body.classList.add('detail-open');
  $('#detail').setAttribute('role','region');$('#detail').removeAttribute('aria-modal');
  $('#sheet-toggle')?.focus({preventScroll:true});
  $$('.explorer-top,.results-toolbar,#status,#route-list,#load-more,.explorer-bottom,.topbar,.route-search,#compose-panel').forEach(el=>{el.inert=true;el.setAttribute('aria-hidden','true');});
  updateSheetHeight();
}
function unlockDetail(restoreFocus=true){
  if(!detailLocked)return;detailLocked=false;document.body.classList.remove('detail-open');document.body.style.removeProperty('--scroll-lock-top');document.body.style.removeProperty('--sheet-height');
  $$('.explorer-top,.results-toolbar,#status,#route-list,#load-more,.explorer-bottom,.topbar,.route-search,#compose-panel').forEach(el=>{el.inert=false;el.removeAttribute('aria-hidden');});
  $('#detail').removeAttribute('aria-modal');$('#detail').removeAttribute('role');window.scrollTo(0,modalScroll);
  if(restoreFocus&&modalFocus?.isConnected)modalFocus.focus({preventScroll:true});
}
function closeDetail(){follow.stop(false);setStartPicking(false);arrows.clearLayers();pinned=null;mobile?.detailClosed();state.selected=null;state.sheetExpanded=false;$('#detail').hidden=true;if(selectedLayer){map.removeLayer(selectedLayer);selectedLayer=null;}if(accessMarker){map.removeLayer(accessMarker);accessMarker=null;}if(profileMarker){map.removeLayer(profileMarker);profileMarker=null;}junctionLayers.clearLayers();unlockDetail();syncTouchMode();render();updateHash();}
async function selectRoute(id,fit=true){
  follow.stop(false);setStartPicking(false);
  if(pinned&&String(pinned.id)!==String(id))pinned=null;
  const route=routeByID(id);if(!route)return;
  if(linearEligible(route)||route.imported)route.startDistance=geoDistance(state.center,route.paths[0][0]);
  $('#map-picker').hidden=true;
  const opening=$('#detail').hidden||String(state.selected)!==String(route.id);
  if(opening)state.sheetExpanded=false;
  mobile?.detailOpened(route.id);state.selected=route.id;$('#detail').hidden=false;$('#detail').scrollTop=0;renderDetail(route);render();updateHash();
  lockDetail();if(opening)$(compactViewport.matches?'#sheet-toggle':'#close-detail').focus({preventScroll:true});
  if(selectedLayer)map.removeLayer(selectedLayer);if(accessMarker)map.removeLayer(accessMarker);
  selectedLayer=L.featureGroup((route.pieces||route.paths.map(points=>({points,color:routeColour(route)}))).map(p=>L.polyline(p.points.map(c=>[c[1],c[0]]),{color:p.color,weight:6,opacity:1,dashArray:p.unknown?'5 7':p.link?'8 7':null,bubblingMouseEvents:false}).on('click',ev=>{if(movingStart)pickStart(ev.latlng);}))).addTo(map);
  junctionLayers.clearLayers();(route.junctions||[]).forEach((j,i)=>L.marker([j.point[1],j.point[0]],{icon:L.divIcon({className:'junction-marker',html:String(i+1),iconSize:[24,24],iconAnchor:[12,12]}),title:j.name}).bindTooltip(`${i+1} · ${e(j.name)}`).addTo(junctionLayers));
  for(const link of route.links||[]){
    L.polyline(link.path.map(([x,y])=>[y,x]),{color:LINK_COLOR,weight:8,dashArray:'8 7',interactive:false}).addTo(junctionLayers);
  }
  if(linearEligible(route)||route.imported&&!route.geometryAudit.closed){
    const end=route.paths[0][route.linearMode==='both'?(route.paths[0].length-1)/2:route.paths[0].length-1];
    L.marker([end[1],end[0]],{icon:L.divIcon({className:'',html:'<span class="access-marker line-end">A</span>',iconSize:[27,27],iconAnchor:[13,13]})}).addTo(junctionLayers).bindTooltip(route.linearMode==='both'?'Demi-tour':'Arrivée');
  }
  const showStart=route.paths.length===1;
  if(route.nearest.point){const p=showStart?route.paths[0][0]:route.nearest.point;accessMarker=L.marker([p[1],p[0]],{icon:L.divIcon({className:'',html:`<span class="access-marker">${showStart?'D':'A'}</span>`,iconSize:[27,27],iconAnchor:[13,13]})}).addTo(map).bindTooltip(showStart?'Départ du tracé':'Accès au tracé proposé');}
  syncTouchMode();if(fit)fitSelection();drawArrows();
  if(!route.imported)await fetchProfile(route,{fallback:true});
}
function renderDetail(r){
  if(String(state.selected)!==String(r.id))return;const el=$('#detail'),scroll=el.scrollTop,focused=el.contains(document.activeElement)?document.activeElement.id:null;
  el.innerHTML=panelHTML(r,{saved:isFavorite(r),edited:edits.has(sourceRoute(r.id))});
  $('#toggle-favorite').onclick=async()=>{
    const remove=isFavorite(r);
    if(remove&&r.imported&&!confirm('Retirer ce GPX de Mes parcours sur cet appareil ?'))return;
    if(await saveFavorite(r,remove)){renderDetail(r);showToast(remove?'Retiré de Mes parcours.':'Enregistré dans Mes parcours.');}
  };
  $$('[data-line-mode]').forEach(button=>button.onclick=()=>{
    if(modeOf(r)===button.dataset.lineMode)return;
    const updated=linearTrip(r,button.dataset.lineMode,state.center);
    edits.set(sourceRoute(r.id),updated);
    if(isFavorite(r))saveFavorite(updated,false);
    selectRoute(r.id,false);
  });
  $('#estimate-terrain')?.addEventListener('click',async event=>{
    event.currentTarget.disabled=true;event.currentTarget.textContent='Estimation en cours…';
    await fetchProfile(r,{fallback:true});
    if(r.profile&&isFavorite(r)&&routeByID(r.id)===r)await saveFavorite(r,false);
  });
  $('#move-start')?.addEventListener('click',()=>setStartPicking(true));
  $('#reverse-trip')?.addEventListener('click',()=>changeTrip(r,{reverse:true}));
  $('#reset-trip')?.addEventListener('click',()=>changeTrip(r,null));
  $('#follow-start')?.addEventListener('click',()=>{
    setStartPicking(false);$('#gps-status').hidden=true;$('#map-picker').hidden=true;
    if(currentPositionLayer){map.removeLayer(currentPositionLayer);currentPositionLayer=null;}
    follow.start(r);
  });
  const options=variants.filter(v=>!String(v.id).startsWith('saved-')).map(v=>edits.get(v)||v);
  if(options.includes(r)&&options.length>1){
    el.querySelector('.detail-heading').insertAdjacentHTML('afterend',`<div class="variant-tabs" aria-label="Variantes">${options.map(v=>`<button data-option="${v.id}" aria-pressed="${v===r}">${km(v.length)} km</button>`).join('')}</div>`);
    $$('[data-option]').forEach(b=>b.onclick=()=>selectRoute(b.dataset.option));
  }
  el.scrollTop=scroll;updateSheetHeight();if(focused)document.getElementById(focused)?.focus({preventScroll:true});
  $('#sheet-toggle').onclick=()=>setSheetExpanded(!state.sheetExpanded);$('#close-detail').onclick=()=>compactViewport.matches&&mobile?mobile.closeDetail():closeDetail();
  $('#compose-add')?.addEventListener('click',()=>startMatching(r));
  $('#download-sheet').onclick=()=>downloadSheet(r);$('#download-gpx').onclick=()=>exportRoute(r);
  $$('[data-step]').forEach(b=>b.onclick=()=>{const p=r.pieces[Number(b.dataset.step)];map.fitBounds(L.latLngBounds(p.points.map(c=>[c[1],c[0]])),routeFitPadding(compactViewport.matches,innerWidth,innerHeight));L.popup().setLatLng([p.points[0][1],p.points[0][0]]).setContent(`<strong>${e(p.name)}</strong><br>${e(p.marking)}`).openOn(map);});
}
async function exportRoute(r){try{if(!r.imported&&!r.triedFallback&&(!r.profile||r.profile.partial))await fetchProfile(r,{fallback:true});download(toGPX(r),filename(r)+(linearEligible(r)?'-'+({out:'aller',back:'retour',both:'aller-retour'})[modeOf(r)]:'')+'.gpx','application/gpx+xml');showToast('GPX exporté : importez le tracé d’origine dans Komoot.');}catch(error){showToast(error.message);}}
function filename(r){return 'Balise-'+String(r.name||r.id).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9-]+/g,'-').slice(0,85);}
function download(content,name,type){const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
function downloadSheet(r){download(sheetHTML(r),filename(r)+'-roadbook.html','text/html');showToast('Fiche enregistrée, consultable sans connexion.');}

$('#route-list').addEventListener('click',event=>{const card=event.target.closest('.route-card');if(card){const r=state.routes.find(r=>String(r.id)===card.dataset.id);if(event.target.closest('.compose-card')){toggleBasket(r);return;}if(event.target.closest('.save-card'))downloadSheet(r);else selectRoute(r.id);return;}if(event.target.closest('#retry'))discover();if(event.target.closest('#empty-reset')){resetFilters();if(state.radius<50){state.radius=state.radius<15?15:Math.min(50,state.radius*2);$('#radius').value=state.radius;}setZone();discover();}const preset=event.target.closest('[data-preset]');if(preset){const p=PRESETS[Number(preset.dataset.preset)];choosePlace(p.center,p.name);}});
$('#route-list').addEventListener('keydown',event=>{if((event.key==='Enter'||event.key===' ')&&event.target.matches('.route-card')){event.preventDefault();selectRoute(event.target.dataset.id);}});
function toggleFilters(open){$('#filters').hidden=!open;$('#filter-toggle').setAttribute('aria-expanded',String(open));mobile?.filterChanged(open);}
$('#filter-toggle').addEventListener('click',()=>toggleFilters($('#filters').hidden));
$('#apply-filters').addEventListener('click',()=>{toggleFilters(false);if(compactViewport.matches){if(!matching&&mobile?.view!=='compose')mobile?.navigate('list');}else $('.results-toolbar').focus({preventScroll:true});});
document.addEventListener('pointerdown',event=>{if(!compactViewport.matches&&!$('#filters').hidden&&!event.target.closest('#filters,#filter-toggle'))toggleFilters(false);});
function resetFilters(){for(const [name,max] of [['distance',200],['climb',6000]]){for(const suffix of ['lo','min'])$('#'+name+'-'+suffix).value=0;for(const suffix of ['hi','max'])$('#'+name+'-'+suffix).value=max;syncRange(name,max);}
  $('#loops').checked=false;$('#marked').checked=true;$('#longroutes').checked=false;$('#unknown-ascent').checked=true;for(const id of ['shape','continuity','network','surface','difficulty','operator'])$('#'+id).value='all';$('#route-query').value='';}
$('#reset-filters').addEventListener('click',()=>{const reload=$('#longroutes').checked;resetFilters();reload?discover():render();});
for(const id of ['length','ascent','loops','marked','sort'])$('#'+id).addEventListener('change',()=>{render();if(id==='ascent'||id==='sort'&&$('#sort').value==='up')enrichProfiles();});
$('#longroutes').addEventListener('change',()=>discover());
$('#radius').addEventListener('input',()=>{circle.setRadius(syncRadiusControl($('#radius').value)*1000);});
$('#radius').addEventListener('change',()=>{
  const radius=syncRadiusControl($('#radius').value);if(radius===state.radius)return;
  state.radius=radius;closeDetail();setZone();discover();
});
$('#radius').addEventListener('pointercancel',()=>{syncRadiusControl();circle.setRadius(state.radius*1000);});
$('#radius').addEventListener('keydown',event=>{if(event.key==='Escape'){event.stopPropagation();syncRadiusControl();circle.setRadius(state.radius*1000);}});
$$('[data-activity]').forEach(button=>button.addEventListener('click',()=>{const next=button.dataset.activity;if(next===state.activity)return;const old=flavour(state.activity);state.activity=next;$$('[data-activity]').forEach(b=>{b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',b===button);});$('#running-note').hidden=next!=='snowshoe';$('#running-note').textContent='Parcours hivernaux renseignés dans OSM. Enneigement et ouverture à vérifier localement.';closeDetail();if(old===flavour(next)){updateHash();render();}else discover();}));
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
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!document.querySelector('dialog[open]')){
  if(follow.active){follow.stop();return;}
  if(movingStart){setStartPicking(false);return;}if(!$('#filters').hidden){toggleFilters(false);$('#filter-toggle').focus({preventScroll:true});}else if(matching&&!state.selected)endMatching();else closeDetail();}});
$('#mobile-results').addEventListener('click',()=>{if(state.selected)closeDetail();$('.results-toolbar').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});});
$('#back-to-map').addEventListener('click',()=>{$('.map-section').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});syncMapSize();});

async function init(){
  let saved='';
  try{saved=loadSettings(localStorage,byId);}catch{}
  syncRange('distance',200);syncRange('climb',6000);
  try{const p=new URLSearchParams(saved);
    for(const [key,value] of new URLSearchParams(location.hash.slice(1)))p.set(key,value);
    const lat=Number(p.get('lat')),lon=Number(p.get('lon'));if(p.has('lat')&&p.has('lon')&&Math.abs(lat)<85&&Math.abs(lon)<=180){state.center=[lon,lat];state.label=p.get('place')||'le point choisi';}if(p.has('r')&&Number.isInteger(Number(p.get('r')))&&Number(p.get('r'))>=1&&Number(p.get('r'))<=50)state.radius=Number(p.get('r'));if(['hiking','running','cycling','mtb','snowshoe'].includes(p.get('sport')))state.activity=p.get('sport')==='running'?'hiking':p.get('sport');if(/^\d+$/.test(p.get('id')||''))state.selected=p.get('id');}catch{}
  $('#radius').value=state.radius;$$('[data-activity]').forEach(b=>{const active=b.dataset.activity===state.activity;b.classList.toggle('active',active);b.setAttribute('aria-pressed',active);});$('#running-note').hidden=state.activity!=='snowshoe';$('#running-note').textContent='Parcours hivernaux renseignés dans OSM. Enneigement et ouverture à vérifier localement.';
  setZone();
  try{seed=await json('./data/genappe.json',{timeout:6000});if(Date.now()-new Date(seed.retrievedAt).getTime()<7*864e5)for(const x of seed.routes)memory.set(`detail:hiking:${x.summary.id}`,x.detail);}catch{}
  await discover();
  if(!pinned&&state.selected&&$('#detail').hidden){const r=state.routes.find(r=>String(r.id)===String(state.selected));if(r)selectRoute(r.id);else {state.selected=null;updateHash();render();}}
}

function syncRange(name,maximum,changed='lo'){
  const lo=$('#'+name+'-lo'),hi=$('#'+name+'-hi');let a=Number(lo.value),b=Number(hi.value);if(a>b){if(changed==='lo')b=a;else a=b;}lo.value=a;hi.value=b;$('#'+name+'-min').value=a;$('#'+name+'-max').value=b;
  $('#'+name+'-readout').textContent=`${number(a)} – ${number(b)}${b===maximum?' +':''} ${name==='distance'?'km':'m'}`;
  $('#'+(name==='distance'?'length':'ascent')).value=a===0&&b===maximum?'all':`${a}-${b===maximum?99999:b}`;
  lo.parentElement.style.setProperty('--from',a/maximum*100+'%');lo.parentElement.style.setProperty('--to',b/maximum*100+'%');
}
function endMatching(){
  matching=false;pickingDeparture=false;calculation++;
  $('#map-picker').hidden=true;$('#set-departure').classList.remove('active');render();
}
function startMatching(r){
  if(r&&basket.size&&!basket.has(r.key)&&!joiningRoutes([...basket.values()],[r],links).length&&basket.size<MAX_ROUTES){showToast('Aucune jonction avec votre sélection. Retirez-la dans Ma boucle.');return;}
  if(r&&r.kind!==flavour(state.activity)){showToast('Choisissez la même activité dans la recherche pour combiner ce favori.');return;}
  if(r&&!basket.has(r.key)&&basket.size>=MAX_ROUTES){showToast('Retirez un parcours dans Ma boucle pour en ajouter un autre.');return;}
  if(compactViewport.matches)mobile.navigate('map');
  else if(activeMode==='compose')switchMode('explore');
  if(state.selected)closeDetail();
  matching=true;
  if(r&&!basket.has(r.key))toggleBasket(r);else render();
  requestAnimationFrame(()=>{
    map.invalidateSize();
    if(basket.size){
      const bounds=L.latLngBounds([...basket.values()].flatMap(r=>r.paths.flat().map(([x,y])=>[y,x])));
      map.fitBounds(bounds,{paddingTopLeft:[32,70],paddingBottomRight:[32,95],maxZoom:14});
    }
  });
  if(r&&basket.size>=2)calculateLoops(true);
}
function toggleBasket(r){calculation++;if(basket.has(r.key))basket.delete(r.key);else{if(basket.size>=MAX_ROUTES){showToast('Cinq parcours maximum. Retirez un parcours avant d’en ajouter un autre.');return;}basket.set(r.key,r);}variants=[];renderComposer();render();}
function switchMode(mode){if(matching)calculation++;matching=false;pickingDeparture=false;$('#map-picker').hidden=true;$('#set-departure').classList.remove('active');activeMode=mode;closeDetail();$('#compose-panel').hidden=mode!=='compose';$('#mode-explore').classList.toggle('active',mode==='explore');$('#mode-compose').classList.toggle('active',mode==='compose');$('#mode-explore').setAttribute('aria-pressed',mode==='explore');$('#mode-compose').setAttribute('aria-pressed',mode==='compose');$('#set-departure').hidden=mode!=='compose';renderComposer();mapSignature='';render();syncMapSize();}
function setStartPicking(on){
  movingStart=on;$('#start-bar').hidden=!on;
  if(on){$('#gps-status').hidden=true;setSheetExpanded(false);$('#map-picker').hidden=true;}
}
function pickStart(latlng){
  const r=routeByID(state.selected);
  if(!r?.geometryAudit?.closed||linearEligible(r)||follow.active)return;
  const point=[latlng.lng,latlng.lat],hit=locate(r.paths[0],point);
  const px=map.latLngToContainerPoint([hit.point[1],hit.point[0]]);
  if(px.distanceTo(map.latLngToContainerPoint(latlng))>32||hit.gap>250){
    showToast('Touchez plus près du tracé ou zoomez.');return;
  }
  setStartPicking(false);changeTrip(r,{start:point});
}
async function changeTrip(r,options){
  const base=sourceRoute(r.id);
  if(!base)return;
  try{
    if(!options)edits.delete(base);
    else edits.set(base,editTrip(r,options,state.center));
    const updated=routeByID(r.id);
    const saving=isFavorite(r)?saveFavorite(updated,false):true;
    selectRoute(r.id,false);
    const saved=await saving;
    if(saved)showToast(!options?'Tracé rétabli.':options.start?'Départ déplacé sur le tracé.':'Sens du parcours inversé.');
  }catch(err){showToast(err.message);}
}
function drawArrows(){
  arrows.clearLayers();
  const r=routeByID(state.selected);
  if(!r||r.paths.length!==1)return;
  const line=r.paths[0],size=map.getSize();
  let prev=map.latLngToContainerPoint([line[0][1],line[0][0]]),spacing=95;
  const occupied=[];
  for(let i=1;i<line.length&&occupied.length<12;i++){
    const current=map.latLngToContainerPoint([line[i][1],line[i][0]]);
    const a=prev;prev=current;const length=current.distanceTo(a);spacing+=length;
    if(length<2||spacing<140)continue;
    const mid=a.add(current).divideBy(2);
    if(mid.x<14||mid.y<55||mid.x>size.x-14||mid.y>size.y-24||occupied.some(p=>p.distanceTo(mid)<75))continue;
    const angle=Math.atan2(current.y-a.y,current.x-a.x);
    L.marker(map.containerPointToLatLng(mid),{icon:L.divIcon({className:'trip-arrow',iconSize:[18,18],html:`<svg viewBox="0 0 18 18" style="transform:rotate(${angle}rad)"><path d="M6 3l6 6-6 6"/></svg>`}),interactive:false,keyboard:false,zIndexOffset:-500}).addTo(arrows);
    spacing=0;occupied.push(mid);
  }
}
const savedLoops=()=>library.rows().filter(r=>r.kind==='composite'&&!r.imported);
const isFavorite=r=>library.has(r);
async function saveFavorite(r,remove){
  try{
    await library.save(r,remove);
    const base=sourceRoute(r.id);
    if(base&&r.kind==='composite')base.savedID=r.savedID;
    renderComposer();return true;
  }catch{showToast('Stockage local indisponible ou plein. Exportez le GPX pour le conserver.');return false;}
}
const activities={hiking:'Rando / trail',mtb:'VTT',cycling:'Vélo',snowshoe:'Raquettes'};
const dialog=$('#favorites-dialog'),list=$('#favorite-list'),message=$('#import-status');
let importing=null;
function openPersonal(r){
  dialog.close();
  if(matching)endMatching();
  if(state.selected)closeDetail();
  if(compactViewport.matches)mobile.navigate('map');
  if(r.kind==='composite'){r.id='saved-'+r.savedID;r.key=r.id;}
  r.nearest={...r.nearest,distance:geoDistance(state.center,r.nearest.point)};
  pinned=r;selectRoute(r.id);
}
async function loadPersonal(row){
  try{openPersonal(await library.get(entryKey(row)));}
  catch{showToast('Ce parcours est indisponible.');message.textContent='Ce parcours est indisponible.';}
}
function drawLibrary(){
  const rows=library.rows();
  list.innerHTML=rows.map((r,i)=>{
    const name=e(r.name||r.ref||'Parcours'),type=r.imported?'GPX importé':r.kind==='composite'?'Boucle combinée':'Favori · '+activities[r.kind];
    const icon=r.kind==='composite'?'<span class="personal-icon" aria-hidden="true">'+(r.imported?'GPX':'↻')+'</span>':symbol(r);
    return `<div class="personal-row"><button type="button" class="personal-open" data-fav="${i}">${icon}<span><strong>${name}</strong><small>${type} · ${km(r.length)} km${r.imported?' · '+r.coverage+' % identifiés':''}</small></span></button>
      <button type="button" aria-expanded="false" aria-label="Modifier ${name}" data-edit="${i}">•••</button></div>`;
  }).join('')||'<p>Importez un GPX ou touchez le cœur d’une fiche pour garder un parcours ici.</p>';
  list.querySelectorAll('[data-fav]').forEach(b=>b.onclick=()=>loadPersonal(rows[b.dataset.fav]));
  list.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>{
    const expanded=b.getAttribute('aria-expanded')==='true';
    list.querySelector('form')?.remove();
    list.querySelectorAll('[data-edit]').forEach(x=>x.setAttribute('aria-expanded','false'));
    if(expanded)return;
    const row=rows[b.dataset.edit],key=entryKey(row),form=document.createElement('form');
    b.setAttribute('aria-expanded','true');
    form.innerHTML='<input aria-label="Nom du parcours" maxlength="120" required><button type="submit">Renommer</button><button type="button" class="delete-personal">Supprimer</button>';
    b.parentNode.after(form);
    const input=form.querySelector('input'),del=form.querySelector('.delete-personal');
    input.value=row.name||row.ref||'Parcours';
    async function update(remove){
      try{
        const r=await library.get(key);
        if(!remove)r.name=input.value.trim();
        await library.save(r,remove);
        if(pinned&&entryKey(pinned)===key){
          if(!remove){pinned.name=r.name;routeByID(pinned.id).name=r.name;}
          renderDetail(routeByID(pinned.id));
        }
        renderComposer();drawLibrary();message.textContent=remove?'Parcours supprimé.':'Parcours renommé.';
      }catch{message.textContent='Modification impossible sur cet appareil.';}
    }
    form.onsubmit=event=>{event.preventDefault();if(input.value.trim())update(false);};
    del.onclick=()=>{
      if(del.dataset.confirm)return update(true);
      del.dataset.confirm='yes';del.textContent='Confirmer la suppression';
    };
  });
}
async function openFavorites(){
  $('#import-activity').value=flavour(state.activity);
  message.textContent='';dialog.showModal();dialog.scrollTop=0;
  await library.ready;drawLibrary();
}
function busy(value){
  list.hidden=value;$('#import-controls').hidden=value;
  $('#import-now').hidden=!value;
}
async function importFile(file){
  if(!file||importing)return;
  if(file.size>15*1024*1024){message.textContent='Choisissez un GPX de 15 Mo maximum.';return;}
  const kind=$('#import-activity').value;
  const job=importing=new AbortController(),signal=job.signal;
  busy(true);message.textContent='Lecture du GPX…';
  let timer;
  try{
    const track=parseGPX(await file.text(),file.name);
    if(job!==importing)return;
    message.textContent='Recherche des balisages autour du GPX…';
    timer=setTimeout(()=>job.abort(),30000);
    const results=await collectRoutes(track.line,kind,{
      loaded:state.routes,signal,report:(n,total)=>{message.textContent='Vérification des parcours · '+n+' / '+total;},
      get:async(key,url)=>{
        const cached=await cacheGet(key);if(cached)return cached;
        if(signal.aborted)throw Error('Interrompu');
        const data=await json(url,{signal,timeout:8500});cachePut(key,data);return data;
      }
    });
    if(job!==importing)return;
    message.textContent='Préparation du roadbook…';
    await new Promise(resolve=>setTimeout(resolve,0));
    if(job!==importing)return;
    const r=importedRoute(track,kind,results,crypto.randomUUID());
    const saved=await saveFavorite(r,false);
    if(job!==importing)return;
    openPersonal(r);
    if(saved)showToast('GPX enregistré · '+r.marking+(r.partialSearch?' · recherche partielle':''));
  }catch(error){if(job===importing)message.textContent=error.message||'Impossible de lire ce GPX.';}
  finally{clearTimeout(timer);if(job===importing){importing=null;busy(false);}}
}
function setupLibrary(){
  $('#open-favorites').onclick=openFavorites;
  $('#close-favorites').onclick=()=>dialog.close();
  $('#import-choose').onclick=()=>$('#import-file').click();
  $('#import-file').onchange=event=>{
    const file=event.target.files?.[0];event.target.value='';importFile(file);
  };
  $('#import-now').onclick=()=>importing?.abort();
  dialog.onclose=()=>{importing?.abort();importing=null;busy(false);};
  library.ready.then(()=>{
    renderComposer();
    if(state.selected&&routeByID(state.selected))renderDetail(routeByID(state.selected));
  });
}

async function calculateLoops(preview){
  const run=++calculation;
  const report=msg=>{if(preview)showToast(msg);else $('#compose-feedback').textContent=msg;};
  $('#calculate-loops').disabled=true;
  if(!preview)report('Recherche de boucles…');
  await new Promise(done=>setTimeout(done,0));
  if(run!==calculation)return;
  try{
    const result=composeLoops([...basket.values()],compositionDeparture||state.center,{
      links,fixedDeparture:!!compositionDeparture,minDistance:Number($('#distance-min').value)*1000,maxDistance:Number($('#distance-max').value)*1000
    });
    let items=result.variants;
    if(!items.length){
      report(preview&&basket.size<MAX_ROUTES?'Sélection conservée. Ajoutez un tracé pour fermer la boucle.':result.reason);return;
    }
    const ascent=$('#ascent').value;
    if(ascent!=='all'){
      const [lo,hi]=ascent.split('-').map(Number);
      if(preview)report('Vérification du dénivelé…');
      for(const r of items){await fetchProfile(r,{fallback:true});if(run!==calculation)return;}
      items=items.filter(r=>r.ascent===null?$('#unknown-ascent').checked:r.ascent>=lo&&r.ascent<=hi);
      if(!items.length){report('Aucune variante dans cette plage de dénivelé.');return;}
    }
    variants=items;renderComposer();
    if(preview)selectRoute(variants[0].id);
    else $('#compose-feedback').textContent='Choisissez une variante pour voir le tracé et les changements de balisage.';
    for(const r of items){if(run!==calculation)return;if(r.profileState==='idle')await fetchProfile(r,{fallback:true});}
  }catch{report('Calcul impossible. Essayez des circuits plus courts.');}
  finally{if(run===calculation)$('#calculate-loops').disabled=basket.size<2;}
}
function renderComposer(){
  $('#basket-count').textContent=basket.size;const panel=$('#compose-panel');if(!panel)return;const saved=savedLoops();
  panel.innerHTML=`<h2>Composer une boucle</h2><p>Choisissez 2 à 5 parcours. Une jonction commune suffit pour les ajouter.</p><div class="basket-list">${[...basket.values()].map((r,i)=>`<div style="--piece:${PIECE_COLOURS[i]}">${symbol(r)}<strong>${e(r.name||r.ref)}</strong><button type="button" data-remove="${e(r.key)}" aria-label="Retirer ${e(r.name)}">×</button></div>`).join('')||''}</div><p class="fine-print" id="departure-description">${compositionDeparture?`Départ choisi : ${compositionDeparture[1].toFixed(5)}, ${compositionDeparture[0].toFixed(5)}.`:'Départ proposé au plus près du centre de recherche.'} Vous pouvez choisir le départ sur la carte.</p><div class="compose-actions"><button id="combine-map" type="button" ${basket.size>=MAX_ROUTES?'hidden':''}>Choisir sur la carte</button><button id="choose-departure" type="button">Choisir le départ sur la carte</button><button id="calculate-loops" class="primary" type="button" ${basket.size<2?'disabled':''}>Proposer mes boucles</button></div><p id="compose-feedback" role="status"></p><div class="variant-list">${variants.map((r,i)=>`<button type="button" data-variant="${r.id}"><span class="variant-name">${e(r.name)}</span><strong>${km(r.length)} km <span>· ${r.ascent===null?'D+ en attente':number(r.ascent)+' m D+'}</span></strong><small>${r.pieces.length} sections · boucle continue</small><span class="piece-strip">${r.pieces.map(p=>`<i style="background:${p.color};flex:${p.length}"></i>`).join('')}</span></button>`).join('')}</div>${saved.length?`<details class="saved-loops"><summary>Mes boucles enregistrées (${saved.length})</summary>${saved.map((r,i)=>`<div><button data-saved="${i}" type="button">${e(r.name)} · ${km(r.length)} km</button><button data-delete-saved="${i}" type="button" aria-label="Supprimer cette boucle enregistrée">×</button></div>`).join('')}</details>`:''}<p class="fine-print">Liaisons sur les tracés chargés de la même activité, jusqu’à 150 m par raccord. Maximum 3 variantes, calcul limité à 200 km, sans recherche exhaustive. L’intervalle de distance des filtres s’applique aux boucles proposées. Les jonctions utilisent les points des données OSM ; la praticabilité et les restrictions restent à vérifier.</p>`;
  $$('[data-remove]').forEach(b=>b.onclick=()=>toggleBasket(basket.get(b.dataset.remove)));
  $('#combine-map').onclick=()=>startMatching();
  $('#choose-departure').onclick=()=>{if(compactViewport.matches){mobile?.navigate('map');activeMode='compose';$('#set-departure').hidden=false;render();}pickingDeparture=true;$('#set-departure').classList.add('active');showToast('Touchez un point de départ sur la carte.');$('.map-section').scrollIntoView({block:'start'});};
  $('#calculate-loops').onclick=()=>calculateLoops(false);
  $$('[data-variant]').forEach(b=>b.onclick=()=>selectRoute(b.dataset.variant));
  $$('[data-saved]').forEach(b=>b.onclick=()=>loadPersonal(saved[Number(b.dataset.saved)]));
  $$('[data-delete-saved]').forEach(b=>b.onclick=()=>{
    if(!b.dataset.confirm){b.dataset.confirm='yes';b.textContent='Confirmer';return;}
    saveFavorite(saved[Number(b.dataset.deleteSaved)],true);
  });
}
function setupV2(){
  $('#cancel-start').onclick=()=>setStartPicking(false);
  setupLibrary();
  document.addEventListener('change',ev=>{if(ev.target.closest('#filters,#sort'))persist();});
  $('#reset-filters').addEventListener('click',persist);
  $('#stop-combine').onclick=()=>endMatching();
  $('#undo-combine').onclick=()=>{const r=[...basket.values()].at(-1);if(r)toggleBasket(r);};
  $('#mode-explore').onclick=()=>switchMode('explore');$('#mode-compose').onclick=()=>switchMode('compose');
  mobile=createMobileNavigation({compact:compactViewport,onView:view=>switchMode(view==='compose'?'compose':'explore'),onDetail:id=>id?selectRoute(id):closeDetail(),onFilters:toggleFilters,onExpand:setSheetExpanded,isExpanded:()=>state.sheetExpanded});
  $('.brand').addEventListener('click',event=>{if(compactViewport.matches){event.preventDefault();mobile.navigate('map');}});
  $('#search-area').onclick=()=>{const c=map.getCenter();choosePlace([c.lng,c.lat],'le point choisi');};
  $('#set-departure').onclick=()=>{pickingDeparture=true;$('#set-departure').classList.add('active');showToast('Touchez votre départ sur la carte.');};
  $('#gps-position').onclick=()=>{
    const button=$('#gps-position');if(!navigator.geolocation){showToast('La position GPS n’est pas disponible dans ce navigateur.');return;}button.disabled=true;
    navigator.geolocation.getCurrentPosition(p=>{button.disabled=false;if(follow.active)return;const c=[p.coords.latitude,p.coords.longitude];if(currentPositionLayer)map.removeLayer(currentPositionLayer);currentPositionLayer=L.featureGroup([L.circle(c,{radius:Math.max(1,p.coords.accuracy),color:'#176ac6',weight:1,fillOpacity:.08,interactive:false}),L.circleMarker(c,{radius:7,color:'#fff',weight:3,fillColor:'#176ac6',fillOpacity:1})]).addTo(map);if(selectedLayer){const bounds=selectedLayer.getBounds();bounds.extend(c);map.fitBounds(bounds,routeFitPadding(compactViewport.matches,innerWidth,innerHeight));}else map.panTo(c);$('#gps-status').hidden=false;$('#gps-status').textContent=`Position à ${new Date().toLocaleTimeString('fr-BE',{hour:'2-digit',minute:'2-digit'})} · précision ± ${number(p.coords.accuracy)} m. Touchez « Ma position GPS » pour l’actualiser.`;},()=>{button.disabled=false;showToast('Position inaccessible. Autorisez la localisation ou utilisez la carte.');},{timeout:12000,maximumAge:10000,enableHighAccuracy:true});
  };
  for(const [name,max] of [['distance',200],['climb',6000]]){
    for(const suffix of ['lo','hi'])$('#'+name+'-'+suffix).addEventListener('input',()=>{syncRange(name,max,suffix);cancelAnimationFrame(filterFrame);filterFrame=requestAnimationFrame(render);if(name==='climb'){clearTimeout(filterProfileTimer);filterProfileTimer=setTimeout(enrichProfiles,300);}});
    for(const suffix of ['min','max'])$('#'+name+'-'+suffix).addEventListener('change',()=>{const el=$('#'+name+'-'+suffix),value=Math.max(0,Math.min(max,Number(el.value)||0)),side=suffix==='min'?'lo':'hi';$('#'+name+'-'+side).value=value;syncRange(name,max,side);render();updateHash();if(name==='climb')enrichProfiles();});syncRange(name,max);
  }
  for(const id of ['shape','continuity','network','surface','difficulty','operator','unknown-ascent'])$('#'+id).onchange=()=>{render();updateHash();};
  $('#route-query').oninput=()=>{render();updateHash();};renderComposer();
}

setupV2();
init();
