import test from 'node:test';
import assert from 'node:assert/strict';
import {editTrip,locate,progress,watchTrip} from '../dist/outing.js';
import {makeProfile} from '../dist/elevation.js';
import {pathLength,distance} from '../dist/geometry.js';
import {toGPX} from '../dist/core.js';
import {followSections,followMark} from '../dist/follow.js';
import {panelHTML,symbolHTML} from '../dist/panels.js';
import {favorites,writeFavorite} from '../dist/favorites.js';

const A=[4,50],B=[4.01,50],C=[4.01,50.01],D=[4,50.01],M=[4.005,50];
function trip(path=[A,B,C,D,A]){
  const length=pathLength(path);
  const samples=path.map((point,i)=>({point,distance:pathLength(path.slice(0,i+1)),elevation:[100,200,140,110,100][i]}));
  const profile=makeProfile([samples],'terrain');
  return {id:42,key:'hiking:42',kind:'hiking',name:'Sentier',tags:{},marked:true,paths:[path],length,
    geometryAudit:{closed:distance(path[0],path.at(-1))===0,paths:[path]},nearest:{point:path[0],distance:0},
    profile,profileState:'loaded',ascent:profile.ascent,descent:profile.descent};
}
const piece=(key,points,start)=>({key,name:key,points,start,length:pathLength(points),end:start+pathLength(points),marking:key});
function combined(){
  const r=trip(),p=piece('A',[A,B,C],0),q=piece('B',[C,D,A],p.end);
  return {...r,kind:'composite',pieces:[p,q],junctions:[{distance:0,name:'Départ'},{distance:p.end,name:'Suivre B'}]};
}
test('nouveau départ projeté, boucle et longueur préservées, GPX et profil synchronisés',()=>{
  const r=trip(),updated=editTrip(r,{start:[4.005,49.9999]},A),line=updated.paths[0];
  assert.ok(distance(line[0],M)<.01);assert.deepEqual(line.at(-1),line[0]);
  assert.ok(Math.abs(r.length-updated.length)<.001);assert.deepEqual(r.paths[0][0],A);
  assert.ok(Math.abs(updated.profile.points[0].elevation-150)<.001);
  assert.equal(updated.profile.points.at(-1).elevation,updated.profile.points[0].elevation);
  const gpx=toGPX(updated);assert.equal((gpx.match(/<trkseg>/g)||[]).length,1);
  assert.match(gpx,/<trkseg><trkpt lat="50.0000000" lon="4.0050000"><ele>150.0/);
});
test('inversion du profil sur une ligne, départ et ascension adaptés',()=>{
  const r=trip([A,B,C]),out=editTrip(r,{reverse:true},A);
  assert.deepEqual(out.paths[0],[C,B,A]);assert.equal(out.nearest.point,C);
  assert.equal(out.ascent,r.descent);assert.equal(out.descent,r.ascent);
  assert.deepEqual(out.profile.points.map(p=>p.elevation),[140,200,100]);
  assert.deepEqual(editTrip(out,{reverse:true},A).paths,r.paths);
});
test('restrictions, coupures et extrémités ouvertes respectées',()=>{
  const r=trip();assert.throws(()=>editTrip({...r,directed:true},{reverse:true},A),/imposé/);
  assert.throws(()=>editTrip(trip([A,B]),{start:M},A),/fermées/);
  assert.throws(()=>editTrip({...r,paths:[[A,B],[C,D]]},{reverse:true},A),/discontinu/);
  assert.doesNotMatch(panelHTML({...r,directed:true}),/id="reverse-trip"/);
  assert.doesNotMatch(panelHTML(trip([A,B])),/id="move-start"/);
});
test('départ à une jonction existante, sans création d’arête nulle',()=>{
  for(const start of [A,B,C,D]){
    const r=editTrip(trip(),{start},A);assert.deepEqual(r.paths[0][0],start);
    assert.equal(r.paths[0].length,5);
  }
});
test('composition recalée et inversée, repères pour chaque changement de balisage',()=>{
  const r=editTrip(combined(),{start:M,reverse:true},A);
  assert.deepEqual(r.pieces.map(p=>p.key),['A','B','A']);
  assert.deepEqual(r.junctions.map(j=>j.point),[M,A,C]);
  assert.ok(Math.abs(r.pieces.at(-1).end-r.length)<.01);
  assert.deepEqual(r.paths[0],[M,A,D,C,B,M]);
  assert.equal((toGPX(r).match(/<wpt /g)||[]).length,3);
  assert.equal(r.junctions[0].distance,0);
});
test('position sur le tracé, distance restante et prochain balisage',()=>{
  const r=combined(),fix={point:M,accuracy:8};
  const m=progress(r,fix);assert.ok(m.gap<.01);assert.ok(Math.abs(m.remaining-(r.length-distance(A,M)))<.01);
  assert.equal(m.next.name,'Suivre B');assert.ok(Math.abs(m.next.distance-(r.pieces[0].end-m.at))<.01);
});
test('signal imprécis ou position éloignée, pas de distance restante supposée',()=>{
  const r=trip();for(const fix of [{point:M,accuracy:80},{point:[4.005,50.005],accuracy:4}]){
    const m=progress(r,fix);assert.equal(m.remaining,null);assert.equal(m.next,null);
  }
});
test('pas de confusion entre aller et retour au même point',()=>{
  const line=[A,B,C,B,A],r=trip(line);
  assert.equal(progress(r,{point:M,accuracy:5}).remaining,null);
  const home=locate(line,M,r.length-distance(M,A)-5);
  assert.ok(home.at>r.length/2);assert.ok(!home.ambiguous);
});
test('abonnement GPS arrêté une seule fois, réponses tardives ignorées',()=>{
  let send,fail,cleared=0,fixes=[],errors=[];
  const geo={watchPosition(ok,err,opts){send=ok;fail=err;assert.ok(opts.enableHighAccuracy);return 0;},clearWatch(id){assert.equal(id,0);cleared++;}};
  const stop=watchTrip(geo,x=>fixes.push(x),code=>errors.push(code));
  const point={coords:{latitude:50,longitude:4,accuracy:9},timestamp:123};
  send(point);fail({code:3});send(point);stop();stop();send(point);fail({code:1});
  assert.equal(cleared,1);assert.deepEqual(errors,[3]);assert.equal(fixes.length,2);
  assert.deepEqual(fixes[0],{point:A,accuracy:9,time:123});
});
test('permission GPS refusée, abandon de l’écoute',()=>{
  let fail,code,stops=0;
  const geo={watchPosition(ok,error){fail=error;return 34;},clearWatch(){stops++;}};
  watchTrip(geo,()=>{},x=>code=x);fail({code:1});fail({code:1});
  assert.equal(stops,1);assert.equal(code,1);
});
test('le favori conserve son sens et son départ sans historique GPS ni données de recherche',()=>{
  const store={getItem(){return this.value;},setItem(k,v){this.value=v;}};
  const first=trip(),r=editTrip(first,{start:M,reverse:true},A);
  writeFavorite(store,first);writeFavorite(store,{...r,gps:'privé',route:'brut'});
  const data=favorites(store);assert.equal(data.length,1);assert.equal(data[0].reversed,true);
  assert.deepEqual(data[0].paths,r.paths);assert.equal(data[0].profileState,'idle');
  assert.doesNotMatch(store.value,/privé|brut/);
  writeFavorite(store,r,true);assert.deepEqual(favorites(store),[]);
  store.value='malformé';assert.deepEqual(favorites(store),[]);assert.deepEqual(favorites(null),[]);
});
test('le déplacement du départ conserve les cumuls de relief de la même boucle',()=>{
  const original=trip(),moved=editTrip(original,{start:M},A);
  assert.equal(moved.ascent,original.ascent);assert.equal(moved.descent,original.descent);
});

