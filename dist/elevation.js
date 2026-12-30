import {distance,pathLength} from './geometry.js?v=2.4.0';
const usable=n=>Number.isFinite(n)&&n>-500&&n<9000;
export function samplePaths(paths,spacing=90,maximum=1600){
  const total=paths.reduce((s,p)=>s+pathLength(p),0),step=Math.max(spacing,total/maximum),sections=[];
  for(const path of paths){if(path.length<2){sections.push([]);continue;}let travelled=0,next=0;const section=[];
    for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],len=distance(a,b);while(next<=travelled+len&&section.length<maximum+2){const t=len?Math.max(0,Math.min(1,(next-travelled)/len)):0;section.push({distance:next,point:[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])],elevation:null});next+=step;}travelled+=len;}
    const last=section.at(-1);if(!last||travelled-last.distance>.01)section.push({distance:travelled,point:path.at(-1).slice(0,2),elevation:null});sections.push(section);
  }return sections;
}
export function makeProfile(sections,source){
  let offset=0,up=0,down=0,total=0,covered=0;const points=[];
  for(const section of sections){let anchor=null;for(let i=0;i<section.length;i++){const p=section[i];points.push({...p,distance:p.distance+offset,section:sections.indexOf(section)});if(i){const len=p.distance-section[i-1].distance;total+=len;if(usable(p.elevation)&&usable(section[i-1].elevation))covered+=len;}
      if(!usable(p.elevation)){anchor=null;continue;}if(anchor===null)anchor=p.elevation;const delta=p.elevation-anchor;if(Math.abs(delta)>=5){if(delta>0)up+=delta;else down-=delta;anchor=p.elevation;}}
    offset+=section.at(-1)?.distance||0;
  }
  const heights=points.map(p=>p.elevation).filter(usable);if(heights.length<2)return null;const coverage=total?covered/total:0;
  return {sections,points,source,coverage,partial:coverage<.98,ascent:coverage>=.98?Math.round(up/10)*10:null,descent:coverage>=.98?Math.round(down/10)*10:null,min:Math.min(...heights),max:Math.max(...heights)};
}
export function sourceProfile(route,data){
  if(!data?.segments)return null;const grid=new Map(),cell=p=>[Math.floor(p[0]/.002),Math.floor(p[1]/.002)];
  for(const segment of Object.values(data.segments))for(const p of segment.elevation||[]){if(!usable(p.ele))continue;const point=[p.x/6378137*180/Math.PI,(2*Math.atan(Math.exp(p.y/6378137))-Math.PI/2)*180/Math.PI],key=cell(point).join(',');if(!grid.has(key))grid.set(key,[]);grid.get(key).push({point,elevation:p.ele});}
  const sections=samplePaths(route.paths,50);for(const section of sections)for(const p of section){const [x,y]=cell(p.point);let nearest=null,dist=100;for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(const q of grid.get([x+dx,y+dy].join(','))||[]){const d=distance(p.point,q.point);if(d<dist){dist=d;nearest=q;}}if(nearest)p.elevation=nearest.elevation;}
  return makeProfile(sections,'Waymarked Trails · modèle de terrain');
}
export function altitudeAt(profile,pathIndex,along){
  const section=profile?.sections?.[pathIndex];if(!section?.length)return null;let lo=0,hi=section.length-1;while(lo+1<hi){const mid=(lo+hi)>>1;if(section[mid].distance<along)lo=mid;else hi=mid;}const a=section[lo],b=section[hi];
  if(Math.abs(along-a.distance)<.0001&&usable(a.elevation))return a.elevation;
  if(Math.abs(along-b.distance)<.0001&&usable(b.elevation))return b.elevation;
  if(!usable(a.elevation)||!usable(b.elevation))return null;const t=Math.max(0,Math.min(1,(along-a.distance)/(b.distance-a.distance||1)));return a.elevation+(b.elevation-a.elevation)*t;
}
