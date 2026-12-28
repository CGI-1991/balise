// Only source edges are traversed. No straight-line joins across missing data.
export function distance(a,b){const r=Math.PI/180,d=(b[1]-a[1])*r,l=(b[0]-a[0])*r,h=Math.sin(d/2)**2+Math.cos(a[1]*r)*Math.cos(b[1]*r)*Math.sin(l/2)**2;return 12742017.6*Math.asin(Math.sqrt(Math.min(1,h)));}
export const pathLength=p=>p.slice(1).reduce((s,c,i)=>s+distance(p[i],c),0);
export function rotateLoop(path,center){
  if(path.length<3||distance(path[0],path.at(-1))>.5)return path;
  let best=null;const cos=Math.cos(center[1]*Math.PI/180);
  for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],x=(a[0]-center[0])*cos,y=a[1]-center[1],dx=(b[0]-a[0])*cos,dy=b[1]-a[1],t=Math.max(0,Math.min(1,-(x*dx+y*dy)/(dx*dx+dy*dy||1))),point=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])],d=distance(center,point);if(!best||d<best.distance)best={point,index:i,distance:d};}
  const result=[best.point,...path.slice(best.index),...path.slice(1,best.index),best.point];return result.filter((p,i)=>!i||distance(result[i-1],p)>.001);
}
export function closeAlongSource(path){
  if(path.length<2||distance(path[0],path.at(-1))<.5)return {path,retraced:0};const g=networkOf([{key:'source',paths:[path]}]);
  const key=p=>p.slice(0,2).map(x=>x.toFixed(7)).join(','),walk=shortestPath(g,key(path.at(-1)),key(path[0]));if(!walk)return {path,retraced:0};
  return {path:[...path,...walk.map(x=>g.nodes.get(x.to).point)],retraced:walk.reduce((s,x)=>s+g.edges[x.edge].length,0)};
}
const valid=p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.abs(p[0])<=180&&Math.abs(p[1])<=85;
export function networkOf(entries){
  const nodes=new Map(),edges=[],pairs=new Map();let invalid=0;
  const node=p=>{const key=p.slice(0,2).map(x=>x.toFixed(7)).join(',');if(!nodes.has(key))nodes.set(key,{id:key,point:p.slice(0,2),edges:[]});return nodes.get(key);};
  for(const entry of entries)for(const path of entry.paths){let previous=null;for(const p of path){if(!valid(p)){invalid++;previous=null;continue;}const n=node(p);if(previous&&previous.id!==n.id){const key=[previous.id,n.id].sort().join('|');let edge=pairs.get(key);if(!edge){edge={id:edges.length,a:previous.id,b:n.id,length:distance(previous.point,n.point),count:0,owners:new Set()};edges.push(edge);pairs.set(key,edge);previous.edges.push(edge.id);n.edges.push(edge.id);}edge.count++;edge.owners.add(entry.key);}previous=n;}}
  return {nodes,edges,invalid};
}
export function connectedComponents(g){const seen=new Set(),result=[];for(const n of g.nodes.values()){if(seen.has(n.id)||!n.edges.length)continue;const ids=[],stack=[n.id];seen.add(n.id);while(stack.length){const id=stack.pop();ids.push(id);for(const eid of g.nodes.get(id).edges){const e=g.edges[eid],other=e.a===id?e.b:e.a;if(!seen.has(other)){seen.add(other);stack.push(other);}}}result.push(ids);}return result;}
export function repairPaths(paths,{circuit=false}={}){
  // Preserve a valid source order, including intentional out-and-back sections.
  let ordered=[],orderedOK=true;
  for(const raw of paths){if(!raw.length)continue;if(!raw.every(valid)){orderedOK=false;break;}let line=raw.map(p=>p.slice(0,2));if(ordered.length){const last=ordered.at(-1);if(distance(last,line.at(-1))<distance(last,line[0]))line.reverse();if(distance(last,line[0])>.001){orderedOK=false;break;}}
    ordered.push(...line.filter((p,i)=>i||!ordered.length||distance(ordered.at(-1),p)>.001));}
  let orderedAudit=null;
  if(orderedOK&&ordered.length>1){ordered=ordered.filter((p,i)=>!i||distance(ordered[i-1],p)>.001);orderedAudit={paths:[ordered],length:pathLength(ordered),components:1,branched:false,invalid:0,continuous:true,closed:distance(ordered[0],ordered.at(-1))<.001};if(!circuit||orderedAudit.closed)return orderedAudit;}
  const g=networkOf([{key:'source',paths}]),components=connectedComponents(g),output=[],used=new Set();let branched=false;
  for(const component of components){
    const odd=component.filter(id=>g.nodes.get(id).edges.length%2),euler=odd.length<=2;branched||=odd.length>2;
    if(euler){
      const start=odd[0]||component[0],stack=[start],circuit=[],cursor=new Map();
      while(stack.length){const id=stack.at(-1),n=g.nodes.get(id);let pos=cursor.get(id)||0;while(pos<n.edges.length&&used.has(n.edges[pos]))pos++;cursor.set(id,pos);if(pos===n.edges.length)circuit.push(stack.pop());else{const edge=g.edges[n.edges[pos]];used.add(edge.id);stack.push(edge.a===id?edge.b:edge.a);}}
      const line=circuit.reverse().map(id=>g.nodes.get(id).point);if(line.length>1)output.push(line);
    }else{
      // More than two odd junctions describe a network, not one unique itinerary.
      while(component.some(id=>g.nodes.get(id).edges.some(e=>!used.has(e)))){
        const remaining=id=>g.nodes.get(id).edges.filter(e=>!used.has(e));
        let current=component.find(id=>remaining(id).length%2)||component.find(id=>remaining(id).length),line=[g.nodes.get(current).point];
        while(true){const eid=remaining(current)[0];if(eid===undefined)break;used.add(eid);const edge=g.edges[eid];current=edge.a===current?edge.b:edge.a;line.push(g.nodes.get(current).point);}if(line.length>1)output.push(line);
      }
    }
  }
  const length=output.reduce((s,p)=>s+pathLength(p),0);
  const audit={paths:output,length,components:components.length,branched,invalid:g.invalid,continuous:output.length===1,closed:output.length===1&&distance(output[0][0],output[0].at(-1))<.001};
  if(circuit&&!audit.closed&&components.length===1&&!g.invalid&&g.edges.length<=20000){
    // Unordered routes can already include the return trips. Reuse those
    // occurrences before considering the addition of any more passages.
    if(g.edges.some(e=>e.count===2)&&g.edges.every(e=>e.count<=2)){
      const repeated=closedWalk(g,g.edges.flatMap(e=>e.count===2?[e,e]:[e]));
      if(repeated)return {...audit,paths:[repeated],length:pathLength(repeated),branched:false,
        originalParts:output.length,continuous:true,closed:true,repairMethod:'source-order'};
    }
    const corrected=completeCircuit(g,circuit==='infer');
    if(corrected)return {...audit,...corrected,originalParts:output.length,continuous:true,closed:true,corrected:true};
  }
  return orderedAudit||audit;
}
// Some OSM circuits list a shared approach or a short spur only once. A unique
// GPX needs to walk those edges again. Eulerise the existing connected network
// with the shortest pairing of odd junctions; never create a new source edge.
function completeCircuit(g,infer){
  if(g.invalid||g.edges.length>20000||g.edges.length<g.nodes.size)return null;
  const odd=[...g.nodes.values()].filter(n=>n.edges.length%2).map(n=>n.id);
  if(!odd.length||odd.length>12)return null;
  // Without a circuit tag, require just one short dead-end leading into a cycle.
  if(infer&&(odd.length!==2||!odd.some(id=>g.nodes.get(id).edges.length===1)))return null;
  const sourceLength=g.edges.reduce((n,e)=>n+e.length,0),budget=infer?Math.min(400,sourceLength*.08):Math.min(1500,sourceLength*.2),pairs=new Map();
  for(let i=0;i<odd.length;i++)for(let j=i+1;j<odd.length;j++){
    const steps=shortestPath(g,odd[i],odd[j],null,budget);if(!steps)continue;
    const length=steps.reduce((n,s)=>n+g.edges[s.edge].length,0);if(length<=budget)pairs.set(i+','+j,{steps,length});
  }
  const memo=new Map();
  function match(mask){
    if(!mask)return {length:0,pairs:[]};if(memo.has(mask))return memo.get(mask);
    let first=0;while(!(mask&(1<<first)))first++;let best=null;
    for(let j=first+1;j<odd.length;j++){if(!(mask&(1<<j)))continue;const pair=pairs.get(first+','+j);if(!pair)continue;const rest=match(mask^(1<<first)^(1<<j));if(!rest)continue;const length=pair.length+rest.length;if(length<=budget&&(!best||length<best.length))best={length,pairs:[pair,...rest.pairs]};}
    memo.set(mask,best);return best;
  }
  const chosen=match((1<<odd.length)-1);if(!chosen)return null;
  const edges=g.edges.map(e=>({a:e.a,b:e.b}));
  for(const pair of chosen.pairs)for(const step of pair.steps){const e=g.edges[step.edge];edges.push({a:e.a,b:e.b});}
  const path=closedWalk(g,edges);
  return path?{paths:[path],length:pathLength(path),retraced:chosen.length,repairMethod:'source-retrace'}:null;
}
function closedWalk(g,edges){
  const adjacency=new Map([...g.nodes.keys()].map(id=>[id,[]]));edges.forEach((e,i)=>{adjacency.get(e.a).push(i);adjacency.get(e.b).push(i);});
  for(const list of adjacency.values())if(list.length%2)return null;
  const used=new Uint8Array(edges.length),cursor=new Map(),stack=[edges[0].a],walk=[];
  while(stack.length){const id=stack.at(-1),list=adjacency.get(id);let pos=cursor.get(id)||0;while(pos<list.length&&used[list[pos]])pos++;cursor.set(id,pos);if(pos===list.length)walk.push(stack.pop());else{const index=list[pos],e=edges[index];used[index]=1;stack.push(e.a===id?e.b:e.a);}}
  if(walk.length!==edges.length+1)return null;
  return walk.reverse().map(id=>g.nodes.get(id).point);
}
// Min-heap Dijkstra also used for the compressed composition graph.
export function shortestPath(g,start,end,excluded=null,maximum=Infinity){
  const heap=[],cost=new Map([[start,0]]),previous=new Map();
  function push(v){heap.push(v);let i=heap.length-1;while(i){const p=(i-1)>>1;if(heap[p][0]<=v[0])break;heap[i]=heap[p];i=p;}heap[i]=v;}
  function pop(){const first=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&heap[j+1][0]<heap[j][0])j++;if(heap[j][0]>=last[0])break;heap[i]=heap[j];i=j;}heap[i]=last;}return first;}
  push([0,start]);while(heap.length){const [d,id]=pop();if(d>maximum)break;if(d!==cost.get(id))continue;if(id===end){const steps=[];let n=id;while(n!==start){const p=previous.get(n);steps.unshift(p);n=p.from;}return steps;}
    for(const eid of g.nodes.get(id)?.edges||[]){if(eid===excluded)continue;const edge=g.edges[eid],to=edge.a===id?edge.b:edge.a,next=d+edge.length;if(next<=maximum&&next<(cost.get(to)??Infinity)){cost.set(to,next);previous.set(to,{edge:eid,from:id,to});push([next,to]);}}
  }return null;
}
export function compactNetwork(g,keep){
  const junctions=new Set([...g.nodes.values()].filter(n=>n.edges.length!==2||n.id===keep).map(n=>n.id));
  for(const component of connectedComponents(g))if(!component.some(id=>junctions.has(id)))junctions.add(component[0]);
  const nodes=new Map([...junctions].map(id=>[id,{...g.nodes.get(id),edges:[]}])),edges=[],used=new Set();
  for(const start of junctions)for(const first of g.nodes.get(start).edges){if(used.has(first))continue;let current=start,eid=first,length=0;const points=[g.nodes.get(start).point],parts=[];
    while(true){used.add(eid);const e=g.edges[eid],to=e.a===current?e.b:e.a;length+=e.length;points.push(g.nodes.get(to).point);parts.push({a:g.nodes.get(current).point,b:g.nodes.get(to).point,owners:[...e.owners],length:e.length});current=to;if(junctions.has(current))break;eid=g.nodes.get(current).edges.find(x=>!used.has(x));if(eid===undefined)break;}
    const edge={id:edges.length,a:start,b:current,length,points,parts};edges.push(edge);nodes.get(start).edges.push(edge.id);if(current!==start)nodes.get(current).edges.push(edge.id);
  }return {nodes,edges};
}
