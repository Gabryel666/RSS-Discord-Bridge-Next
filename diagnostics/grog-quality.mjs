import {fetchFeed,fetchPageImage,downloadImage} from '../engine/fetch-feed.mjs';
import {selectArticleImage,formatDiscord} from '../engine/discord.mjs';
const feed=await fetchFeed('https://www.legrog.org/informations/syndication/accueil');
for(const a of feed.items.slice(0,6)){
 const before=a.imageUrl,first=await downloadImage(before);
 const selected=await selectArticleImage(a,{imageLoader:downloadImage,imageLookup:fetchPageImage});
 const payload=formatDiscord(a,{format:'components',imageLayout:'adaptive'});
 const items=payload.components[0].components;
 console.log('QUALITY',JSON.stringify({title:a.title,before,beforeDimensions:first?.dimensions,after:a.imageUrl,afterDimensions:selected?.dimensions,layout:items.some(c=>c.type===9)?'thumbnail':items.some(c=>c.type===12)?'wide':'no-image'}));
}
