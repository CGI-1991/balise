import {linearSpine,linearEligible,modeOf,modes} from './linear.js?v=2.5.0';
import {identifyShape} from './shape.js?v=2.5.0';
import {repairPaths,pathLength,rotateLoop,distance as edgeDistance} from './geometry.js?v=2.4.0';
import {symbolDescription} from './symbols.js?v=2.4.0';
import {sourceProfile,altitudeAt} from './elevation.js?v=2.5.0';
export const EARTH = 6371008.8;
export const API = {
  hiking: 'https://hiking.waymarkedtrails.org/api/v1',
  cycling: 'https://cycling.waymarkedtrails.org/api/v1',
  mtb: 'https://mtb.waymarkedtrails.org/api/v1',
  snowshoe: 'https://slopes.waymarkedtrails.org/api/v1'
};
export function flavour(activity) { return activity === 'running' ? 'hiking' : activity; }
export function mercator([lon,lat]) {
  const y=Math.max(-85.05112878, Math.min(85.05112878,lat));
  return [lon*Math.PI/180*6378137, Math.log(Math.tan(Math.PI/4+y*Math.PI/360))*6378137];
}
export function geographic([x,y]) { return [x/6378137*180/Math.PI,(2*Math.atan(Math.exp(y/6378137))-Math.PI/2)*180/Math.PI]; }
export function searchBBox(center,radius) {
  const dy=radius/111.195, dx=dy/Math.cos(center[1]*Math.PI/180);
  return [...mercator([center[0]-dx,center[1]-dy]),...mercator([center[0]+dx,center[1]+dy])];
}
export function haversine(a,b) {
  const d=(b[1]-a[1])*Math.PI/180, l=(b[0]-a[0])*Math.PI/180;
  const h=Math.sin(d/2)**2+Math.cos(a[1]*Math.PI/180)*Math.cos(b[1]*Math.PI/180)*Math.sin(l/2)**2;
  return 2*EARTH*Math.asin(Math.sqrt(Math.min(1,h)));
}
export function basesOf(route) {
  if (!route || typeof route!=='object') return [];
  if (route.route_type==='base' && route.geometry?.coordinates) return [route];
  return [...(route.main||[]),...(route.ways||[])].flatMap(basesOf);
}
export function pathsOf(route) { return repairPaths(basesOf(route).map(b=>b.geometry.coordinates.map(geographic))).paths; }
export function closestPoint(center,paths) {
  let best={distance:Infinity,point:null};
  const cos=Math.cos(center[1]*Math.PI/180), scale=Math.PI/180*EARTH;
  for (const path of paths) {
    if(path.length===1){const distance=haversine(center,path[0]);if(distance<best.distance)best={distance,point:path[0]};}
    for (let i=1;i<path.length;i++) {
      const a=[(path[i-1][0]-center[0])*cos*scale,(path[i-1][1]-center[1])*scale];
      const b=[(path[i][0]-center[0])*cos*scale,(path[i][1]-center[1])*scale];
      const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,-(a[0]*dx+a[1]*dy)/(dx*dx+dy*dy||1)));
      const point=[path[i-1][0]+t*(path[i][0]-path[i-1][0]),path[i-1][1]+t*(path[i][1]-path[i-1][1])];
      const distance=haversine(center,point);if(distance<best.distance)best={distance,point};
    }
  }
  return best;
}
export function markingText(tags={}) { return symbolDescription(tags); }
export function makeRoute(summary,detail,center,kind='hiking') {
  const tags=detail.tags||{},bases=basesOf(detail.route);
  const walking=kind==='hiking'||kind==='snowshoe';
  const restricted=(t,way=false)=>{
    const flag=t[walking?'oneway:foot':'oneway:bicycle'];
    // On ordinary streets a vehicle one-way sign alone does not restrict walkers.
    const street=way&&walking&&['residential','service','living_street','unclassified','primary','secondary','tertiary','primary_link','secondary_link','tertiary_link'].includes(t.highway);
    return ['yes','1','-1','true','reversible','alternating'].includes(flag??(street?null:t.oneway))||
      (!walking&&t.junction==='roundabout'&&(flag??t.oneway)!=='no')||
      ['clockwise','anticlockwise','counterclockwise','forward','backward'].includes(t.direction);
  };
  const directed=restricted(tags)||bases.some(b=>restricted(b.tags||{},true)||['forward','backward'].includes(b.role));
  const declared=tags.roundtrip==='yes'||!!tags.from&&tags.from===tags.to;
  const canRepeat=!directed&&tags['network:type']!=='node_network'&&tags.roundtrip!=='no';
  const infer=!tags.from&&!tags.to&&!['INT','NAT'].includes(summary.group);
  const circuit=canRepeat&&(declared||(infer?'infer':false));
  const inputs=bases.map(b=>b.geometry.coordinates.map(geographic));
  const raw=repairPaths(inputs,{circuit});
  const geometryAudit=!declared&&!directed?linearSpine(raw,inputs):raw,paths=geometryAudit.paths;
  const form=identifyShape(geometryAudit,tags);
  // Keep the original edge vertices for composition, including the edge
  // split by the projected starting point used for display and export.
  const sourcePaths=geometryAudit.omitted?inputs:paths.slice();
  if(geometryAudit.closed){paths[0]=rotateLoop(paths[0],center);geometryAudit.length=pathLength(paths[0]);}
  const nearest=closestPoint(center,paths);
  const explicitNo=tags.signposted==='no'||tags.trailblazed==='no'||tags['osmc:symbol']==='none'||tags.state==='proposed'||tags.state==='abandoned'||tags.proposed==='yes';
  const marked=!explicitNo&&Boolean(tags['osmc:symbol']||tags.symbol||tags['symbol:fr']||tags.signposted==='yes'||tags.trailblazed==='yes'||tags['network:type']==='node_network'||kind==='snowshoe'&&tags.route==='piste'&&['hike','snowshoe'].includes(tags['piste:type']));
  const originalLength=Number(detail.official_length||detail.route?.length)||null;
  const length=geometryAudit.length||originalLength;
  const isContinuous=geometryAudit.continuous&&!geometryAudit.invalid;
  const loop=['loop','mixed'].includes(form.shape);
  const inferredLoop=loop&&tags.roundtrip!=='yes';
  const surfaceLength={};let classified=0;
  for(const b of bases){const s=b.tags?.surface;if(s){surfaceLength[s]=(surfaceLength[s]||0)+(b.length||0);classified+=b.length||0;}}
  const dominantSurface=Object.entries(surfaceLength).sort((a,b)=>b[1]-a[1])[0]?.[0];
  const terrainLabels={asphalt:'Asphalte',paved:'Revêtu',unpaved:'Non revêtu',gravel:'Gravier',fine_gravel:'Gravier fin',ground:'Terre',dirt:'Terre',grass:'Herbe',cobblestone:'Pavés',concrete:'Béton',compacted:'Stabilisé',sand:'Sable',wood:'Bois'};
  return {...summary,...detail,key:`${kind}:${summary.id}`,kind,tags,paths,sourcePaths,form,directed,bases,nearest,length,originalLength,geometryAudit,loop,inferredLoop,isContinuous,marked,
    marking:kind==='snowshoe'&&!tags['osmc:symbol']&&!tags.symbol?`Circuit hivernal${tags.ref?' · repère '+tags.ref:''} · forme du balisage non renseignée`:markingText(tags),ascent:null,descent:null,profile:null,profileState:'idle',loadedAt:new Date().toISOString(),
    surface:classified/(length||Infinity)>.5?(terrainLabels[dominantSurface]||dominantSurface):null};
}
export function buildProfile(route,data) { return sourceProfile(route,data); }
export function filterRoutes(routes,filters) {
  return routes.filter(r=>{
    if(!r.paths.length||r.nearest.distance>filters.radius*1000)return false;
    if(filters.marked&&!r.marked)return false;
    if(filters.loops&&!r.loop)return false;
    if(filters.shape&&filters.shape!=='all'&&filters.shape!==r.form?.shape)return false;
    if(!filters.longroutes&&['INT','NAT'].includes(r.group))return false;
    if(filters.length!=='all'){const [lo,hi]=filters.length.split('-').map(Number);if(r.length===null||r.length<lo*1000||r.length>hi*1000)return false;}
    if(filters.ascent!=='all'){const [lo,hi]=filters.ascent.split('-').map(Number);if(r.ascent===null){if(!filters.includeUnknownAscent)return false;}else if(r.ascent<lo||r.ascent>hi)return false;}
    return true;
  });
}
export function escapeHTML(value) { return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]); }
export function safeURL(value) {try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)?u.href:null;}catch{return null;}}
export function toGPX(route,{pathIndex=null}={}) {
  const e=escapeHTML,paths=route.paths||[];
  if(pathIndex===null&&(paths.length!==1||route.geometryAudit?.invalid))throw new Error('Le tracé reste discontinu : aucun raccord fiable ne peut être reconstitué avec les chemins disponibles.');
  const selected=pathIndex===null?[0]:[pathIndex];
  if(selected.some(i=>!paths[i]||paths[i].length<2))throw new Error('Tracé vide.');
  const direction=linearEligible(route)?' — '+modes[modeOf(route)]:'';
  const name=(route.name||route.ref||'Parcours')+direction+(pathIndex===null?'':` — morceau ${pathIndex+1}`);
  const segments=selected.map(index=>{let along=0;return '<trkseg>'+paths[index].map((c,i)=>{if(i)along+=edgeDistance(paths[index][i-1],c);const altitude=altitudeAt(route.profile,index,along);return `<trkpt lat="${c[1].toFixed(7)}" lon="${c[0].toFixed(7)}">${Number.isFinite(altitude)?`<ele>${altitude.toFixed(1)}</ele>`:''}</trkpt>`;}).join('')+'</trkseg>';}).join('');
  const junctions=(route.junctions||[]).map(j=>`<wpt lat="${j.point[1].toFixed(7)}" lon="${j.point[0].toFixed(7)}"><name>${e(j.name)}</name><desc>${e(j.marking)} · km ${(j.distance/1000).toFixed(2)}</desc></wpt>`).join('');
  const linkLength=route.linkLength||route.geometryAudit?.linkLength||0;
  const note=(route.imported?' Tracé personnel. Balisages estimés par proximité.'+(route.partialSearch?' Recherche partielle.':''):'')+(route.geometryAudit?.omitted?' Axe principal retenu, '+Math.round(route.geometryAudit.omitted)+' m de branches alternatives écartées.':'')+
    (linkLength?' Liaison cartographiée incluse ('+Math.round(linkLength*(route.linearMode==='both'?2:1))+' m).':'');
  const sources=route.sourceRoutes||[{id:route.id,kind:route.kind}];
  const sourceLinks=sources.filter(x=>/^\d+$/.test(String(x.id))).map(x=>`<link href="https://www.openstreetmap.org/relation/${x.id}"/>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Balise" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>${e(name)}</name><copyright author="OpenStreetMap contributors"><license>https://opendatacommons.org/licenses/odbl/1-0/</license></copyright>${sourceLinks}</metadata>${junctions}<trk><name>${e(name)}</name><desc>${e(route.marking)}. Données OpenStreetMap via Waymarked Trails. Balisage non vérifié sur le terrain.${note}${route.geometryAudit?.corrected?' Tracé corrigé : '+Math.round(route.geometryAudit.retraced)+' mètres repris sur les chemins de la source.':''}${route.profile?' Altitudes estimées : '+e(route.profile.source)+'.':''}</desc>${segments}</trk></gpx>`;
}
