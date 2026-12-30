import {PIECE_COLOURS,LINK_COLOR} from './composer.js?v=2.4.1';
import {favorites} from './favorites.js?v=2.4.0';

// IndexedDB is separate from the disposable seven-day map cache. Load only
// the list at startup, and fetch the full geometry when a row is opened.
export const entryKey=r=>r.kind==='composite'?(r.savedID?'saved:'+r.savedID:null):r.key;
export function snapshot(route){
  const {route:raw,bases,sourcePaths,geometryAudit,...r}=route;
  const {paths,...audit}=geometryAudit;
  return {...r,geometryAudit:audit,profileState:r.profile?'loaded':'idle'};
}
export function summaryOf(r){
  const {kind,key,savedID,name,ref,length,activity,imported,reversed,coverage,marking,symbol_id,tags}=r;
  return {kind,key,savedID,name,ref,length,activity,imported,reversed,coverage,marking,symbol_id,tags,updated:Date.now()};
}
function open(factory){
  return new Promise((resolve,reject)=>{
    if(!factory)return reject(Error('Stockage indisponible'));
    const req=factory.open('balise-parcours',1);
    let expired=false;
    const timeout=setTimeout(()=>{expired=true;reject(Error('Stockage indisponible'));},3500);
    req.onupgradeneeded=()=>{
      req.result.createObjectStore('routes');
      req.result.createObjectStore('index');
    };
    req.onerror=()=>{clearTimeout(timeout);reject(req.error);};
    req.onsuccess=()=>{
      clearTimeout(timeout);
      const db=req.result;
      if(expired){db.close();return;}
      db.onversionchange=()=>db.close();resolve(db);
    };
  });
}
function transaction(db,mode,fn){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(['routes','index'],mode);
    let result;
    tx.oncomplete=()=>resolve(result?.result);
    tx.onabort=()=>reject(tx.error||Error('Écriture annulée'));
    try{result=fn(tx.objectStore('routes'),tx.objectStore('index'));}
    catch(error){tx.abort();reject(error);}
  });
}
export function legacyRows(store){
  const rows=favorites(store);
  try{
    const loops=JSON.parse(store.getItem('balise-loops-v2')||'[]');
    if(Array.isArray(loops))for(const r of loops){
      if(r?.kind==='composite'&&r.savedID&&r.geometryAudit&&r.paths?.length===1&&r.paths[0].length>=3&&Array.isArray(r.pieces)){
        const valid=p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.abs(p[0])<=180&&Math.abs(p[1])<=85;
        if(!r.paths[0].every(valid)||!r.pieces.every(p=>p&&Array.isArray(p.points)&&p.points.every(valid)))continue;
        for(const piece of r.pieces)if(![...PIECE_COLOURS,LINK_COLOR].includes(piece.color))piece.color=PIECE_COLOURS[0];
        rows.push(r);
      }
    }
  }catch{}
  return rows;
}
export function createLibrary(factory,legacy){
  const index=new Map(),old=legacyRows(legacy);
  let db,chain=Promise.resolve();
  const ready=(async()=>{
    try{
      db=await open(factory);
      const entries=await transaction(db,'readonly',(_,i)=>i.getAll());
      for(const row of entries)index.set(entryKey(row),row);
      const missing=old.filter(r=>!index.has(entryKey(r)));
      if(missing.length){
        await transaction(db,'readwrite',(routes,meta)=>{
          for(const r of missing){
            const key=entryKey(r);
            routes.add(snapshot(r),key);meta.add(summaryOf(r),key);
          }
        });
        for(const r of missing)index.set(entryKey(r),summaryOf(r));
      }
      // Only clear a legacy collection after every item was copied.
      for(const [key,combo] of [['balise-favorites-v1',false],['balise-loops-v2',true]]){
        try{
          const source=JSON.parse(legacy?.getItem(key)||'[]');
          if(source.length&&source.length===old.filter(r=>(r.kind==='composite')===combo).length&&source.every(r=>index.has(entryKey(r))))legacy.removeItem(key);
        }catch{}
      }
    }catch{
      for(const r of old)if(!index.has(entryKey(r)))index.set(entryKey(r),summaryOf(r));
    }
  })();
  async function get(key){
    await ready;await chain;
    const row=(db&&await transaction(db,'readonly',store=>store.get(key)))||old.find(r=>entryKey(r)===key);
    if(!row||!index.has(key))throw Error('Parcours introuvable.');
    return {...row,sourcePaths:row.paths,bases:[],geometryAudit:{...row.geometryAudit,paths:row.paths}};
  }
  function save(r,remove=false){
    const commit=async()=>{
      await ready;
      if(!db)throw Error('Stockage indisponible.');
      if(r.kind==='composite'&&!r.savedID&&!remove)r.savedID=crypto.randomUUID();
      const key=entryKey(r);
      if(!key)throw Error('Parcours introuvable.');
      const item=summaryOf(r);
      await transaction(db,'readwrite',(store,meta)=>{
        if(remove){store.delete(key);meta.delete(key);}
        else {store.put(snapshot(r),key);meta.put(item,key);}
      });
      if(remove)index.delete(key);else index.set(key,item);
    };
    const pending=chain.then(commit);chain=pending.catch(()=>{});return pending;
  }
  return {ready,get,save,has:r=>index.has(entryKey(r)),rows:()=>[...index.values()].sort((a,b)=>b.updated-a.updated)};
}
