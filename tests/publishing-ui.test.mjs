import test from 'node:test';
import assert from 'node:assert/strict';
import '../docs/publishing.js';
const {status,start,pause,beforeChangingDestinations,routeMode}=globalThis.RDBDelivery;
const old='2026-12-24T10:00:00Z', now='2026-12-24T11:00:00Z';
const config=()=>({settings:{publishEnabled:true,publishSince:old},sources:[{id:'a',collectionIds:['c'],enabled:true}],destinations:[{id:'one',enabled:true}],rules:[{id:'rule',sourceIds:[],collectionIds:['c'],destinationId:'one',mode:'simulation',enabled:true}]});
test('legacy active toggle with zero automatic routes is not shown as started',()=>{
 const c=config();assert.equal(status(c).started,false);assert.equal(status(c).configured,1);
});
test('start directly enables chosen destinations, controls future articles and pause preserves them',()=>{
 const c=config();assert.equal(start(c,now),true);assert.equal(status(c).started,true);
 assert.equal(c.settings.publishSince,now);assert.equal(c.rules[0].mode,'auto');assert.equal(c.rules[0].publishSince,now);
 pause(c);assert.equal(status(c).started,false);assert.equal(c.rules[0].mode,'auto');
 start(c,'2026-12-25T10:00:00Z');assert.equal(c.settings.publishSince,'2026-12-25T10:00:00Z');
});
test('merely editing a legacy configuration does not start publications',()=>{
 const c=config();beforeChangingDestinations(c);assert.equal(c.settings.publishEnabled,false);
 assert.deepEqual(routeMode(c.rules[0],now),{mode:'auto',publishSince:now});assert.equal(c.settings.publishEnabled,false);
});
test('active existing routes retain their date when editing',()=>{
 const c=config();start(c,now);beforeChangingDestinations(c);assert.equal(c.settings.publishEnabled,true);
 assert.deepEqual(routeMode(c.rules[0],old),{mode:'auto'});
});
test('no enabled destination or source prevents start',()=>{
 const c=config();c.destinations[0].enabled=false;assert.equal(start(c,now),false);
 c.destinations[0].enabled=true;c.sources[0].enabled=false;assert.equal(start(c,now),false);
});
test('partial legacy mode requires explicit start and preserves previous active window',()=>{
 const c=config();c.rules.push({...c.rules[0],id:'auto',mode:'auto',publishSince:old});
 assert.equal(status(c).partial,true);start(c,now);
 assert.equal(c.settings.publishSince,old);assert.equal(status(c).started,true);assert.equal(c.rules[0].publishSince,now);
});