test('suivi simple, même pictogramme que la fiche dès le départ et sans GPS',()=>{
  const r=trip();r.tags={'osmc:symbol':'green:white:green_diamond'};
  const sections=followSections(r);
  for(const at of [null,0,500,r.length]){
    const {piece,caption}=followMark(sections,at);
    assert.equal(caption,'');assert.equal(piece,r);
    assert.match(symbolHTML(piece),/<svg/);assert.ok(panelHTML(r).includes(symbolHTML(piece)));
  }
});
test('suivi combiné, balise actuelle distincte de la prochaine, dernière balise en cas de doute',()=>{
  const r=combined(),parts=followSections(r),[p,q]=parts;
  const start=followMark(parts,null);
  assert.equal(start.caption,'Départ');assert.equal(start.piece,p);
  assert.equal(followMark(parts,progress(r,{point:M,accuracy:6}).at).piece,p);
  assert.equal(followMark(parts,q.start-.1).piece,p);
  assert.equal(followMark(parts,q.start).piece,q);
  assert.equal(followMark(parts,r.length).piece,q);
  const lost=followMark(parts,progress(r,{point:M,accuracy:90}).at,q);
  assert.equal(lost.piece,q);assert.equal(lost.caption,'Dernière');
  assert.equal(followMark(parts,10,q).piece,p);
  const reversed=followSections(editTrip(r,{reverse:true},A));
  assert.equal(followMark(reversed,10).piece.key,'B');
});
test('liaisons en aller-retour et en composition, pictogramme de liaison distinct',()=>{
  const r=trip([A,B,C,D,C,B,A]);r.links=[{path:[C,B]}];
  const parts=followSections(r);
  assert.deepEqual(parts.map(p=>p.link),[false,true,false,true,false]);
  assert.equal(followMark(parts,parts[3].start+5).caption,'Liaison');
  const combo=combined();combo.pieces[1].link=true;
  const current=followMark(followSections(combo),combo.length-40);
  assert.equal(current.caption,'Liaison');assert.match(symbolHTML(current.piece),/Liaison cartographiée/);
});
