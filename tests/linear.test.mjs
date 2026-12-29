import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeRoute,mercator,toGPX} from '../dist/core.js';
import {makeProfile} from '../dist/elevation.js';
import {composeLoops,joiningRoutes,MAX_ROUTES} from '../dist/composer.js';
import {bridgeLinear,linearTrip,linearEligible} from '../dist/linear.js';
import {linkIndex,nodeKey} from '../dist/links.js';
import {favorites,writeFavorite} from '../dist/favorites.js';
import {panelHTML} from '../dist/panels.js';

const A=[4,50],B=[4.01,50],C=[4.01,50.01],D=[4,50.01],E=[4.0005,50],M=[4.0002,50.0001];
const route=(id,lines,tags={})=>{
  const d={id,name:'Trace '+id,tags:{roundtrip:'no',...tags},route:{main:lines.map(line=>({route_type:'base',geometry:{coordinates:line.map(mercator)}}))}};
  return makeRoute(d,d,A);
};
const coords=r=>r.paths[0].map(nodeKey);
function uniqueGPX(r){
  const g=toGPX(r);
  assert.equal(g.match(/<trkseg>/g)?.length,1);
  assert.equal(g.match(/<trkpt /g)?.length,r.paths[0].length);
  return g;
}
test('aller, retour et aller-retour réversibles avec profil, un seul demi-tour',()=>{
  const r=route(1,[[A,B,C]]);
  r.profile=makeProfile([r.paths[0].map((point,i)=>({point,distance:[0,715,r.length][i],elevation:[100,150,210][i]}))],'test');
  r.ascent=110;r.descent=0;
  const back=linearTrip(r,'back',A),both=linearTrip(back,'both',A);
  assert.deepEqual(coords(back),[C,B,A].map(nodeKey));
  assert.equal(back.ascent,0);assert.equal(back.descent,110);
  assert.match(uniqueGPX(back),/— Retour/);
  assert.deepEqual(coords(both),[A,B,C,B,A].map(nodeKey));
  assert.ok(Math.abs(both.length-r.length*2)<.01);
  assert.equal(both.ascent,110);assert.equal(both.descent,110);
  assert.match(uniqueGPX(both),/— Aller-retour/);
  assert.deepEqual(coords(linearTrip(both,'back',A)),coords(back));
  assert.deepEqual(coords(linearTrip(both,'out',A)),coords(r));
  assert.equal(panelHTML(both).match(/data-line-mode=/g).length,3);
});
test('profil chargé après le choix aller-retour, altitude interpolée au demi-tour',()=>{
  const r=route(1,[[A,B,C]]),both=linearTrip(r,'both',A);
  both.profile=makeProfile([[0,.9,1.1,2].map((d,i)=>({distance:d*r.length,elevation:[100,160,180,100][i]}))],'test');
  const simple=linearTrip(both,'out',A);
  assert.equal(simple.profile.sections[0].at(-1).distance,r.length);
  assert.equal(Math.round(simple.profile.sections[0].at(-1).elevation),170);
});
test('favori aller-retour rouvert puis rendu au sens initial',()=>{
  const r=route(2,[[A,B,C]]),store={setItem(k,v){this[k]=v;},getItem(k){return this[k];}};
  writeFavorite(store,linearTrip(r,'both',A));
  assert.deepEqual(coords(linearTrip(favorites(store)[0],'out',A)),coords(r));
});
test('micro-variante latérale sur un linéaire en désordre',()=>{
  const X=[4.005,50],Y=[4.006,50],Z=[4.0055,50.0003];
  const r=route(3,[[A,X],[Y,B],[X,Z,Y],[Y,X]]);
  assert.equal(r.geometryAudit.repairMethod,'linear-spine');
  assert.deepEqual(coords(r),[A,X,Y,B].map(nodeKey));assert.ok(linearEligible(r));
  assert.match(uniqueGPX(r),/branches alternatives/);
});
test('bifurcation importante, restrictions et boucle déclarée restent protégées',()=>{
  const r=route(3,[[A,B],[B,C],[B,[4.02,50]]]);
  assert.throws(()=>toGPX(r));assert.equal(linearEligible(r),false);
  const directed=route(4,[[A,B]],{'oneway:foot':'yes'});
  assert.throws(()=>linearTrip(directed,'both',A));assert.throws(()=>linearTrip(directed,'back',A));
  assert.equal(composeLoops([directed,route(5,[[B,C,A]])],A).variants.length,0);
  assert.equal(bridgeLinear(route(6,[[B,A],[E,D]],{roundtrip:'yes'}),linkIndex([route(7,[[E,M,A]])])),null);
});
const broken=route(10,[[B,A],[E,D]]),helper=route(11,[[E,M,A]]);
test('une coupure réelle est franchie par la courbe du chemin emprunté',()=>{
  const fixed=bridgeLinear(broken,linkIndex([broken,helper]));
  assert.deepEqual(coords(fixed),[B,A,M,E,D].map(nodeKey));
  assert.match(uniqueGPX(fixed),/relation\/11/);
  assert.match(uniqueGPX(linearTrip(fixed,'both',A)),/Liaison cartographiée/);
  const loop=composeLoops([fixed,route(12,[[D,C,B]])],B).variants[0];
  assert.ok(loop.pieces.some(p=>p.link));assert.match(uniqueGPX(loop),/relation\/11/);
  assert.doesNotMatch(panelHTML(loop),/undefined/);
});
test('aucune diagonale même si deux extrémités sont à 36 m',()=>{
  for(const rows of [[],[route(11,[[E,C,A]])],[{...helper,kind:'cycling'}],[{...helper,directed:true}],[route(11,[[E,M,A]],{access:'private'})]]){
    assert.equal(bridgeLinear(broken,linkIndex(rows)),null);
  }
  assert.throws(()=>toGPX(broken));
});
test('un raccord court sur une troisième trace rend les linéaires sélectionnables',()=>{
  const a=route(20,[[A,B]]),b=route(21,[[D,E]]);
  assert.equal(joiningRoutes([a],[b]).length,0);
  assert.deepEqual(joiningRoutes([a],[b],linkIndex([helper])),[b]);
});
test('boucle de deux linéaires par raccord cartographié avec points intermédiaires',()=>{
  const a=route(20,[[A,B,C]]),b=route(21,[[C,D,E]]);
  assert.equal(composeLoops([a,b],A).variants.length,0);
  const loop=composeLoops([a,b],A,{links:linkIndex([a,b,helper])}).variants[0];
  assert.ok(loop.linkLength>35&&loop.linkLength<50);assert.ok(coords(loop).includes(nodeKey(M)));
  assert.equal(loop.pieces.filter(p=>p.link).length,1);
  assert.equal(coords(loop)[0],coords(loop).at(-1));uniqueGPX(loop);
});
test('chaîne ouverte à deux puis boucle à trois, quatre et cinq parcours, refus à six',()=>{
  assert.equal(MAX_ROUTES,5);
  for(const poly of [[A,B,C,A],[A,B,C,D,A],[A,B,C,D,[3.995,50.005],A],[A,B,C,D,[3.995,50.005],[3.995,50],A]]){
    const rows=poly.slice(1).map((p,i)=>route(i+1,[[poly[i],p]]));
    assert.equal(composeLoops(rows.slice(0,2),A).variants.length,0);
    const variants=composeLoops(rows,A).variants;
    if(rows.length>5){assert.equal(variants.length,0);continue;}
    assert.equal(variants.length,1);assert.equal(variants[0].pieces.length,rows.length);
    uniqueGPX(variants[0]);
  }
});
const seed=JSON.parse(readFileSync(new URL('../dist/data/genappe.json',import.meta.url)));
const local=id=>{const {summary,detail}=seed.routes.find(r=>r.summary.id===id);return makeRoute(summary,detail,seed.center);};
test('Villers-la-Ville, liaison VLV6 puis boucle avec accès linéaire',()=>{
  const r=local(19735287),both=linearTrip(r,'both',seed.center);
  assert.equal(Math.round(both.length),7903);uniqueGPX(both);
  const loop=composeLoops([r,local(37793)],seed.center).variants[0];
  assert.equal(Math.round(loop.connectorLength),3252);
  assert.equal(Math.round(loop.length),9225);uniqueGPX(loop);
});
test('Bousval, trois boucles utilisant chacune les cinq balisages',()=>{
  const routes=[21423020,21422440,21423019,21423021,21422441].map(local);
  const {variants}=composeLoops(routes,seed.center,{links:linkIndex(routes)});
  assert.deepEqual(variants.map(r=>Math.round(r.length/100)),[94,151,242]);
  for(const loop of variants){
    assert.deepEqual(new Set(loop.pieces.map(p=>p.key)),new Set(routes.map(r=>r.key)));
    assert.equal(coords(loop)[0],coords(loop).at(-1));uniqueGPX(loop);
  }
});
