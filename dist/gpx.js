import {distance,pathLength} from './geometry.js?v=2.4.0';
import {makeProfile} from './elevation.js?v=2.5.0';
import {identifyShape} from './shape.js?v=2.5.0';
import {PIECE_COLOURS,LINK_COLOR} from './composer.js?v=2.4.1';
import {API,basesOf,geographic,mercator,markingText} from './core.js?v=2.5.0';

const children=(el,tag)=>Array.from(el?.children||[]).filter(n=>n.localName===tag&&n.namespaceURI===el.namespaceURI);
const first=(el,tag)=>children(el,tag)[0];
const value=(el,tag)=>first(el,tag)?.textContent.trim();
const number=s=>/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(s?.trim()||'')&&Number.isFinite(Number(s))?Number(s):null;
export function parseGPX(text,filename='Parcours.gpx'){
  if(/<!(?:doctype|entity)\b/i.test(text))throw Error('Déclarations externes interdites dans un GPX.');
  const doc=new DOMParser().parseFromString(text,'application/xml'),root=doc.documentElement;
  if(root?.localName!=='gpx'||doc.getElementsByTagNameNS('*','parsererror').length)throw Error('Fichier GPX illisible. Vérifiez le format XML.');
  const tracks=children(root,'trk'),routes=children(root,'rte');
  const segments=tracks.length?tracks.flatMap(t=>children(t,'trkseg').map(s=>children(s,'trkpt'))):routes.map(r=>children(r,'rtept'));
  if(segments.reduce((n,a)=>n+a.length,0)>60000)throw Error('Maximum 60 000 points par fichier.');
  const line=[],samples=[];
  let length=0;
  for(const segment of segments){
    for(let i=0;i<segment.length;i++){
      const n=segment[i],x=number(n.getAttribute('lon')),y=number(n.getAttribute('lat'));
      if(x===null||y===null||Math.abs(x)>180||Math.abs(y)>85)throw Error('Coordonnées GPS absentes ou hors de la carte.');
      const point=[x,y],previous=line.at(-1),d=previous?distance(previous,point):0;
      if(previous&&i===0&&d>.01)throw Error('Ce GPX contient des tronçons séparés. Choisissez une trace continue pour éviter un raccord à vol d’oiseau.');
      if(previous&&d<.001)continue;
      if(previous&&Math.abs(previous[0]-x)>180)throw Error('La traversée du méridien 180° est indisponible.');
      length+=d;
      const ele=number(value(n,'ele'));
      samples.push({point,distance:length,elevation:ele!==null&&ele>-500&&ele<9000?ele:null});
      line.push(point);
    }
  }
  if(line.length<2)throw Error('Aucun tracé dans ce fichier. Choisissez un GPX avec une trace ou un itinéraire.');
  const name=value(tracks[0]||routes[0],'name')||value(first(root,'metadata'),'name')||value(root,'name')||filename.replace(/\.gpx$/i,'')||'Mon parcours';
  return {line,name:name.slice(0,120),profile:makeProfile([samples],'Altitudes du GPX')};
}

// Query the route corridor independently of the current search and its filters.
// A bounded number of small areas keeps both long and dense searches finite.
export function searchAreas(line){
  const boxes=[],step=Math.max(12000,pathLength(line)/8);
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity,along=0;
  function add(p){
    minX=Math.min(minX,p[0]);minY=Math.min(minY,p[1]);maxX=Math.max(maxX,p[0]);maxY=Math.max(maxY,p[1]);
  }
  function finish(){
    const dx=.003/Math.cos((minY+maxY)*Math.PI/360);
    boxes.push([...mercator([Math.max(-180,minX-dx),Math.max(-85,minY-.003)]),...mercator([Math.min(180,maxX+dx),Math.min(85,maxY+.003)])]);
    minX=minY=Infinity;maxX=maxY=-Infinity;
  }
  for(let i=0;i<line.length;i++){
    add(line[i]);if(i)along+=distance(line[i-1],line[i]);
    if(i<line.length-1&&along>=step* (boxes.length+1)&&boxes.length<7){finish();add(line[i]);}
  }
  finish();return boxes;
}

function source(summary,detail,kind){
  const tags=detail.tags||{};
  if(['proposed','abandoned','disused'].includes(tags.state)||tags.proposed==='yes'||tags.signposted==='no'||tags.trailblazed==='no'||tags['osmc:symbol']==='none')return;
  if(kind==='snowshoe'&&!/(^|;)(snowshoe|hike)(;|$)/.test(tags['piste:type']||''))return;
  if(!(tags['osmc:symbol']||tags.symbol||tags['symbol:fr']||tags.signposted==='yes'||tags.trailblazed==='yes'||tags['network:type']==='node_network'||summary.symbol_id&&summary.symbol_id!=='None'))return;
  const paths=basesOf(detail.route).map(b=>b.geometry.coordinates.map(geographic));
  return {key:kind+':'+summary.id,id:summary.id,kind,name:detail.name||summary.name||tags.name||summary.ref||'Parcours balisé',
    ref:summary.ref||tags.ref,marking:markingText(tags),symbol_id:summary.symbol_id,tags,paths};
}

