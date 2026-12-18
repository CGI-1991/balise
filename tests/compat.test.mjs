import test from 'node:test';
import assert from 'node:assert/strict';
import {openCacheDatabase,readCacheRecord,routeFitPadding} from '../dist/compat.js';

test('stockage absent : exploration possible sans cache',async()=>{assert.equal(await openCacheDatabase(undefined,10),null);});
test('stockage refusé en navigation privée : pas de rejet',async()=>{assert.equal(await openCacheDatabase({open(){throw new Error('SecurityError');}},10),null);});
test('ouverture IndexedDB bloquée : ne bloque pas le démarrage',async()=>{const request={};const p=openCacheDatabase({open(){return request;}},10);request.onblocked();assert.equal(await p,null);});
test('ouverture sans réponse : délai borné',async()=>{assert.equal(await openCacheDatabase({open(){return {}; }},10),null);});
test('ouverture tardive après expiration : base refermée',async()=>{const request={};let closed=0;const p=openCacheDatabase({open(){return request;}},5);assert.equal(await p,null);request.result={close(){closed++;}};request.onsuccess();assert.equal(closed,1);});
test('lecture sans réponse : retour au réseau sans attente infinie',async()=>{const db={transaction(){return{objectStore(){return{get(){return {};}};}};}};assert.equal(await readCacheRecord(db,'x',10),null);});
test('lecture disponible : valeur préservée',async()=>{const r={};const db={transaction(){return{objectStore(){return{get(){return r;}};}};}};const p=readCacheRecord(db,'x',20);r.result={time:1,data:{name:'Chemin'}};r.onsuccess();assert.deepEqual(await p,{time:1,data:{name:'Chemin'}});});
test('cadrage mobile sans marge latérale de panneau desktop',()=>{const compact=routeFitPadding(true,320,568);assert.equal(compact.paddingBottomRight[0],22);assert.ok(compact.paddingBottomRight[1]<568/4);const wide=routeFitPadding(false,1366,800);assert.equal(wide.paddingBottomRight[0],450);});
