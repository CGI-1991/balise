import {networkOf,compactNetwork,shortestPath,pathLength,distance,repairPaths} from './geometry.js?v=2.4.0';
import {altitudeAt,makeProfile} from './elevation.js?v=2.4.0';
import {editTrip} from './outing.js?v=2.4.0';

// A small fork, duplicate alternative or short spur can make a through
// itinerary non-Eulerian. Keep a single continuous terminal-to-terminal
// path only when the unused sections are a small minority of the network.
export function linearSpine(audit,inputs){
  if(audit.invalid||audit.continuous||audit.components!==1||!audit.branched)return audit;
  const network=networkOf([{key:'source',paths:inputs}]);
  if(network.edges.length>60000)return audit;
  const g=compactNetwork(network),ends=[...g.nodes.values()].filter(n=>n.edges.length===1&&g.edges[n.edges[0]].a!==g.edges[n.edges[0]].b);
  if(ends.length<2||ends.length>16||g.edges.length>1200)return audit;
  const total=network.edges.reduce((s,e)=>s+e.length,0);
  let best;
  for(let i=0;i<ends.length;i++)for(let j=i+1;j<ends.length;j++){
    const walk=shortestPath(g,ends[i].id,ends[j].id);
    if(!walk?.length)continue;
    const length=walk.reduce((s,p)=>s+g.edges[p.edge].length,0);
    if(!best||length>best.length)best={walk,length};
  }
  if(!best||total-best.length>Math.min(1500,total*.25))return audit;
  const used=new Set(best.walk.map(s=>s.edge));
  if(g.edges.some(e=>!used.has(e.id)&&e.length>500))return audit;
  const line=[g.nodes.get(best.walk[0].from).point];
  for(const step of best.walk){
    const edge=g.edges[step.edge],points=edge.a===step.from?edge.points:edge.points.toReversed();
    for(let i=1;i<points.length;i++)line.push(points[i]);
  }
  const first=inputs.find(p=>p.length>1)?.[0];
  if(first&&distance(first,line.at(-1))<distance(first,line[0]))line.reverse();
  return {...audit,paths:[line],length:pathLength(line),continuous:true,closed:false,branched:false,
    originalParts:audit.paths.length,omitted:total-best.length,repairMethod:'linear-spine'};
}

// Re-evaluate only disconnected, open, simple parts after the local batch
// is loaded. Each link has two known endpoints on one real neighbouring trail.
export function bridgeLinear(route,index){
  const audit=route.geometryAudit,paths=route.paths;
  if(route.directed||route.form.announced||audit.invalid||audit.branched||audit.components!==paths.length||
    paths.length<2||paths.length>8||paths.some(p=>distance(p[0],p.at(-1))<.5))return null;
  const parts=paths.map(path=>({key:route.key,kind:route.kind,paths:[path]})),candidates=[];
  for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++){
    for(const link of index.between(parts[i],parts[j],new Set([route.key]),true))candidates.push({...link,i,j});
  }
  if(candidates.length<parts.length-1)return null;
  // Try the shortest feasible chain. A middle fragment needs a different
  // endpoint for its incoming and outgoing links.
  let attempts=0,best=null;
  function extend(group,chosen,length){
    if(++attempts>2000||length>Math.min(audit.length*.2,500)||length>=(best?.length??Infinity))return;
    if(group.size===parts.length){
      const inputs=[...paths,...chosen.map(l=>l.path)],fixed=repairPaths(inputs);
      if(fixed.continuous&&!fixed.closed&&Math.abs(fixed.length-audit.length-length)<.1)best={fixed,chosen,length};
      return;
    }
    for(const c of candidates){
      if(group.has(c.i)===group.has(c.j))continue;
      extend(new Set([...group,c.i,c.j]),[...chosen,c],length+c.length);
    }
  }
  candidates.sort((a,b)=>a.length-b.length);extend(new Set([0]),[],0);
  if(!best)return null;
  const {fixed,chosen,length}=best,line=fixed.paths[0];
  if(distance(line.at(-1),paths[0][0])<distance(line[0],paths[0][0]))line.reverse();
  const sources=[route,...chosen.map(x=>x.route)].map(({id,kind,name})=>({id,kind,name}));
  return {...route,paths:fixed.paths,sourcePaths:fixed.paths,isContinuous:true,loop:false,length:fixed.length,sourceRoutes:sources,
    form:{shape:'linear',gap:distance(line[0],line.at(-1))},geometryAudit:{...fixed,repairMethod:'mapped-links',linkLength:length,originalParts:paths.length},
    links:chosen.map(c=>({id:c.route.id,name:c.route.name,path:c.path})),profile:null,profileState:'idle',ascent:null,descent:null,triedFallback:false};
}

export const modes={out:'Aller',back:'Retour',both:'Aller-retour'};
export function linearEligible(r){
  return r.kind!=='composite'&&r.paths.length===1&&!r.geometryAudit?.invalid&&(r.form?.shape==='linear'||!!r.linearMode);
}
export function modeOf(r){return r.linearMode||(r.reversed?'back':'out');}
export function linearTrip(r,mode,center){
  if(!Object.hasOwn(modes,mode)||!linearEligible(r))throw new Error('Choix réservé aux tracés linéaires continus.');
  if(r.directed&&mode!=='out')throw new Error('Un sens de parcours est imposé.');
  const current=modeOf(r);
  if(current===mode)return r;
  let base=r;
  if(current==='both'){
    const path=r.paths[0].slice(0,(r.paths[0].length+1)/2),paths=[path],length=pathLength(path);
    const samples=r.profile?.sections?.[0]?.filter(p=>p.distance<=length+.001);
    if(samples?.length&&length-samples.at(-1).distance>.001){
      samples.push({point:path.at(-1),distance:length,elevation:altitudeAt(r.profile,0,length)});
    }
    const profile=samples?.length?makeProfile([samples],r.profile.source):null;
    base={...r,paths,length,profile,profileState:profile?'loaded':'idle',triedFallback:!!profile&&r.triedFallback,
      ascent:profile?.ascent??null,descent:profile?.descent??null,geometryAudit:{...r.geometryAudit,closed:false,paths,length}};
  }else if(current==='back')base=editTrip(r,{reverse:true},center);
  if(mode==='back')base=editTrip(base,{reverse:true},center);
  const outward=base.paths[0],both=mode==='both';
  const paths=both?[[...outward,...outward.slice(0,-1).reverse()]]:base.paths;
  const length=pathLength(paths[0]);let profile=base.profile;
  if(both&&profile?.sections?.[0]){
    const samples=profile.sections[0];
    const mirror=samples.slice(0,-1).reverse().map(p=>({...p,distance:length-p.distance}));
    profile=makeProfile([[...samples,...mirror]],profile.source);
    if(profile&&!profile.partial)profile.ascent=profile.descent=base.ascent+base.descent;
  }
  return {...base,linearMode:mode,reversed:mode==='back',paths,length,profile,loop:false,
    form:both?{shape:'return',share:1,gap:0}:{shape:'linear',gap:distance(outward[0],outward.at(-1))},
    nearest:{point:outward[0],distance:distance(center,outward[0])},ascent:profile?.ascent??null,descent:profile?.descent??null,
    geometryAudit:{...base.geometryAudit,closed:both,paths,length}};
}
