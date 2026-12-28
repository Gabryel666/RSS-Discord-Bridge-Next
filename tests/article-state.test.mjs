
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
