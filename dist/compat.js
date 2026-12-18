// Storage can remain blocked in a private tab or while another tab upgrades it.
// Exploration must remain usable without persistent browser storage.
export function openCacheDatabase(factory, timeout=1200) {
  return new Promise(resolve=>{
    let settled=false, request;
    const finish=db=>{if(settled){db?.close?.();return;}settled=true;clearTimeout(timer);resolve(db);};
    const timer=setTimeout(()=>finish(null),timeout);
    try{
      if(!factory){finish(null);return;}
      request=factory.open('balise-data',1);
      request.onupgradeneeded=()=>{try{if(!request.result.objectStoreNames.contains('cache'))request.result.createObjectStore('cache');}catch{finish(null);}};
      request.onsuccess=()=>finish(request.result);
      request.onerror=()=>finish(null);
      request.onblocked=()=>finish(null);
    }catch{finish(null);}
  });
}
export function readCacheRecord(db,key,timeout=1200){
  return new Promise(resolve=>{
    let settled=false;const finish=value=>{if(settled)return;settled=true;clearTimeout(timer);resolve(value);};
    const timer=setTimeout(()=>finish(null),timeout);
    try{if(!db){finish(null);return;}const r=db.transaction('cache').objectStore('cache').get(key);r.onsuccess=()=>finish(r.result||null);r.onerror=()=>finish(null);}catch{finish(null);}
  });
}
export function routeFitPadding(compact,width,height){
  return compact
    ?{paddingTopLeft:[22,24],paddingBottomRight:[22,Math.min(90,height*.2)],maxZoom:14}
    :{paddingTopLeft:[25,45],paddingBottomRight:[Math.min(450,width/2),30],maxZoom:14};
}
