import test from 'node:test';
import assert from 'node:assert/strict';
import {isOwnReleaseFeed,fetchOwnReleases} from '../engine/github-releases.mjs';
const repository='Owner/Repo',raw='https://github.com/Owner/Repo/releases.atom',token='test-token';
test('only exact current repository release URL is authenticated',()=>{
 assert.ok(isOwnReleaseFeed(raw,repository));
 for(const u of ['https://github.com/Other/Repo/releases.atom','https://github.com.evil.example/Owner/Repo/releases.atom','https://github.com/Owner/Repo/releases.atom?redirect=x','http://github.com/Owner/Repo/releases.atom','https://user@github.com/Owner/Repo/releases.atom'])assert.equal(isOwnReleaseFeed(u,repository),false);
});
test('own published release is converted, drafts skipped, notes not exposed',async()=>{
 const items=[{id:1,name:'Version 1',tag_name:'v1',draft:false,published_at:'2026-12-24T11:00:00Z',html_url:'https://github.com/Owner/Repo/releases/tag/v1',body:'private release notes'},
 {id:2,draft:true,published_at:'2026-12-24T11:00:00Z',html_url:'https://github.com/Owner/Repo/releases/tag/v2'},
 {id:3,draft:false,published_at:'2026-12-24T11:00:00Z',html_url:'https://example.org/release'}];
 const f=await fetchOwnReleases(raw,{}, {repository,token,get:async(url,params)=>{
  assert.equal(url,'https://api.github.com/repos/Owner/Repo/releases?per_page=30');assert.equal(params.headers.Authorization,'Bearer test-token');
  assert.equal(params.redirect,'error');return new Response(JSON.stringify(items),{status:200,headers:{etag:'"abc"'}});
 }});
 assert.equal(f.items.length,1);assert.equal(f.items[0].title,'Version 1');assert.equal(f.items[0].guid,'github-release:1');assert.equal(f.items[0].description.includes('private release notes'),false);assert.equal(f.etag,'"abc"');
});
test('conditional polling, missing token and foreign repository are safe',async()=>{
 const f=await fetchOwnReleases(raw,{etag:'"abc"'},{repository,token,get:async(_url,params)=>{assert.equal(params.headers['If-None-Match'],'"abc"');return new Response(null,{status:304})}});
 assert.equal(f.notModified,true);
 await assert.rejects(fetchOwnReleases(raw,{},{repository:'Other/Repo',token,get:async()=>assert.fail('foreign request')}));
 await assert.rejects(fetchOwnReleases(raw,{},{repository,token:'',get:async()=>assert.fail('without token')}));
});
