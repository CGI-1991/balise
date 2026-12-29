// Store a compact local snapshot, independent of the current search radius.
// Composite circuits keep their existing storage so earlier saves remain visible.
const KEY='balise-favorites-v1';
const fields=['id','kind','key','ref','name','marking','marked','group','symbol_id','paths','length','originalLength','form','loop','surface','tags','directed','isContinuous','nearest','loadedAt','customStart','reversed','linearMode','links','sourceRoutes'];
const point=p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.abs(p[0])<=180&&Math.abs(p[1])<=85;
export function favorites(store){
  try{
    const rows=JSON.parse(store.getItem(KEY)||'[]');
    if(!Array.isArray(rows))return [];
    return rows.filter(r=>r&&['hiking','mtb','cycling','snowshoe'].includes(r.kind)&&/^\d+$/.test(r.id)&&r.key===r.kind+':'+r.id&&
      r.tags&&r.geometryAudit&&point(r.nearest?.point)&&Array.isArray(r.paths)&&r.paths.length&&r.paths.every(line=>Array.isArray(line)&&line.length>1&&line.every(point)))
      .map(r=>({...r,sourcePaths:r.paths,bases:[],profileState:'idle',ascent:null,descent:null,profile:null}));
  }catch{return [];}
}
export function writeFavorite(store,route,remove=false){
  const rows=favorites(store).filter(r=>r.key!==route.key);
  if(!remove)rows.unshift(route);
  const data=rows.map(r=>{
    const item=Object.fromEntries(fields.map(f=>[f,r[f]]));
    const {paths,...audit}=r.geometryAudit;
    return {...item,geometryAudit:audit};
  });
  store.setItem(KEY,JSON.stringify(data));
}
