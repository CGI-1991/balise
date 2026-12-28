import {networkOf,compactNetwork,shortestPath,distance,pathLength} from './geometry.js?v=2.2.0';
export const PIECE_COLOURS=['#146cb2','#d36a17','#8a43a2'];
const reversePart=p=>({...p,a:p.b,b:p.a});
function oriented(edge,from){return edge.a===from?edge.parts:edge.parts.toReversed().map(reversePart);}
function routePieces(parts,routes){
  const pieces=[];let total=0,previous;
  parts.forEach((p,index)=>{
    let owner=p.owners.includes(previous)?previous:p.owners.find(id=>{const next=parts.slice(index).find(x=>x.owners.length===1);return next?.owners[0]===id;})||p.owners[0];
    const r=routes.find(x=>x.key===owner),last=pieces.at(-1);
    if(last?.key===owner){last.points.push(p.b);last.length+=p.length;last.end=total+p.length;}
    else pieces.push({key:owner,name:r.name||r.ref||'Parcours',marking:r.marking,tags:r.tags,symbol_id:r.symbol_id,kind:r.kind,color:PIECE_COLOURS[routes.indexOf(r)]||PIECE_COLOURS[0],points:[p.a,p.b],start:total,end:total+p.length,length:p.length});
    total+=p.length;previous=owner;
  });return pieces;
}
export function composeLoops(routes,departure,{minDistance=0,maxDistance=100000,limit=3}={}){
  if(routes.length<2||routes.length>3)return {variants:[],reason:'Sélectionnez deux ou trois parcours.'};
  if(routes.some(r=>r.directed))return {variants:[],reason:'Sens de circulation imposé sur ce parcours.'};
  const network=networkOf(routes.map(r=>({key:r.key,paths:r.sourcePaths||r.paths})));
  if(network.edges.length>60000)return {variants:[],reason:'Sélection trop grande : choisissez des circuits plus courts.'};
  // Sharing an actual source edge is required; crossing polylines alone is insufficient.
  if(!network.edges.some(e=>e.owners.size>1&&e.length>.2))return {variants:[],reason:'Ces parcours ne partagent aucun tronçon dans les données. Aucun raccord à vol d’oiseau ne sera ajouté.'};
  let root;for(const n of network.nodes.values())if(n.edges.length&&(!root||distance(departure,n.point)<distance(departure,root.point)))root=n;
  if(!root)return {variants:[],reason:'Tracés vides.'};
  const g=compactNetwork(network,root.id),ids=[...g.nodes.keys()],rank=new Map(ids.map((id,i)=>[id,i])),cycles=[],seen=new Set();let visits=0;
  function add(walk){const signature=walk.map(x=>x.edge).sort((a,b)=>a-b).join(',');if(seen.has(signature))return;seen.add(signature);
    const parts=walk.flatMap(x=>oriented(g.edges[x.edge],x.from)),union=new Set(parts.flatMap(p=>p.owners));let intersection=new Set(parts[0]?.owners||[]);for(const p of parts)intersection=new Set([...intersection].filter(x=>p.owners.includes(x)));
    if(union.size<routes.length||intersection.size)return;cycles.push({walk,parts,length:parts.reduce((s,p)=>s+p.length,0)});
  }
  function visit(start,current,walk,usedNodes,usedEdges,length){
    if(++visits>7000||cycles.length>=180||walk.length>80)return;
    for(const eid of g.nodes.get(current).edges){if(usedEdges.has(eid))continue;const edge=g.edges[eid],to=edge.a===current?edge.b:edge.a;if(length+edge.length>maxDistance)continue;const step={edge:eid,from:current,to};
      if(to===start){add([...walk,step]);continue;}if(usedNodes.has(to)||rank.get(to)<rank.get(start))continue;
      usedNodes.add(to);usedEdges.add(eid);visit(start,to,[...walk,step],usedNodes,usedEdges,length+edge.length);usedEdges.delete(eid);usedNodes.delete(to);
    }
  }
  for(const start of ids){visit(start,start,[],new Set([start]),new Set(),0);if(visits>7000)break;}
  // Also inspect short elementary cycles when the junction network is very dense.
  for(const edge of g.edges.slice(0,120)){const path=shortestPath(g,edge.b,edge.a,edge.id);if(path)add([{edge:edge.id,from:edge.a,to:edge.b},...path]);}
  const candidates=[];
  for(const cycle of cycles){let access=null,index=0;
    for(let i=0;i<cycle.walk.length;i++){const path=shortestPath(g,root.id,cycle.walk[i].from);if(path===null)continue;const length=path.reduce((s,x)=>s+g.edges[x.edge].length,0);if(!access||length<access.length){access={path,length};index=i;}}
    if(!access)continue;const walk=[...cycle.walk.slice(index),...cycle.walk.slice(0,index)],connector=access.path.flatMap(x=>oriented(g.edges[x.edge],x.from));
    const parts=[...connector,...walk.flatMap(x=>oriented(g.edges[x.edge],x.from)),...connector.toReversed().map(reversePart)];
    const length=parts.reduce((s,p)=>s+p.length,0);if(length<Math.max(100,minDistance)||length>maxDistance)continue;
    const pieces=routePieces(parts,routes),path=[parts[0].a,...parts.map(p=>p.b)];
    if(new Set(pieces.map(p=>p.key)).size!==routes.length)continue;
    // Consecutive points always come from a source edge, including the return connector.
    if(distance(path[0],path.at(-1))>.5)continue;
    candidates.push({pieces,path,length,connectorLength:access.length,signature:cycle.walk.map(x=>x.edge).sort((a,b)=>a-b).join(',')});
  }
  candidates.sort((a,b)=>a.length-b.length);const chosen=[];
  for(const i of [0,Math.floor((candidates.length-1)/2),candidates.length-1]){const c=candidates[i];if(c&&!chosen.some(x=>x.signature===c.signature))chosen.push(c);}
  const variants=chosen.slice(0,limit).map((c,i)=>({id:`combo-${i+1}`,key:`combo:${i+1}`,kind:'composite',name:`Boucle combinée ${i+1}`,ref:'',tags:{roundtrip:'yes'},group:'LOC',paths:[c.path],pieces:c.pieces,length:c.length,originalLength:null,loop:true,inferredLoop:false,isContinuous:true,marked:routes.every(r=>r.marked),marking:'Balisages combinés',bases:[],ascent:null,descent:null,profile:null,profileState:'idle',loadedAt:new Date().toISOString(),nearest:{point:root.point,distance:distance(root.point,departure)},connectorLength:c.connectorLength,sourceRoutes:routes.map(r=>({key:r.key,id:r.id,kind:r.kind,name:r.name})),geometryAudit:{continuous:true,closed:true,components:1,branched:false},junctions:c.pieces.map((p,j)=>({point:p.points[0],distance:p.start,name:j?`Suivre ${p.name}`:'Départ',marking:p.marking,color:p.color}))}));
  return {variants,reason:variants.length?'':'Aucune boucle mêlant ces balisages trouvée dans la limite de calcul. Essayez d’autres parcours ou augmentez la distance maximale.',limited:visits>7000};
}

// Both preview and generation work from original vertices, even when the
// chosen start splits a shared edge in only one of the displayed paths.
const edgeCache=new WeakMap();
function segmentKeys(route){
  if(!edgeCache.has(route)){
    const keys=new Set();
    for(const line of route.sourcePaths||route.paths){
      let prev;
      for(let i=0;i<line.length;i++){
        const key=line[i].slice(0,2).map(n=>n.toFixed(7)).join(',');
        if(i&&distance(line[i-1],line[i])>.2)keys.add(prev<key?prev+'|'+key:key+'|'+prev);
        prev=key;
      }
    }
    edgeCache.set(route,keys);
  }
  return edgeCache.get(route);
}
export function joiningRoutes(selection,routes){
  if(selection.length>=3||selection.some(r=>r.directed))return [];
  const selected=new Set(selection.map(r=>r.key)),edges=new Set();
  for(const r of selection)for(const edge of segmentKeys(r))edges.add(edge);
  return routes.filter(r=>{
    if(selected.has(r.key)||r.directed||!r.paths.length)return false;
    if(!selection.length)return true;
    if(r.kind!==selection[0].kind)return false;
    for(const key of segmentKeys(r))if(edges.has(key))return true;
    return false;
  });
}
