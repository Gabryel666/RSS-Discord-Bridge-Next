import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {collectionRequest} from '../engine/collection-request.mjs';
test('every automatic GitHub trigger ignores force and source inputs',()=>{
 for(const event of ['schedule','push','release','repository_dispatch','pull_request']){
  assert.deepEqual(collectionRequest({event,forceInput:'true',sourceInput:'fix',args:['--force','--source-id','fix']}),{force:false,sourceId:null});
 }
});
test('manual GitHub dispatch is normal by default and requires explicit force',()=>{
 assert.deepEqual(collectionRequest({event:'workflow_dispatch'}),{force:false,sourceId:null});
 assert.deepEqual(collectionRequest({event:'workflow_dispatch',forceInput:'false',sourceInput:'fix'}),{force:false,sourceId:'fix'});
 assert.deepEqual(collectionRequest({event:'workflow_dispatch',forceInput:'true',sourceInput:'fix'}),{force:true,sourceId:'fix'});
 assert.deepEqual(collectionRequest({event:'workflow_dispatch',forceInput:true}),{force:true,sourceId:null});
});
test('local CLI can explicitly force a feed and missing source input is rejected',()=>{
 assert.deepEqual(collectionRequest({args:['--delivery','--force','--source-id','fix']}),{force:true,sourceId:'fix'});
 assert.throws(()=>collectionRequest({args:['--source-id','--force']}),/identifiant/);
});
test('workflow does not automatically collect on release or engine push, nor attach --force to automatic commands',async()=>{
 const yaml=await readFile(new URL('../.github/workflows/collect.yml',import.meta.url),'utf8');
 assert.doesNotMatch(yaml,/^  release:|^\s*- 'engine\/\*\*'|--force/m);
 assert.match(yaml,/workflow_dispatch:\s+inputs:\s+force:/);
 assert.match(yaml,/FORCE_COLLECTION:.*inputs\.force/);
 assert.match(yaml,/COLLECTION_SOURCE_ID:.*inputs\.source_id/);
 assert.match(yaml,/- 'config\/live\.json'/);
});
