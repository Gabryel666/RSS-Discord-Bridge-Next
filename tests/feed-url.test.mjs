import test from 'node:test';
import assert from 'node:assert/strict';
import '../docs/feed-url.js';
const {normalize,youtubeFeedFromHtml}=globalThis.RDBFeedUrl;
const id='UC_x5XG1OV2P6uZZ5FSM9Ttw';
test('converts repositories and preserves direct RSS/Atom addresses',()=>{
 assert.equal(normalize('https://github.com/Gabryel666/RSS-Discord-Bridge-Next').url,'https://github.com/Gabryel666/RSS-Discord-Bridge-Next/releases.atom');
 assert.equal(normalize('https://gitlab.com/group/sub/project/-/releases/v1').url,'https://gitlab.com/group/sub/project/-/releases.atom');
 assert.equal(normalize('https://gitlab.com/gitlab-org/gitlab/-/releases.atom').url,'https://gitlab.com/gitlab-org/gitlab/-/releases.atom');
 assert.equal(normalize('https://example.org/rss').url,'https://example.org/rss');
 assert.throws(()=>normalize('https://gitlab.com/group/project?rss_token=secret'));
});
test('YouTube direct channel, handle, video, and public feed metadata',()=>{
 assert.equal(normalize('https://www.youtube.com/channel/'+id+'/videos').url,'https://www.youtube.com/feeds/videos.xml?channel_id='+id);
 assert.equal(normalize('https://www.youtube.com/@GoogleDevelopers/videos').resolve,true);
 assert.equal(normalize('https://youtu.be/abcdefghijk').url,'https://www.youtube.com/watch?v=abcdefghijk');
 assert.equal(youtubeFeedFromHtml('<link rel="alternate" href="https://www.youtube.com/feeds/videos.xml?channel_id='+id+'">'),'https://www.youtube.com/feeds/videos.xml?channel_id='+id);
 assert.equal(youtubeFeedFromHtml('<meta itemprop="channelId" content="'+id+'">'),'https://www.youtube.com/feeds/videos.xml?channel_id='+id);
 assert.equal(youtubeFeedFromHtml('<link rel="alternate" href="https://evil.example/feeds/videos.xml?channel_id='+id+'">'),null);
});
