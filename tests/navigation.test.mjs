import test from 'node:test';
import assert from 'node:assert/strict';
import {sheetGesture,navigationSnapshot} from '../dist/navigation.js';

test('fiche tactile : un tap ou un petit déplacement ne ferme pas la fiche',()=>{
  for(const [x,y] of [[0,0],[4,12],[0,47],[18,-35]])assert.equal(sheetGesture(x,y,false),null);
});
test('fiche tactile : une diagonale horizontale ne devient pas une fermeture',()=>{
  assert.equal(sheetGesture(100,70,false),null);
  assert.equal(sheetGesture(-100,-80,true),null);
});
test('fiche tactile : glisser vers le haut ouvre, vers le bas réduit puis ferme',()=>{
  assert.equal(sheetGesture(8,-100,false),'expand');
  assert.equal(sheetGesture(8,100,true),'reduce');
  assert.equal(sheetGesture(8,100,false),'close');
});
test('historique : une entrée absente ou étrangère retourne à la carte',()=>{
  for(const value of [undefined,null,'foreign',{view:'invalid'}])assert.deepEqual(navigationSnapshot(value),{view:'map',detail:null,filters:false});
});
test('historique : une liste, sa fiche et les filtres sont des états restaurables',()=>{
  assert.deepEqual(navigationSnapshot({view:'list',detail:'123',filters:true}),{view:'list',detail:'123',filters:true});
  assert.deepEqual(navigationSnapshot({view:'compose',detail:123,filters:'true'}),{view:'compose',detail:null,filters:false});
});
