import {progress,watchTrip} from './outing.js?v=2.3.0';

const metric=m=>m>=1000?(m/1000).toLocaleString('fr-BE',{maximumFractionDigits:1})+' km':Math.round(m)+' m';
export function createFollow({map,leaflet:L,notify,restore}){
  const $=s=>document.querySelector(s),bar=$('#follow-bar'),status=$('#follow-status'),hint=$('#follow-hint');
  let session=null;
  const center=()=>{
    if(!session?.fix)return;
    session.follow=true;
    map.setView(session.fix.latLng,Math.max(map.getZoom(),16),{animate:false});
    $('#follow-center').hidden=true;
  };
  function clearFix(s){
    if(s.layer)map.removeLayer(s.layer);
    s.layer=null;s.fix=null;clearTimeout(s.expiry);
    $('#follow-center').hidden=true;
  }
  function stop(refit=true){
    if(!session)return;
    const s=session;session=null;s.cancel?.();clearFix(s);
    bar.hidden=true;document.body.classList.remove('guiding');
    if(refit)restore();
  }
  function subscribe(s){
    if(document.hidden||s.cancel)return;
    status.textContent='Recherche du signal GPS…';
    hint.textContent='Gardez Balise ouverte pendant la sortie.';
    const error=code=>{
      if(session!==s)return;
      if(code===1){stop();notify('Localisation refusée. Autorisez Balise à accéder à votre position.');return;}
      clearFix(s);s.previous=null;
      status.textContent='Signal GPS indisponible';
      hint.textContent='En attente d’une nouvelle position…';
    };
    s.cancel=watchTrip(navigator.geolocation,fix=>{
      if(session!==s||document.hidden||fix.time<(s.fix?.time??0))return;
      const age=Math.max(0,Date.now()-fix.time);
      if(age>=30000){error(3);return;}
      const latLng=[fix.point[1],fix.point[0]],first=!s.fix;
      s.fix={...fix,latLng};
      if(!s.layer){
        s.circle=L.circle(latLng,{radius:Math.max(1,fix.accuracy),color:'#176ac6',weight:1,fillOpacity:.11,interactive:false});
        s.dot=L.marker(latLng,{icon:L.divIcon({className:'live-dot',iconSize:[20,20]}),interactive:false,keyboard:false,zIndexOffset:2000});
        s.layer=L.featureGroup([s.circle,s.dot]).addTo(map);
      }else{
        s.dot.setLatLng(latLng);s.circle.setLatLng(latLng).setRadius(Math.max(1,fix.accuracy));
      }
      if(s.follow){if(first)center();else map.panTo(latLng,{animate:false});}
      else $('#follow-center').hidden=false;
      const match=progress(s.route,fix,s.previous);
      if(match.at!==null)s.previous=match.at;
      else if(match.gap>60||fix.accuracy>45)s.previous=null;
      const accuracy='GPS ± '+metric(fix.accuracy);
      status.textContent=fix.accuracy>45?'Position imprécise':match.gap>Math.max(30,fix.accuracy*1.5)?
        'À '+metric(match.gap)+' du tracé':match.remaining!==null?'Reste ≈ '+metric(match.remaining):'Près du tracé';
      hint.textContent=accuracy+(match.next?' · '+match.next.name+' dans '+metric(match.next.distance):' · '+(s.route.name||s.route.ref||'Parcours'));
      clearTimeout(s.expiry);s.expiry=setTimeout(()=>error(3),30000-age);
    },error);
  }
  function start(route){
    if(!navigator.geolocation){notify('Localisation indisponible dans ce navigateur.');return;}
    stop(false);
    session={route,follow:true,previous:null};
    document.body.classList.add('guiding');bar.hidden=false;
    $('#follow-center').hidden=true;$('#follow-stop').focus({preventScroll:true});
    map.invalidateSize({pan:false});map.fitBounds(L.latLngBounds(route.paths[0].map(([x,y])=>[y,x])),{paddingTopLeft:[32,64],paddingBottomRight:[32,130],maxZoom:16,animate:false});
    subscribe(session);
  }
  map.on('dragstart',()=>{if(session){session.follow=false;$('#follow-center').hidden=!session.fix;}});
  $('#follow-center').onclick=center;$('#follow-stop').onclick=()=>stop();
  document.addEventListener('visibilitychange',()=>{
    if(!session)return;
    if(document.hidden){
      session.cancel?.();session.cancel=null;clearFix(session);
      status.textContent='Suivi en pause';hint.textContent='';
    }else subscribe(session);
  });
  window.addEventListener('pagehide',()=>stop());
  return {start,stop,get active(){return !!session;}};
}
