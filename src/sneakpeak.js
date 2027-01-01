/** Only the channel ID is persisted. Post content and image bytes are never written to the application database. */
export const sneakpeakChannel=(s,guildId)=>s.guilds?.[guildId]?.sneakpeakChannel??s.guilds?.[guildId]?.channels?.['sneak-peaks']??null;
const formats={'image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/gif':'gif'};
const maxBytes=8*1024*1024;
export function sneakpeakPayload(message,photo){
 const content=String(message??'').trim();
 if(!content)throw Error('Enter a sneak peek message.');
 if(content.length>2000)throw Error('The message must be 2000 characters or fewer.');
 if(!photo)throw Error('Attach a photo (PNG, JPG, WebP or GIF).');
 const extension=formats[String(photo.contentType??'').toLowerCase()];
 if(!extension)throw Error('The attachment must be a PNG, JPG, WebP or GIF image.');
 if(!Number.isFinite(photo.size)||photo.size<=0||photo.size>maxBytes)throw Error('The photo must be 8 MB or smaller.');
 let url;try{url=new URL(photo.url)}catch{throw Error('Invalid attachment URL.')}
 if(url.protocol!=='https:'||!['cdn.discordapp.com','media.discordapp.net','cdn.discordapp.net'].includes(url.hostname)||url.username||url.password||url.port)throw Error('Use a photo attached directly to this Discord command.');
 return {content,files:[{attachment:url.href,name:'sneak-peek.'+extension}],allowedMentions:{parse:[]}};
}