export async function collectRoutes(line,kind,{get,loaded=[],signal,report}){
  const rows=new Map(),pending=new Map();
  let partial=false,done=0;
  for(const r of loaded){
    if(r.kind!==kind||!r.marked||!r.bases?.length)continue;
    const candidate=source(r,{tags:r.tags,route:{main:r.bases}},kind);
    if(candidate)rows.set(r.id,candidate);
  }
  const base=API[kind],boxes=searchAreas(line);
  for(const box of boxes){
    if(signal.aborted)break;
    const url=base+'/list/by_area?bbox='+box.map(x=>x.toFixed(2)).join(',')+'&limit=100&locale=fr';
    try{
      const data=await get('area:'+url,url);
      if(data.results.length>=100)partial=true;
      for(const r of data.results)if(r.type==='relation'&&Number.isInteger(r.id)&&!rows.has(r.id))pending.set(r.id,r);
    }catch{partial=true;}
  }
  const queue=[...pending.values()].slice(0,60);
  if(pending.size>queue.length)partial=true;
  const count=queue.length;
  async function worker(){
    while(queue.length&&!signal.aborted){
      const summary=queue.shift(),id=summary.id;
      try{
        const detail=await get('detail:'+kind+':'+id,base+'/details/relation/'+id+'?locale=fr');
        const candidate=source(summary,detail,kind);
        if(candidate)rows.set(id,candidate);
      }catch{partial=true;}
      if(!signal.aborted)report?.(++done,count);
    }
  }
  await Promise.all([worker(),worker(),worker()]);
  return {routes:[...rows.values()],partial:partial||signal.aborted};
}

