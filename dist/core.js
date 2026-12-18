export const EARTH = 6371008.8;
export const API = {
  hiking: 'https://hiking.waymarkedtrails.org/api/v1',
  cycling: 'https://cycling.waymarkedtrails.org/api/v1',
  mtb: 'https://mtb.waymarkedtrails.org/api/v1'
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
export function pathsOf(route) {
  const legs=[]; let current=[];
  for (const base of basesOf(route)) {
    let points=base.geometry.coordinates.map(geographic);
    if (!points.length) continue;
    if (current.length) {
      const last=current.at(-1);
      if (haversine(last,points.at(-1))<haversine(last,points[0])) points.reverse();
      if (haversine(last,points[0])>50) { legs.push(current); current=[]; }
    }
    if (current.length && haversine(current.at(-1),points[0])<.5) points=points.slice(1);
    current.push(...points);
  }
  if (current.length) legs.push(current);
  return legs;
}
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
const colors={red:'rouge',white:'blanc',yellow:'jaune',blue:'bleu',green:'vert',orange:'orange',brown:'brun',black:'noir',purple:'violet',grey:'gris'};
export function markingText(tags={}) {
  if (tags['symbol:fr']) return tags['symbol:fr'];
  if (tags.symbol) return tags.symbol;
  const osmc=tags['osmc:symbol'];
  if (osmc) {
    const [,bg,fg,text]=osmc.split(':');
    const parts=(fg||'').split('_'), color=colors[parts[0]]||parts[0];
    const shapes={bar:'Rectangle',stripe:'Bande',lower:'Bande',upper:'Bande',cross:'Croix',diamond:'Losange',triangle:'Triangle',circle:'Cercle',round:'Disque',dot:'Point',arrow:'Flèche',shell:'Coquille'};
    let label=shapes[parts[1]]||'Marque';
    let colorWord=color||colors[osmc.split(':')[0]]||'';
    if (['Bande','Croix','Flèche','Coquille','Marque'].includes(label)) colorWord=({blanc:'blanche',vert:'verte',noir:'noire',brun:'brune',bleu:'bleue'})[colorWord]||colorWord;
    if(/^(GR|GRP)\b/i.test(tags.ref||tags.name||'')) return `${tags.ref||tags.name} · ${(osmc.includes('yellow')?'jaune et rouge':'blanc et rouge')}`;
    const background=bg?`sur fond ${colors[bg.split('_')[0]]||bg}${bg.endsWith('_round')?' rond':''}`:'';
    return [label,colorWord,text?`« ${text} »`:'',background].filter(Boolean).join(' ');
  }
  if(tags['network:type']==='node_network') return `Points-nœuds${tags.ref?' '+tags.ref:''}`;
  if(tags.signposted==='yes'||tags.trailblazed==='yes')return 'Signalisation indiquée dans la source';
  return 'Type de balisage non renseigné';
}
export function makeRoute(summary,detail,center,kind='hiking') {
  const tags=detail.tags||{}, paths=pathsOf(detail.route), nearest=closestPoint(center,paths);
  const explicitNo=tags.signposted==='no'||tags.trailblazed==='no'||tags['osmc:symbol']==='none'||tags.state==='proposed'||tags.state==='abandoned'||tags.proposed==='yes';
  const marked=!explicitNo&&Boolean(tags['osmc:symbol']||tags.symbol||tags['symbol:fr']||tags.signposted==='yes'||tags.trailblazed==='yes'||tags['network:type']==='node_network');
  const bases=basesOf(detail.route);
  const length=Number(detail.official_length||detail.route?.length)||null;
  const isContinuous=paths.length===1&&['yes','sorted'].includes(detail.linear||detail.route?.linear);
  const first=paths[0]?.[0],last=paths.at(-1)?.at(-1);
  let loop=tags.roundtrip==='yes';
  let inferredLoop=false;
  if(!('roundtrip' in tags)&&isContinuous&&first&&last&&length>300&&haversine(first,last)<60){loop=true;inferredLoop=true;}
  const surfaceLength={};let classified=0;
  for(const b of bases){const s=b.tags?.surface;if(s){surfaceLength[s]=(surfaceLength[s]||0)+(b.length||0);classified+=b.length||0;}}
  const dominantSurface=Object.entries(surfaceLength).sort((a,b)=>b[1]-a[1])[0]?.[0];
  const terrainLabels={asphalt:'Asphalte',paved:'Revêtu',unpaved:'Non revêtu',gravel:'Gravier',fine_gravel:'Gravier fin',ground:'Terre',dirt:'Terre',grass:'Herbe',cobblestone:'Pavés',concrete:'Béton',compacted:'Stabilisé',sand:'Sable',wood:'Bois'};
  return {...summary,...detail,key:`${kind}:${summary.id}`,kind,tags,paths,bases,nearest,length,loop,inferredLoop,isContinuous,marked,
    marking:markingText(tags),ascent:null,descent:null,profile:null,profileState:'idle',loadedAt:new Date().toISOString(),
    surface:classified/(length||Infinity)>.5?(terrainLabels[dominantSurface]||dominantSurface):null};
}
export function buildProfile(route,data) {
  if(!route.isContinuous||!data?.segments) return null;
  const profile=[];let covered=0;
  for (const b of route.bases) {
    let samples=data.segments[String(b.id)]?.elevation;
    if(!samples?.length)continue;
    samples=[...samples];
    const start=b.geometry.coordinates[0], a=samples[0], z=samples.at(-1);
    if(Math.hypot(start[0]-z.x,start[1]-z.y)<Math.hypot(start[0]-a.x,start[1]-a.y))samples.reverse();
    const sourceMax=Math.max(...samples.map(x=>x.pos));
    const reversed=samples[0].pos>samples.at(-1).pos;
    for(const p of samples){if(Number.isFinite(p.ele)&&p.ele>-500&&p.ele<9000)profile.push({distance:(b.start||0)+(reversed?sourceMax-p.pos:p.pos),elevation:p.ele,point:geographic([p.x,p.y])});}
    covered+=b.length||0;
  }
  const mappedLength=Number(route.route?.length)||route.length;
  if(profile.length<3||covered/mappedLength<.98)return null;
  profile.sort((a,b)=>a.distance-b.distance);
  let up=0,down=0,anchor=profile[0].elevation;
  for(const p of profile.slice(1)){const d=p.elevation-anchor;if(Math.abs(d)>=3){if(d>0)up+=d;else down-=d;anchor=p.elevation;}}
  return {points:profile,ascent:Math.round(up/10)*10,descent:Math.round(down/10)*10,min:Math.min(...profile.map(p=>p.elevation)),max:Math.max(...profile.map(p=>p.elevation))};
}
export function filterRoutes(routes,filters) {
  return routes.filter(r=>{
    if(!r.paths.length||r.nearest.distance>filters.radius*1000)return false;
    if(filters.marked&&!r.marked)return false;
    if(filters.loops&&!r.loop)return false;
    if(!filters.longroutes&&['INT','NAT'].includes(r.group))return false;
    if(filters.length!=='all'){const [lo,hi]=filters.length.split('-').map(Number);if(r.length===null||r.length<lo*1000||r.length>=hi*1000)return false;}
    if(filters.ascent!=='all'){const [lo,hi]=filters.ascent.split('-').map(Number);if(r.ascent===null||r.ascent<lo||r.ascent>=hi)return false;}
    return true;
  });
}
export function escapeHTML(value) { return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]); }
export function safeURL(value) {try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)?u.href:null;}catch{return null;}}
export function toGPX(route) {
  const e=escapeHTML,segments=route.paths.map(p=>`<trkseg>${p.map(c=>`<trkpt lat="${c[1].toFixed(7)}" lon="${c[0].toFixed(7)}"/>`).join('')}</trkseg>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Balise" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>${e(route.name)}</name><copyright author="OpenStreetMap contributors"><license>https://opendatacommons.org/licenses/odbl/1-0/</license></copyright><link href="https://www.openstreetmap.org/relation/${route.id}"/></metadata><trk><name>${e(route.name)}</name><desc>${e(route.marking)}. Données OpenStreetMap via Waymarked Trails. Balisage non vérifié sur le terrain.</desc>${segments}</trk></gpx>`;
}
