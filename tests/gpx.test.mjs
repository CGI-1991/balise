import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeRoute,toGPX} from '../dist/core.js';
import {distance} from '../dist/geometry.js';
import {parseGPX,matchTrail,collectRoutes,importedRoute,searchAreas} from '../dist/gpx.js';
import {followMark,followSections} from '../dist/follow.js';
import {editTrip,progress} from '../dist/outing.js';
import {entryKey,summaryOf,snapshot,legacyRows,createLibrary} from '../dist/library.js';
import {panelHTML,sheetHTML} from '../dist/panels.js';

const p=(x,y=0)=>[4+x/71475,50+y/111195];
const line=Array.from({length:51},(_,i)=>p(i*10));
const marked=(id,points)=>({id,key:'hiking:'+id,kind:'hiking',name:'Parcours '+id,marking:'Losange vert',
  paths:[points],tags:{'osmc:symbol':'green:white:green_diamond'}});
const a=marked(1,[p(0),p(200)]),b=marked(2,[p(300),p(500)]);
const imported=(routes=[a,b])=>importedRoute({line,name:'Ma balade <test>',profile:null},'hiking',{routes,partial:false},'abc');
test('reconnaissance sur des points décalés et dans le sens inverse',()=>{
  const trail=marked(1,[p(500,6),p(0,6)]),r=imported([trail]);
  assert.equal(r.coverage,100);assert.equal(r.pieces.length,1);
  assert.deepEqual(r.paths,[line]);assert.deepEqual(r.pieces[0].points,line);
});
test('un croisement, une route éloignée ou une courte variante ne deviennent pas un balisage',()=>{
  const r=imported([marked(1,[p(100,-300),p(100,300)]),marked(2,[p(0,20),p(500,20)]),marked(3,[p(120),p(150)])]);
  assert.equal(r.coverage,0);assert.equal(r.pieces.length,1);assert.ok(r.pieces[0].unknown);
  assert.match(panelHTML(r),/Suivre le GPX/);
});
test('deux chemins parallèles équidistants restent incertains',()=>{
  const r=imported([marked(1,[p(0,5),p(500,5)]),marked(2,[p(0,-5),p(500,-5)])]);
  assert.equal(r.coverage,0);
});
test('le chemin le plus proche prime sur un tracé parallèle décalé',()=>{
  const r=imported([marked(1,[p(0,-8),p(500,-8)]),marked(2,[p(0,1),p(500,1)])]);
  assert.equal(r.coverage,100);assert.equal(r.pieces[0].id,2);
});
test('les balisages superposés conservent le plus long sans basculement inutile',()=>{
  const r=imported([a,b,marked(3,[p(0),p(500)])]);
  assert.deepEqual(r.pieces.map(p=>p.id),[3]);assert.equal(r.coverage,100);
});
test('trois portions, le roadbook signale la portion inconnue et la trace reste identique',()=>{
  const r=imported();
  assert.deepEqual(r.pieces.map(p=>p.id),[1,undefined,2]);
  assert.ok(Math.abs(r.coverage-80)<=4);assert.equal(r.junctions[1].name,'Suivre le GPX');
  assert.equal(r.sourceRoutes.length,2);
  assert.deepEqual([r.pieces[0].points[0],...r.pieces.flatMap(p=>p.points.slice(1))],line);
  assert.match(sheetHTML(r),/Balisage non identifié/);assert.match(panelHTML(r),/GPX importé · Tracé ouvert/);
  assert.doesNotMatch(panelHTML(r),/retour au départ|Ma balade <test>|id="compose-add"/);
  const xml=toGPX(r);assert.equal(xml.match(/<trkseg>/g).length,1);assert.equal(xml.match(/<trkpt /g).length,line.length);
  assert.match(xml,/Ma balade &lt;test&gt;/);assert.match(xml,/relation\/1"/);assert.match(xml,/relation\/2"/);
});
test('le GPS suit les changements dans les deux sens y compris la portion sans balise',()=>{
  const r=imported(),reverse=editTrip(r,{reverse:true},line[0]);
  for(const [track,ids] of [[r,[1,undefined,2]],[reverse,[2,undefined,1]]]){
    const sections=followSections(track);
    for(const [i,d] of [60,250,450].entries()){
      const match=progress(track,{point:p(track===r?d:500-d),accuracy:5});
      assert.equal(followMark(sections,match.at).piece.id,ids[i]);
      if(i===0)assert.equal(match.next.name,'Suivre le GPX');
    }
  }
});
test('zones de recherche calculées sur la trace et nombre de requêtes borné',()=>{
  assert.equal(searchAreas(line).length,1);
  assert.ok(searchAreas(Array.from({length:24},(_,i)=>p(i*11000))).length<=8);
});
test('La Bresse, la relation VTT 13964440 est reconnue en totalité sur son GPX corrigé',async()=>{
  const raw=JSON.parse(readFileSync(new URL('./fixtures/la-bresse-mtb-13964440.json',import.meta.url)));
  const r=makeRoute(raw,raw,[6.86,48.015],'mtb'),line=r.paths[0],calls=[];
  const data=await collectRoutes(line,'mtb',{get:async(key,url)=>{
    calls.push(url);return key.startsWith('area:')?{results:[raw]}:raw;
  },signal:new AbortController().signal});
  assert.equal(data.partial,false);assert.equal(calls.filter(s=>s.includes('/details/')).length,1);
  assert.ok(calls.every(s=>s.startsWith('https://mtb.waymarkedtrails.org/')));
  const result=matchTrail(line,data.routes);
  assert.equal(result.covered,result.length);assert.equal(result.pieces.length,1);
  assert.equal(result.pieces[0].id,13964440);
});
test('absence de réseau, activité différente et données partielles',async()=>{
  const results=await collectRoutes(line,'mtb',{get:async()=>{throw Error('offline');},loaded:[a],signal:new AbortController().signal});
  assert.equal(results.partial,true);assert.equal(results.routes.length,0);
  const r=importedRoute({line,name:'Test'},'mtb',results,'abc');
  assert.equal(r.coverage,0);assert.match(panelHTML(r),/Recherche partielle/);assert.match(panelHTML(r),/id="follow-start"/);
});
test('déclarations XML externes refusées avant la lecture',()=>{
  assert.throws(()=>parseGPX('<!DOCTYPE gpx><gpx/>'),/interdites/);
});
test('index léger et sauvegarde complète indépendants du cache des parcours',()=>{
  const r=imported(),index=summaryOf(r),record=snapshot(r);
  assert.equal(entryKey(index),entryKey(record));assert.equal(index.paths,undefined);
  assert.equal(record.pieces.length,3);assert.equal(record.geometryAudit.paths,undefined);
  assert.deepEqual(record.paths,r.paths);assert.ok(distance(record.nearest.point,line[0])<.001);
});
test('anciens favoris et boucles restent lisibles si IndexedDB est bloqué',async()=>{
  const old={...imported(),imported:false},fav={...a,nearest:{point:line[0]},geometryAudit:{closed:false}};
  const store={getItem:k=>JSON.stringify([k.includes('loops')?old:fav])};
  assert.equal(legacyRows(store).length,2);
  const library=createLibrary(null,store);await library.ready;
  assert.equal(library.rows().length,2);
  assert.equal((await library.get('hiking:1')).id,1);assert.equal((await library.get('saved:abc')).pieces.length,3);
  await assert.rejects(library.save(fav));assert.equal(library.rows().length,2);
});
test('Bousval, les cinq balisages et la section exacte de 63 m sont retrouvés sans couper le GPX',async()=>{
  const {composeLoops}=await import('../dist/composer.js');
  const d=JSON.parse(readFileSync(new URL('../dist/data/genappe.json',import.meta.url)));
  const all=d.routes.map(q=>makeRoute(q.summary,q.detail,d.center));
  const rows=[21423020,21422440,21423019,21423021,21422441].map(id=>all.find(r=>r.id===id));
  const v=composeLoops(rows,d.center).variants[0],line=v.paths[0];
  const matches=await collectRoutes(line,'hiking',{get:async()=>({results:[]}),loaded:all,signal:new AbortController().signal});
  const result=importedRoute({line,name:'Bousval'},'hiking',matches,'test');
  assert.equal(result.coverage,100);
  assert.equal(result.sourceRoutes.length,5);
  const shared=result.pieces.find(p=>Math.round(p.length)===63);
  const owners=matches.routes.filter(r=>matchTrail(shared.points,[r]).covered>62);
  assert.deepEqual(new Set(owners.map(r=>r.name)),new Set(['La Falise','Arichot','Le Tour de Bousval']));
  assert.ok(owners.some(r=>r.id===shared.id));
  assert.deepEqual(matchTrail(line,matches.routes.toReversed()).pieces.map(p=>p.id),result.pieces.map(p=>p.id));
  assert.equal(result.junctions.length,result.pieces.length);
  assert.deepEqual(result.paths,v.paths);
  assert.equal(toGPX(result).match(/<trkseg>/g).length,1);
});
test('altitudes isolées du fichier préservées sans inventer les points manquants',async()=>{
  const {makeProfile}=await import('../dist/elevation.js');
  const r=imported(),samples=[];let d=0;
  line.forEach((point,i)=>{
    if(i)d+=distance(line[i-1],point);
    samples.push({point,distance:d,elevation:i===0?102:i===20?150:null});
  });
  r.profile=makeProfile([samples],'GPX');
  assert.equal(toGPX(r).match(/<ele>/g).length,2);
});
