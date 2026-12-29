import {nodeKey,footprint,overlaps,isLinear} from './links.js?v=2.4.0';
import {networkOf,compactNetwork,shortestPath,distance,repairPaths} from './geometry.js?v=2.4.0';
export const MAX_ROUTES=5;
export const PIECE_COLOURS=['#146cb2','#d36a17','#8a43a2','#128062','#bf3256'];
export const LINK_COLOR='#515765';
const reversePart=p=>({...p,a:p.b,b:p.a});
function oriented(edge,from){return edge.a===from?edge.parts:edge.parts.toReversed().map(reversePart);}
function routePieces(parts,routes){
  const pieces=[];let total=0,previous;
  const future=new Array(parts.length);
  for(let i=parts.length-1;i>=0;i--)future[i]=parts[i].owners.length===1?parts[i].owners[0]:future[i+1];
  parts.forEach((p,index)=>{
    const owner=p.owners.includes(previous)?previous:p.owners.includes(future[index])?future[index]:p.owners[0];
    const r=routes.find(x=>x.key===owner),last=pieces.at(-1);
    if(last?.key===owner){last.points.push(p.b);last.length+=p.length;last.end=total+p.length;}
    else pieces.push({key:owner,name:r.name||r.ref||'Parcours',ref:r.ref||r.tags?.ref,marking:r.marking,tags:r.tags,symbol_id:r.symbol_id,kind:r.kind,color:r.link?LINK_COLOR:PIECE_COLOURS[routes.indexOf(r)],link:!!r.link,points:[p.a,p.b],start:total,end:total+p.length,length:p.length});
    total+=p.length;previous=owner;
  });return pieces;
}
export function composeLoops(routes,departure,{minDistance=0,maxDistance=100000,limit=3,links=null,fixedDeparture=false}={}){
  if(routes.length<2||routes.length>MAX_ROUTES)return {variants:[],reason:'Sélectionnez de deux à cinq parcours.'};
  if(routes.some(r=>r.directed))return {variants:[],reason:'Sens de circulation imposé sur ce parcours.'};
  const keys=new Set(routes.map(r=>r.key));
  if(keys.size!==routes.length||routes.some(r=>r.kind!==routes[0].kind||!r.paths.length))return {variants:[],reason:'Choisissez des tracés distincts de la même activité.'};
  const extras=[];
  // A previously repaired route may already borrow a short connection.
  // Keep the link separate so its colour, attribution and limits survive composition.
  const inputs=routes.map(r=>{
    const paths=r.sourcePaths||r.paths;
    if(!r.links?.length)return {key:r.key,paths};
    const borrowed=new Set();
    for(const link of r.links){
      const key='link-'+extras.length;
      extras.push({...link,key,kind:r.kind,link:true,tags:{},marking:'Liaison cartographiée',name:'Liaison · '+(link.name||'chemin cartographié'),sourcePaths:[link.path]});
      for(let i=1;i<link.path.length;i++)borrowed.add([nodeKey(link.path[i-1]),nodeKey(link.path[i])].sort().join('|'));
    }
    const own=[];
    for(const path of paths){
      let part=[path[0]];
      for(let i=1;i<path.length;i++){
        if(borrowed.has([nodeKey(path[i-1]),nodeKey(path[i])].sort().join('|'))){
          if(part.length>1)own.push(part);
          part=[];
        }
        part.push(path[i]);
      }
      if(part.length>1)own.push(part);
    }
    return {key:r.key,paths:own};
  });
  if(links){
    for(let i=0;i<routes.length;i++)for(let j=i+1;j<routes.length;j++){
      const a=routes[i],b=routes[j];
      if(!isLinear(a)&&!isLinear(b))continue;
      for(const {route,path} of links.between(a,b,keys).slice(0,2)){
        extras.push({...route,sourcePaths:[path],key:'link-'+extras.length,link:true,name:'Liaison · '+(route.name||route.ref||'chemin cartographié')});
      }
    }
  }
  const sources=[...routes,...extras];
  for(const r of extras)inputs.push({key:r.key,paths:r.sourcePaths});
  const network=networkOf(inputs);
  if(network.edges.length>60000)return {variants:[],reason:'Sélection trop grande. Choisissez des circuits plus courts.'};
  if(network.invalid)return {variants:[],reason:'Coordonnées invalides dans la sélection.'};
  let root;for(const n of network.nodes.values())if(n.edges.length&&(!root||distance(departure,n.point)<distance(departure,root.point)))root=n;
  if(!root)return {variants:[],reason:'Tracés vides.'};
  const linear=routes.filter(isLinear),required=routes.filter(r=>!linear.includes(r));
  const g=compactNetwork(network,root.id),ids=[...g.nodes.keys()],rank=new Map(ids.map((id,i)=>[id,i])),cycles=[],seen=new Set();let visits=0;
  function add(walk){const signature=walk.map(x=>x.edge).sort((a,b)=>a-b).join(',');if(seen.has(signature))return;seen.add(signature);
    const union=new Set();let intersection;
    for(const step of walk)for(const p of g.edges[step.edge].parts){
      for(const owner of p.owners)union.add(owner);
      if(!intersection)intersection=new Set(p.owners);
      else for(const k of intersection)if(!p.owners.includes(k))intersection.delete(k);
    }
    if(required.some(r=>!union.has(r.key)))return;
    if(!linear.length&&intersection.size)return;
    if(!required.length&&intersection.size&&!walk.some(s=>g.edges[s.edge].parts.some(p=>p.owners.some(k=>String(k).startsWith('link-')))))return;
    cycles.push({walk});
  }
  function visit(start,current,walk,usedNodes,usedEdges,length){
    if(++visits>14000||cycles.length>=180||walk.length>100)return;
    for(const eid of g.nodes.get(current).edges){if(usedEdges.has(eid))continue;const edge=g.edges[eid],to=edge.a===current?edge.b:edge.a;if(length+edge.length>maxDistance)continue;const step={edge:eid,from:current,to};
      if(to===start){add([...walk,step]);continue;}if(usedNodes.has(to)||rank.get(to)<rank.get(start))continue;
      usedNodes.add(to);usedEdges.add(eid);visit(start,to,[...walk,step],usedNodes,usedEdges,length+edge.length);usedEdges.delete(eid);usedNodes.delete(to);
    }
  }
  for(const start of ids){visit(start,start,[],new Set([start]),new Set(),0);if(visits>14000)break;}
  // Also inspect short elementary cycles when the junction network is very dense.
  for(const edge of g.edges.slice(0,120)){const path=shortestPath(g,edge.b,edge.a,edge.id);if(path)add([{edge:edge.id,from:edge.a,to:edge.b},...path]);}
  const candidates=[],accessMemo=new Map();
  function addCandidate(parts,connectorLength,signature){
    const length=parts.reduce((s,p)=>s+p.length,0);
    if(length<Math.max(100,minDistance)||length>maxDistance)return;
    const pieces=routePieces(parts,sources);
    const used=new Set(pieces.map(p=>p.key));
    if(routes.some(r=>!used.has(r.key)))return;
    if(parts.some((p,i)=>i&&distance(parts[i-1].b,p.a)>.05))return;
    const path=[parts[0].a,...parts.map(p=>p.b)];
    if(distance(path[0],path.at(-1))>.05)return;
    const included=extras.filter(r=>used.has(r.key));
    const linkLength=pieces.filter(p=>p.link).reduce((s,p)=>s+p.length,0);
    if(linkLength>500||linkLength>length*.2)return;
    candidates.push({pieces,path,length,connectorLength,signature,linkLength,included});
  }
  function fromStart(start){
    accessMemo.clear();
    for(const cycle of cycles){
      let access=null,index=0;
      for(let i=0;i<cycle.walk.length;i++){
        const target=cycle.walk[i].from;
        if(!accessMemo.has(target))accessMemo.set(target,shortestPath(g,start,target));
        const path=accessMemo.get(target);if(!path)continue;
        const length=path.reduce((s,x)=>s+g.edges[x.edge].length,0);
        if(!access||length<access.length){access={path,length};index=i;}
      }
      if(!access)continue;
      const walk=[...cycle.walk.slice(index),...cycle.walk.slice(0,index)];
      const connector=access.path.flatMap(x=>oriented(g.edges[x.edge],x.from));
      const parts=[...connector,...walk.flatMap(x=>oriented(g.edges[x.edge],x.from)),...connector.toReversed().map(reversePart)];
      addCandidate(parts,access.length,start+':'+cycle.walk.map(x=>x.edge).sort((a,b)=>a-b).join(','));
    }
  }
  fromStart(root.id);
  // A line can be the approach to a genuine circuit. If the nearest point
  // is already on that circuit, try a departure on the connecting line.
  if(!candidates.length&&linear.length&&!fixedDeparture){
    const starts=linear.flatMap(r=>[...footprint(r).ends]).filter(id=>id!==root.id&&g.nodes.has(id));
    starts.sort((a,b)=>distance(g.nodes.get(a).point,departure)-distance(g.nodes.get(b).point,departure));
    for(const id of starts.slice(0,10)){fromStart(id);if(candidates.length)break;}
  }
  // Several loops meeting at single junctions may require revisiting a
  // junction. Try the entire connected network if no simple cycle suffices.
  if(!candidates.length&&network.edges.length>=network.nodes.size&&network.edges.length<=20000){
    const audit=repairPaths(inputs.flatMap(r=>r.paths),{circuit:true});
    if(audit.closed&&audit.length<=maxDistance){
      const line=audit.paths[0],i=line.findIndex(p=>nodeKey(p)===root.id);
      if(i>=0){
        const path=[...line.slice(i,-1),...line.slice(0,i+1)],parts=[];
        for(let j=1;j<path.length;j++){
          const a=path[j-1],b=path[j],from=nodeKey(a),to=nodeKey(b);
          const edge=network.nodes.get(from)?.edges.map(k=>network.edges[k]).find(x=>x.a===to||x.b===to);
          if(!edge){parts.length=0;break;}
          parts.push({a,b,length:edge.length,owners:[...edge.owners]});
        }
        if(parts.length)addCandidate(parts,0,'network');
      }
    }
  }
  candidates.sort((a,b)=>a.length-b.length);const chosen=[];
  for(const i of [0,Math.floor((candidates.length-1)/2),candidates.length-1]){const c=candidates[i];if(c&&!chosen.some(x=>x.signature===c.signature))chosen.push(c);}
  const variants=chosen.slice(0,limit).map((c,i)=>({id:`combo-${i+1}`,key:`combo:${i+1}`,kind:'composite',name:`Boucle combinée ${i+1}`,ref:'',tags:{roundtrip:'yes'},group:'LOC',paths:[c.path],pieces:c.pieces,length:c.length,originalLength:null,loop:true,inferredLoop:false,isContinuous:true,marked:routes.every(r=>r.marked),marking:'Balisages combinés',bases:[],ascent:null,descent:null,profile:null,profileState:'idle',loadedAt:new Date().toISOString(),nearest:{point:c.path[0],distance:distance(c.path[0],departure)},connectorLength:c.connectorLength,linkLength:c.linkLength,sourceRoutes:[...routes,...c.included].map(r=>({key:r.key,id:r.id,kind:r.kind,name:r.name})),geometryAudit:{continuous:true,closed:true,components:1,branched:false},junctions:c.pieces.map((p,j)=>({point:p.points[0],distance:p.start,name:j?`Suivre ${p.name}`:'Départ',marking:p.marking,color:p.color}))}));
  return {variants,reason:variants.length?'':'Pas de boucle continue avec tous ces parcours et ces limites de distance.',limited:visits>14000};
}

// A crossing without a common vertex never creates a connection.
export function joiningRoutes(selection,routes,links=null){
  if(selection.length>=MAX_ROUTES||selection.some(r=>r.directed))return [];
  const selected=new Set(selection.map(r=>r.key));
  return routes.filter(r=>{
    if(selected.has(r.key)||r.directed||!r.paths.length)return false;
    if(!selection.length)return true;
    if(r.kind!==selection[0].kind)return false;
    const target=footprint(r);
    return selection.some(a=>{
      const src=footprint(a);
      if(overlaps(src.nodes,target.nodes))return true;
      return !!links&&(isLinear(a)||isLinear(r))&&links.between(a,r,new Set([...selected,r.key])).length>0;
    });
  });
}
