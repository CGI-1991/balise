import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {repairPaths,pathLength,distance} from '../dist/geometry.js';
import {makeRoute,basesOf,geographic,toGPX} from '../dist/core.js';
import {panelHTML} from '../dist/panels.js';
import {samplePaths,makeProfile} from '../dist/elevation.js';

// OpenStreetMap relation 13964440, delivered by Waymarked Trails (ODbL).
const source=JSON.parse(readFileSync(new URL('./fixtures/la-bresse-mtb-13964440.json',import.meta.url),'utf8'));
const paths=basesOf(source.route).map(b=>b.geometry.coordinates.map(geographic));
const p=(x,y)=>[4+x*.001,50+y*.001],key=p=>p.map(x=>x.toFixed(7)).join(','),pair=(a,b)=>[key(a),key(b)].sort().join('|');
function onlySourceEdges(result,inputs){const allowed=new Set(inputs.flatMap(path=>path.slice(1).map((p,i)=>pair(path[i],p))));for(const path of result)for(let i=1;i<path.length;i++)assert.ok(allowed.has(pair(path[i-1],path[i])),'aucun raccord ajouté entre les chemins');}

test('La Bresse : les trois morceaux connectés deviennent une boucle unique sur les mêmes chemins',()=>{
  assert.equal(repairPaths(paths).paths.length,3);
  const fixed=repairPaths(paths,{circuit:true});
  assert.equal(fixed.paths.length,1);assert.equal(fixed.originalParts,3);assert.equal(fixed.closed,true);
  assert.ok(fixed.retraced>424&&fixed.retraced<426);
  assert.ok(Math.abs(fixed.length-12835.623842)<.01);
  onlySourceEdges(fixed.paths,paths);
});
test('La Bresse : carte, relief, fiche et GPX utilisent la même boucle corrigée',()=>{
  const r=makeRoute(source,source,[6.866,48.006],'mtb');
  assert.equal(r.loop,true);assert.equal(r.isContinuous,true);assert.equal(r.geometryAudit.corrected,true);
  const samples=samplePaths(r.paths,50);for(const section of samples)for(const sample of section)sample.elevation=600+sample.distance/1000;
  r.profile=makeProfile(samples,'fixture');
  const gpx=toGPX(r),html=panelHTML(r);
  assert.equal((gpx.match(/<trkseg>/g)||[]).length,1);
  assert.equal((gpx.match(/<trkpt /g)||[]).length,r.paths[0].length);
  assert.equal((gpx.match(/<ele>/g)||[]).length,r.paths[0].length);
  assert.ok(distance(r.paths[0][0],r.paths[0].at(-1))<.001);
  assert.ok(Math.abs(r.profile.points.at(-1).distance-r.length)<.01);
  assert.match(gpx,/425 mètres repris/);assert.match(html,/tracé corrigé/);assert.match(html,/Exporter le GPX/);
  assert.doesNotMatch(html,/Exporter un morceau|data-export-part/);
});
test('une approche courte, omise au retour dans la source, est reprise sur son chemin réel',()=>{
  const loop=[p(0,0),p(1,0),p(1,1),p(0,1),p(0,0)],spur=[p(0,0),p(-.1,0)];
  const fixed=repairPaths([loop,spur],{circuit:true});
  assert.equal(fixed.closed,true);assert.equal(fixed.corrected,true);
  assert.ok(Math.abs(fixed.retraced-pathLength(spur))<.001);onlySourceEdges(fixed.paths,[loop,spur]);
});
test('des composants réellement séparés ne sont pas réunis par proximité',()=>{
  const a=[p(0,0),p(1,0),p(1,1),p(0,0)],b=[p(1.05,0),p(2,0),p(2,1),p(1.05,0)],fixed=repairPaths([a,b],{circuit:true});
  assert.equal(fixed.components,2);assert.equal(fixed.continuous,false);assert.equal(fixed.corrected,undefined);onlySourceEdges(fixed.paths,[a,b]);
});
test('une longue branche ne provoque pas un retour automatique qui double la sortie',()=>{
  const a=[p(0,0),p(1,0),p(1,1),p(0,1),p(0,0)],b=[p(0,0),p(-5,0)],fixed=repairPaths([a,b],{circuit:true});
  assert.equal(fixed.corrected,undefined);assert.equal(fixed.closed,false);onlySourceEdges(fixed.paths,[a,b]);
});
test('un sens unique empêche la correction par reprise en sens inverse',()=>{
  const r=makeRoute(source,{...source,tags:{...source.tags,oneway:'yes'}},[6.866,48.006],'mtb');
  assert.equal(r.geometryAudit.corrected,undefined);assert.equal(r.paths.length,3);
  assert.throws(()=>toGPX(r),/aucun raccord fiable/);
  const html=panelHTML(r);assert.match(html,/disabled title=/);assert.doesNotMatch(html,/Exporter un morceau|data-export-part/);
});