// Use the GPX as the reference. Never snap, splice or move its vertices.
// Only index cells along the GPX, even if a relation spans a country.
export function matchTrail(line,routes){
  const origin=line[0],scale=111195,cos=Math.cos(origin[1]*Math.PI/180),cell=64;
  const xy=p=>[(p[0]-origin[0])*scale*cos,(p[1]-origin[1])*scale];
  const key=(x,y)=>Math.floor(x/cell)+','+Math.floor(y/cell);
  const grid=new Map(),edges=[];
  let length=0;
  const spacing=Math.max(14,pathLength(line)/35000);
  for(let i=1;i<line.length;i++){
    const [x,y]=xy(line[i-1]),[u,v]=xy(line[i]),dx=u-x,dy=v-y,len=Math.hypot(dx,dy),size=distance(line[i-1],line[i]);
    const n=Math.max(1,Math.ceil(size/spacing)),samples=[];
    for(let j=0;j<n;j++){
      const t=(j+.5)/n,a=x+t*dx,b=y+t*dy,k=key(a,b);
      if(!grid.has(k))grid.set(k,[]);
      samples.push([a,b,k]);
    }
    edges.push({samples,ux:dx/len,uy:dy/len,size,start:length});length+=size;
  }
  const add=(a,b,r)=>{
    const [x,y]=a,dx=b[0]-x,dy=b[1]-y,len=Math.hypot(dx,dy);
    if(!len||!Number.isFinite(len)||len>30000)return;
    const edge={x,y,dx,dy,len,r},steps=Math.ceil(len/32);
    let last;
    for(let i=0;i<=steps;i++){
      const X=Math.floor((x+dx*i/steps)/cell),Y=Math.floor((y+dy*i/steps)/cell);
      if(last===X+','+Y)continue;
      last=X+','+Y;
      for(let h=-1;h<=1;h++)for(let k=-1;k<=1;k++){
        const bucket=grid.get((X+h)+','+(Y+k));
        if(bucket&&bucket.at(-1)!==edge)bucket.push(edge);
      }
    }
  };
  for(const r of routes)for(const path of r.paths){
    let prev=null;
    for(const p of path){const point=xy(p);if(prev)add(prev,point,r);prev=point;}
  }
  // Aggregate perpendicular distances on each original edge. An isolated
  // intersection, transverse path or tiny detour is not a marking change.
  for(const edge of edges){
    const hits=new Map();
    for(const [x,y,k] of edge.samples){
      const nearest=new Map();
      for(const s of grid.get(k)){
        if(Math.abs(s.dx*edge.ux+s.dy*edge.uy)<.86*s.len)continue;
        const along=((x-s.x)*s.dx+(y-s.y)*s.dy)/s.len;
        if(along < -3||along>s.len+3)continue;
        const t=Math.max(0,Math.min(1,along/s.len));
        const d=Math.hypot(x-s.x-t*s.dx,y-s.y-t*s.dy);
        if(d<=14&&d<(nearest.get(s.r)?.d??Infinity))nearest.set(s.r,{d,x:s.x+t*s.dx,y:s.y+t*s.dy});
      }
      // A shared line can carry several markings. Two distinct parallel
      // lines on either side of the fix are genuinely ambiguous.
      let closest;
      for(const p of nearest.values())if(!closest||p.d<closest.d)closest=p;
      if(nearest.size>1&&[...nearest.values()].some(p=>p.d-closest.d<2.5&&Math.hypot(p.x-closest.x,p.y-closest.y)>5)){
        edge.ambiguous=true;continue;
      }
      for(const [r,{d}] of nearest){
        const hit=hits.get(r)||{n:0,d:0};hit.n++;hit.d+=d;hits.set(r,hit);
      }
    }
    edge.choices=new Map();
    for(const [r,h] of hits)if(h.n>=edge.samples.length*.85)edge.choices.set(r,h.d/h.n);
  }
  // Absorb a few metres of noisy GPS heading between two matches, never
  // cross an ambiguous location or a competing way.
  for(let i=1;i<edges.length-1;i++){
    if(edges[i].choices.size||edges[i].ambiguous)continue;
    let j=i,d=0;
    while(j<edges.length&&!edges[j].choices.size&&!edges[j].ambiguous&&d<=18)d+=edges[j++].size;
    if(d<=18&&j<edges.length){
      for(const r of edges[i-1].choices.keys())if(edges[j].choices.has(r)){
        for(let k=i;k<j;k++)edges[k].choices.set(r,10);
      }
    }
    i=j-1;
  }
  // Prefer one shared marking for the longest stretch. Do not select a
  // distant parallel path over a closer one just to extend the current run.
  let runs=new Map();
  for(let i=edges.length-1;i>=0;i--){
    const edge=edges[i],next=new Map();
    const best=Math.min(...edge.choices.values());
    for(const [r,d] of edge.choices){
      if(d>best+3)continue;
      const old=runs.get(r),span=(old?.span||0)+edge.size;
      next.set(r,{span,error:(old?.error||0)+d*edge.size,count:(old?.count||0)+1});
    }
    edge.runs=next;runs=next;
  }
  const pieces=[],colours=new Map();
  let active=null,covered=0;
  for(let i=0;i<edges.length;i++){
    const edge=edges[i];
    if(!edge.runs.has(active)){
      active=null;let score=-Infinity;
      for(const [r,run] of edge.runs){
        const mean=run.error/run.span;
        const minimum=mean<=1&&run.count>=3?40:80;
        if(run.span<Math.min(minimum,Math.max(35,length*.6))||mean>10)continue;
        const s=run.span/(1+mean*.12);
        // Tie-break on a stable relation ID, independent of response order.
        if(s>score+.001||Math.abs(s-score)<=.001&&r.id<active.id){active=r;score=s;}
      }
    }
    if(active)covered+=edge.size;
    const id=active?.key||'unknown';
    if(pieces.at(-1)?.key!==id){
      if(active&&!colours.has(id))colours.set(id,PIECE_COLOURS[colours.size%PIECE_COLOURS.length]);
      const info=active?{id:active.id,kind:active.kind,tags:active.tags,name:active.name,ref:active.ref,symbol_id:active.symbol_id,marking:active.marking,color:colours.get(id)}:
        {unknown:true,tags:{},name:'Suivre le GPX',marking:'Balisage non identifié',color:LINK_COLOR};
      pieces.push({...info,key:id,points:[line[i]],start:edge.start,length:0});
    }
    const p=pieces.at(-1);p.points.push(line[i+1]);p.length+=edge.size;p.end=edge.start+edge.size;
  }
  return {pieces,covered,length};
}

export function importedRoute(track,kind,results,id){
  const {name,line,profile}=track,{pieces,covered,length}=matchTrail(line,results.routes);
  const paths=[line],closed=distance(line[0],line.at(-1))<.01;
  const geometryAudit={closed,continuous:true,paths,length,components:1};
  const form=identifyShape(geometryAudit);
  const sources=new Map();
  for(const p of pieces)if(!p.unknown)sources.set(p.key,{id:p.id,kind:p.kind,name:p.name});
  const coverage=covered===length?100:Math.min(99,Math.round(100*covered/length));
  const junctions=pieces.map((p,i)=>({point:p.points[0],distance:p.start,name:i?(p.unknown?p.name:'Suivre '+p.name):'Départ',marking:p.marking,color:p.color}));
  return {id,key:id,savedID:id,kind:'composite',imported:true,activity:kind,name,paths,pieces,coverage,partialSearch:results.partial,
    marking:coverage+' % du tracé avec balisage identifié',marked:covered>0,tags:{},sourceRoutes:[...sources.values()],junctions,
    geometryAudit,form,loop:['loop','mixed'].includes(form.shape),length,nearest:{point:line[0],distance:0},isContinuous:true,
    profile,profileState:profile?'loaded':'idle',ascent:profile?.ascent??null,descent:profile?.descent??null};
}
