import {distance} from './geometry.js?v=2.4.0';

// Compare before moving the starting point. Each metre counts in both
// directions, so a walk entirely retracing its steps scores 100%.
// Short samples also match an edge split differently in the reverse direction.
// This tolerance is ONLY for the label. It never joins or moves GPX points.
export function oppositeShare(path,length){
  if(!length||path.length<3)return 0;
  const scale=111195,cos=Math.cos(path[0][1]*Math.PI/180);
  const grid=new Map(),cell=5,step=Math.max(4,length/25000);
  let paired=0;
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=(b[0]-a[0])*cos*scale,dy=(b[1]-a[1])*scale;
    const size=Math.hypot(dx,dy);if(!size)continue;
    const n=Math.ceil(size/step),weight=distance(a,b)/n;
    for(let j=0;j<n;j++){
      const t=(j+.5)/n,x=(a[0]-path[0][0])*cos*scale+t*dx,y=(a[1]-path[0][1])*scale+t*dy;
      const col=Math.floor(x/cell),row=Math.floor(y/cell),u=dx/size,v=dy/size;
      let best,score=Infinity;
      for(let h=-1;h<=1;h++)for(let k=-1;k<=1;k++){
        const bucket=grid.get((col+h)+','+(row+k));if(!bucket)continue;
        for(const q of bucket){
          if(q.used||u*q.u+v*q.v>-.94)continue;
          const sx=x-q.x,sy=y-q.y,d=sx*sx+sy*sy;
          if(d<score&&d<=16&&Math.abs(sx*v-sy*u)<2.5){best=q;score=d;}
        }
      }
      if(best){best.used=true;paired+=weight+best.weight;}
      else {const key=col+','+row;if(!grid.has(key))grid.set(key,[]);
        const bucket=grid.get(key);if(bucket.length<32)bucket.push({x,y,u,v,weight});}
    }
  }
  return Math.min(1,paired/length);
}
export function identifyShape(audit,tags={}){
  const {paths,closed,continuous,length}=audit;
  const announced=tags.roundtrip==='yes'||!!tags.from&&tags.from===tags.to;
  if(!continuous||audit.invalid)return {shape:'incomplete',announced};
  const line=paths[0],gap=distance(line[0],line.at(-1));
  const near=!closed&&length>=300&&gap<=Math.min(20,.01*length);
  if(!closed&&!near){
    const uncertain=announced||length>=500&&gap<=Math.min(250,.05*length);
    return {shape:uncertain?'incomplete':'linear',gap,announced};
  }
  const share=oppositeShare(line,length);
  return {shape:share>=.70?'return':share>=.25?'mixed':'loop',share,near,gap,announced};
}
export function shapeLabel(r){
  if(r.imported)return 'GPX importé · '+(r.form?.shape==='return'?'Aller-retour':r.geometryAudit.closed?'Boucle':'Tracé ouvert');
  if(r.kind==='composite')return 'Boucle combinée';
  const s=r.form||{};
  if(s.shape==='incomplete')return s.announced?'Boucle annoncée · à vérifier':'Tracé à vérifier';
  if(s.shape==='linear')return r.tags['network:type']==='node_network'?'Liaison points-nœuds':'Linéaire';
  const name=s.shape==='return'?'Aller-retour':s.shape==='mixed'?'Boucle avec aller-retour':'Boucle';
  if(s.near)return name+' · écart '+Math.ceil(s.gap)+' m';
  return r.geometryAudit?.corrected?name+(s.shape==='return'?' corrigé':' corrigée'):name;
}
