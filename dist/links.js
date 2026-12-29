import {distance} from './geometry.js?v=2.4.0';

export const LINK_LIMIT=150;
export const nodeKey=p=>p[0].toFixed(7)+','+p[1].toFixed(7);
const cache=new WeakMap();
export function footprint(route){
  if(cache.has(route))return cache.get(route);
  const nodes=new Set(),ends=new Set();
  for(const path of route.sourcePaths||route.paths){
    for(const p of path)nodes.add(nodeKey(p));
    if(path.length>1&&nodeKey(path[0])!==nodeKey(path.at(-1))){
      ends.add(nodeKey(path[0]));ends.add(nodeKey(path.at(-1)));
    }
  }
  const value={nodes,ends};cache.set(route,value);return value;
}
export function overlaps(a,b){
  if(a.size>b.size)return overlaps(b,a);
  for(const v of a)if(b.has(v))return true;
  return false;
}
export function isLinear(r){
  return r.form?.shape==='linear'||!!r.linearMode||(!r.loop&&r.form?.shape!=='incomplete'&&r.paths.length===1&&footprint(r).ends.size===2);
}
function usable(r){
  if(r.directed||r.geometryAudit?.invalid||r.tags?.state==='proposed'||r.tags?.state==='abandoned')return false;
  const mode=['hiking','snowshoe'].includes(r.kind)?'foot':'bicycle';
  const restricted=t=>['no','private','customers'].includes(t?.[mode]??t?.access);
  return !restricted(r.tags)&&!r.bases?.some(b=>restricted(b.tags));
}
// Walk along an actual third route, starting at an exact end node of an
// open route. No spatial snapping across a stream, bridge or parallel road.
export function linkIndex(routes){
  const paths=new Map(),memo=new Map();
  for(const r of routes)if(usable(r))paths.set(r.key,{r,nodes:footprint(r).nodes});
  function nearby(key,kind){
    const id=kind+'|'+key;
    if(memo.has(id))return memo.get(id);
    const found=[];
    for(const {r,nodes} of paths.values()){
      if(r.kind!==kind||!nodes.has(key))continue;
      for(const path of r.sourcePaths||r.paths){
        const n=path.length-1;
        if(n<1)continue;
        const closed=nodeKey(path[0])===nodeKey(path[n]);
        for(let i=0;i<=(closed?n-1:n);i++){
          if(nodeKey(path[i])!==key)continue;
          for(const dir of [-1,1]){
            let j=i,d=0;const points=[path[i]];
            for(let step=0;step<Math.min(n,256);step++){
              let k=j+dir;
              if(!closed&&(k<0||k>n))break;
              if(closed)k=(k+n)%n;
              d+=distance(path[j],path[k]);if(d>LINK_LIMIT)break;
              points.push(path[k]);j=k;
            }
            if(points.length>1)found.push({r,points});
          }
        }
      }
    }
    memo.set(id,found);return found;
  }
  return {between(a,b,excluded=new Set([a.key,b.key]),endsOnly=false){
    if(a.kind!==b.kind||a.directed||b.directed)return [];
    const best=new Map();
    function scan(from,to){
      const src=footprint(from),dest=footprint(to);
      for(const key of src.ends){
        if(dest.nodes.has(key))continue;
        for(const {r,points} of nearby(key,from.kind)){
          if(excluded.has(r.key))continue;
          let length=0;
          for(let j=1;j<points.length;j++){
            const id=nodeKey(points[j]);length+=distance(points[j-1],points[j]);
            if(src.nodes.has(id))break;
            if(!dest.nodes.has(id))continue;
            if(!endsOnly||dest.ends.has(id)){
              const sig=[key,id].sort().join('|');
              if(length>.1&&length<(best.get(sig)?.length??Infinity))best.set(sig,{route:r,path:points.slice(0,j+1),length});
            }
            break;
          }
        }
      }
    }
    scan(a,b);scan(b,a);
    return [...best.values()].sort((a,b)=>a.length-b.length);
  }};
}
