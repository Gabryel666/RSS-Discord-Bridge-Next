
import test from 'node:test';
import assert from 'node:assert/strict';
import '../docs/article-state.js';
const {blocked,sourceExcluded,summary}=globalThis.RDBArticleState;
test('article block and source URL filters are independent and precise',()=>{
 const a={key:'url:https://example.org/biographies/person',link:'https://example.org/biographies/person'};
 assert.equal(blocked({blockedArticles:[a.key]},a.key),true);
 assert.equal(blocked({},a.key),false);
 assert.equal(sourceExcluded({excludeUrl:['/biographies/']},a),true);
 assert.equal(sourceExcluded({excludeUrl:['/biographies/']},{link:'https://example.org/jeux/livre'}),false);
});
test('published state includes manual history and does not lose a previous successful delivery',()=>{
 assert.equal(summary({routes:[]}).status,'not-sent');
 assert.equal(summary({routes:[{destinationId:'x',deliveryStatus:'pending'}]}).status,'pending');
 const a={routes:[{destinationId:'x',deliveryStatus:'sent'}],manualDeliveries:[{destinationId:'y',status:'sent'},{destinationId:'y',status:'failed'}]};
 assert.equal(summary(a).sent,2);assert.equal(summary(a).status,'sent');
});

test('category exclusions are exact, case-insensitive, and take precedence over inclusions',()=>{
 const {sourceReason}=globalThis.RDBArticleState;
 const source={includeCategories:['Actualités'],excludeCategories:['Personnes']};
 assert.equal(sourceReason(source,{categories:['ACTUALITÉS']}),'');
 assert.match(sourceReason(source,{categories:['Actualités','personnes']}),/Catégorie exclue/);
 assert.match(sourceReason(source,{categories:['Actualités locales']}),/Catégorie requise/);
 assert.match(sourceReason(source,{}),/Catégorie requise/);
 assert.equal(sourceReason({excludeCategories:['Art']},{categories:['Articles']}),'');
});
test('editorial decisions use current routes, not historical route status; a single accepting destination keeps the article eligible',()=>{
 const {editorial}=globalThis.RDBArticleState;
 const source={id:'s',collectionIds:['tools']},article={key:'x',title:'Hermes canary',routes:[{status:'preview',deliveryStatus:'sent',destinationId:'d'}]};
 const cfg={rules:[{collectionIds:['tools'],destinationId:'d',exclude:['canary']}],destinations:[{id:'d'}]};
 assert.equal(editorial(cfg,source,article).status,'excluded');
 assert.match(editorial(cfg,source,article).reason,/canary/);
 assert.equal(summary(article).status,'sent');
 cfg.destinations.push({id:'other'});cfg.rules.push({collectionIds:['tools'],destinationId:'other'});
 assert.equal(editorial(cfg,source,article).status,'eligible');
 assert.equal(editorial(cfg,source,article).rejected.length,1);
 cfg.blockedArticles=['x'];assert.equal(editorial(cfg,source,article).status,'blocked');
});
test('detected categories are source-specific and merged case-insensitively',()=>{
 const {knownCategories}=globalThis.RDBArticleState;
 assert.deepEqual(knownCategories([{sourceId:'a',categories:['Actualités']},{sourceId:'a',categories:['ACTUALITÉS']},{sourceId:'b',categories:['Jeux']}],'a'),[{name:'Actualités',count:2}]);
});

test('multiple rules for one destination only reject the destination when all rules reject',()=>{
 const {editorial}=globalThis.RDBArticleState,source={id:'s',collectionIds:['tools']},article={title:'RC'};
 const cfg={rules:[{collectionIds:['tools'],destinationId:'d',exclude:['rc']},{sourceIds:['s'],destinationId:'d'}],destinations:[{id:'d'}]};
 const decision=editorial(cfg,source,article);assert.equal(decision.status,'eligible');assert.deepEqual(decision.rejected,[]);
});
