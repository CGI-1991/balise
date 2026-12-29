import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeRoute,filterRoutes,mercator,toGPX} from '../dist/core.js';
import {repairPaths,pathLength} from '../dist/geometry.js';
import {shapeLabel,identifyShape} from '../dist/shape.js';
import {joiningRoutes,composeLoops} from '../dist/composer.js';
import {panelHTML} from '../dist/panels.js';
import {loadSettings,saveSettings} from '../dist/preferences.js';

const p=(x,y)=>[4+x*.001,50+y*.001];
const A=p(0,0),B=p(1,0),C=p(1,1),D=p(0,1),square=[A,B,C,D,A];
const create=(paths,tags={})=>{
  const d={id:1,tags,route:{main:paths.map(line=>({route_type:'base',geometry:{coordinates:line.map(mercator)}}))}};
  return makeRoute(d,d,A);
};
const seed=JSON.parse(readFileSync(new URL('../dist/data/genappe.json',import.meta.url)));
const local=id=>{const {summary,detail}=seed.routes.find(r=>r.summary.id===id);return makeRoute(summary,detail,seed.center);};
test('géométrie fermée prioritaire sur une étiquette linéaire',()=>{
  const r=create([square],{roundtrip:'no'});assert.equal(r.form.shape,'loop');assert.equal(r.form.share,0);
});
test('retour sur le même trajet malgré une densité différente de points',()=>{
  const r=create([[A,B,C,p(1,.6),B,p(.75,0),A]]);
  assert.equal(r.form.shape,'return');assert.ok(r.form.share>.95);assert.equal(r.loop,false);
  assert.match(shapeLabel(r),/Aller-retour/);assert.match(panelHTML(r),/deux sens/);
});
test('un même circuit parcouru deux fois dans le même sens ne devient pas un aller-retour',()=>{
  assert.equal(identifyShape(repairPaths([[...square,...square.slice(1)]])).shape,'loop');
});
test('les passages répétés de la source survivent au réordonnancement',()=>{
  const E=p(1,2),r=create([[A,B],[C,E],[B,C],[E,C],[B,A],[C,B]]);
  assert.equal(r.form.shape,'return');assert.equal(r.geometryAudit.repairMethod,'source-order');
  assert.ok(Math.abs(r.length-2*pathLength([A,B,C,E]))<.01);
});
test('boucle avec accès long partagé distincte des deux autres catégories',()=>{
  const E=p(-2,0),r=create([[E,...square,E]]);
  assert.equal(r.form.shape,'mixed');assert.ok(r.form.share>.4&&r.form.share<.5);
  for(const shape of ['return','loop','linear','incomplete','mixed']){
    assert.equal(filterRoutes([r],{shape,radius:5,length:'all',ascent:'all'}).length,Number(shape==='mixed'));
  }
});
test('boucles de Genappe avec un écart de quelques mètres, aucun raccord ajouté',()=>{
  for(const id of [16855967,16850968,21391042]){
    const r=local(id);assert.equal(r.form.shape,'loop');assert.ok(r.form.near);
    assert.ok(r.form.gap>1&&r.form.gap<7);assert.equal(r.geometryAudit.closed,false);
    assert.match(panelHTML(r),/conserve cet écart/);
    const pts=toGPX(r).match(/<trkpt [^>]+>/g);assert.notEqual(pts[0],pts.at(-1));
  }
});
test('Monument Prussien reprend les 6 m existants sans couper à travers la carte',()=>{
  const r=local(16855641);
  assert.ok(r.geometryAudit.closed);assert.equal(r.form.shape,'loop');
  assert.equal(Math.round(r.geometryAudit.retraced),6);
});
test('aucune petite liaison, coupure ou boucle annoncée incomplète classée comme boucle fermée',()=>{
  assert.equal(create([[A,p(.1,0)]]).form.shape,'linear');
  assert.equal(create([[A,B,C]],{roundtrip:'yes'}).form.shape,'incomplete');
  const r=create([[A,B],[C,D]]);
  assert.equal(r.form.shape,'incomplete');assert.throws(()=>toGPX(r));
});
test('sans indication de boucle, seule une courte impasse est reprise',()=>{
  const paths=[square,[A,p(-.1,0)]];
  assert.ok(create(paths).geometryAudit.corrected);
  for(const tags of [{roundtrip:'no'},{from:'A',to:'B'},{'network:type':'node_network'},{'oneway:foot':'yes'}])assert.ok(!create(paths,tags).geometryAudit.corrected);
  assert.ok(!create([square,[A,p(-.7,0)]]).geometryAudit.corrected);
});
test('carte et calcul utilisent les mêmes tronçons même après déplacement du départ',()=>{
  const a=local(21423020),b=local(21422440);
  const c={...b,key:'other',sourcePaths:[[A,B]]};
  assert.deepEqual(joiningRoutes([a],[a,b,c,{...b,key:'restricted',directed:true}]),[b]);
  assert.equal(joiningRoutes([a,b,c],[b]).length,0);
  const result=composeLoops([a,b],seed.center);
  assert.deepEqual(result.variants.map(r=>Math.round(r.length)),[3439,4898,7724]);
  for(const r of result.variants){
    assert.equal((toGPX(r).match(/<trkseg>/g)||[]).length,1);
    assert.match(panelHTML(r),/changements de balisage/);
  }
  assert.equal(composeLoops([a,b,c],seed.center).variants.length,0);
});
test('une jonction en T réelle accepte une ligne, un croisement visuel seul est exclu',()=>{
  const a={key:'a',paths:[[A,B,C]]},b={key:'b',paths:[[D,B]]};
  assert.deepEqual(joiningRoutes([a],[b]),[b]);
  assert.deepEqual(joiningRoutes([a],[{...b,paths:[[p(.5,-1),p(.5,1)]]}]),[]);
  assert.deepEqual(joiningRoutes([a],[{...b,paths:[[C,B]]}]).map(r=>r.key),['b']);
});
test('fiche avec combinaison, suivi, export GPX et fiche hors ligne repliée',()=>{
  const html=panelHTML(create([square]));
  assert.doesNotMatch(html,/Garder le roadbook|modèle de secours|Exporter un morceau/);
  assert.match(html,/Combiner sur la carte/);assert.match(html,/Exporter le GPX/);assert.match(html,/id="follow-start"/);
  assert.match(html,/<details><summary>[^<]+<\/summary><button type="button" id="download-sheet"/);
});
test('réglages locaux validés, sans requête textuelle ni position ponctuelle',()=>{
  const input={};const find=id=>input[id]??={checked:true,value:'0',options:[{value:'mixed'},{value:'all'}]};
  const store={getItem(){return this.value;},setItem(k,v){this.value=v;}};
  find('shape').value='mixed';find('distance-hi').value='25';find('route-query').value='texte';
  saveSettings(store,find,'place=Genappe&r=9');find('shape').value='all';find('distance-hi').value='200';
  assert.equal(loadSettings(store,find),'place=Genappe&r=9');assert.equal(find('shape').value,'mixed');
  assert.equal(find('distance-hi').value,25);assert.doesNotMatch(store.value,/texte|gps/);
  store.value='{"shape":"bad"}';loadSettings(store,find);assert.equal(find('shape').value,'mixed');
  assert.equal(loadSettings(null,find),'');assert.doesNotThrow(()=>saveSettings(null,find,''));
});
