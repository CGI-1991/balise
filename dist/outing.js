import {distance,pathLength} from './geometry.js?v=2.4.0';
import {altitudeAt,makeProfile} from './elevation.js?v=2.5.0';

// Projection on one real edge. Keep its index to distinguish different
// passages through a junction and to split the correct coloured section.
export function locate(path,point,previous=null){
  const cos=Math.cos(point[1]*Math.PI/180);
  let along=0,best=null,alternative=null;
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],x=(a[0]-point[0])*cos,y=a[1]-point[1];
    const dx=(b[0]-a[0])*cos,dy=b[1]-a[1],size=distance(a,b);
    const t=Math.max(0,Math.min(1,-(x*dx+y*dy)/(dx*dx+dy*dy||1)));
    const projected=[a[0]+t*(b[0]-a[0]),a[1]+t*dy];
    const gap=distance(projected,point),at=along+t*size;
    const cost=gap+(previous===null?0:Math.min(10,Math.abs(at-previous)*.08));
    const candidate={index:i,point:projected,gap,at,cost};
    if(!best||cost<best.cost){
      if(best&&Math.abs(best.at-at)>60)alternative=best;
      best=candidate;
    }else if(Math.abs(best.at-at)>60&&(!alternative||cost<alternative.cost))alternative=candidate;
    along+=size;
  }
  if(best)best.ambiguous=!!alternative&&alternative.cost-best.cost<5;
  return best;
}
function shiftProfile(profile,offset,length,reverse,point){
  const samples=profile?.sections?.[0];
  if(!samples?.length)return null;
  let points=samples.map(p=>({...p}));
  if(offset>0){
    const seam={point,elevation:altitudeAt(profile,0,offset)};
    points=[{...seam,distance:0},
      ...points.filter(p=>p.distance>offset&&p.distance<length-.001).map(p=>({...p,distance:p.distance-offset})),
      ...points.filter(p=>p.distance<offset).map(p=>({...p,distance:p.distance+length-offset})),
      {...seam,distance:length}];
  }
  if(reverse)points=points.reverse().map(p=>({...p,distance:Math.max(0,length-p.distance)}));
  return makeProfile([points],profile.source);
}
function regroup(edges){
  const pieces=[];let total=0;
  for(const {a,b,piece} of edges){
    if(pieces.at(-1)?.key!==piece.key)pieces.push({...piece,points:[a],start:total,length:0});
    const p=pieces.at(-1),d=distance(a,b);
    p.points.push(b);p.length+=d;total+=d;p.end=total;
  }
  const junctions=pieces.map((p,i)=>({point:p.points[0],distance:p.start,name:i?(p.unknown?p.name:'Suivre '+p.name):'Départ',marking:p.marking,color:p.color}));
  return {pieces,junctions};
}
export function editTrip(route,{start=null,reverse=false},center){
  if(route.paths.length!==1||route.geometryAudit?.invalid)throw new Error('Tracé discontinu.');
  if(reverse&&route.directed)throw new Error('Un sens de parcours est imposé.');
  if(start&&!route.geometryAudit?.closed)throw new Error('Seules les boucles fermées permettent de déplacer le départ.');
  const input=route.paths[0],pieces=route.pieces||[{points:input}];
  let edges=pieces.flatMap(piece=>piece.points.slice(1).map((b,i)=>({a:piece.points[i],b,piece})));
  let offset=0;
  if(start){
    const hit=locate(input,start),i=hit.index-1,edge=edges[i],p=hit.point;
    const head=edges.slice(0,i),tail=edges.slice(i+1);
    if(distance(edge.a,p)>.001)head.push({...edge,b:p});
    if(distance(p,edge.b)>.001)tail.unshift({...edge,a:p});
    edges=[...tail,...head];offset=hit.at;
  }
  if(reverse)edges=edges.reverse().map(edge=>({...edge,a:edge.b,b:edge.a}));
  const line=[edges[0].a,...edges.map(s=>s.b)],paths=[line],length=pathLength(line);
  const profile=shiftProfile(route.profile,offset,pathLength(input),reverse,line[0]);
  // Rotating the same circuit must not change its totals just because the
  // elevation smoothing threshold is crossed at a different sample.
  if(profile&&!profile.partial&&route.profile&&!route.profile.partial){
    profile.ascent=reverse?route.profile.descent:route.profile.ascent;
    profile.descent=reverse?route.profile.ascent:route.profile.descent;
  }
  const next={...route,paths,length,profile,ascent:profile?.ascent??null,descent:profile?.descent??null,
    profileState:profile?'loaded':'idle',triedFallback:!!profile&&route.triedFallback,
    geometryAudit:{...route.geometryAudit,paths,length},reversed:reverse?!route.reversed:!!route.reversed,
    customStart:!!start||!!route.customStart,nearest:{point:line[0],distance:distance(center,line[0])}};
  if(route.pieces)Object.assign(next,regroup(edges),{connectorLength:start?0:route.connectorLength});
  return next;
}

// No GPS history. Keep one previous position on the route only while following.
export function progress(route,fix,previous=null){
  const hit=locate(route.paths[0],fix.point,previous);
  if(!hit)return null;
  const uncertain=fix.accuracy>45||hit.gap>Math.max(30,fix.accuracy*1.5)||hit.ambiguous;
  const next=!uncertain&&route.junctions?.find(j=>j.distance>hit.at+5);
  return {gap:hit.gap,at:uncertain?null:hit.at,remaining:uncertain?null:Math.max(0,route.length-hit.at),
    next:next?{name:next.name,distance:next.distance-hit.at}:null};
}
export function watchTrip(geo,onFix,onError){
  let active=true,id=null;
  const stop=()=>{active=false;if(id!==null)geo.clearWatch(id);id=null;};
  const failed=error=>{if(!active)return;if(error.code===1)stop();onError(error.code);};
  try{
    id=geo.watchPosition(position=>{
      if(!active)return;
      const {longitude,latitude,accuracy}=position.coords;
      if(![longitude,latitude,accuracy,position.timestamp].every(Number.isFinite)||accuracy<0||Math.abs(longitude)>180||Math.abs(latitude)>90)return;
      onFix({point:[longitude,latitude],accuracy,time:position.timestamp});
    },failed,{enableHighAccuracy:true,maximumAge:5000,timeout:20000});
    if(!active)stop();
  }catch{failed({code:1});}
  return stop;
}
