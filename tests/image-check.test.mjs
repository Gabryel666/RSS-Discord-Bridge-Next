import test from 'node:test';
import assert from 'node:assert/strict';
import {isImageBytes} from '../engine/fetch-feed.mjs';
import {verifyArticleImage} from '../engine/image-check.mjs';
test('image probe identifies binary headers, not HTML or error pages',()=>{
 assert.ok(isImageBytes(Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0])));
 assert.equal(isImageBytes(Buffer.from('<html>error</html>')),false);
});
test('old article can be verified or refreshed with no Discord publication',async()=>{
 const article={link:'https://example.org/article',imageUrl:'https://example.org/old.png'};
 const result=await verifyArticleImage(article,{lookup:async()=> 'https://example.org/new.png',probe:async url=>url.endsWith('new.png')?{status:'verified',reason:'OK'}:{status:'unavailable',reason:'HTTP 404'}});
 assert.equal(result.status,'verified');assert.equal(article.imageUrl,'https://example.org/new.png');assert.equal(article.imageSource,'article');
});
