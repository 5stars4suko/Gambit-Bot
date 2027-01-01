import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,configFor} from '../src/core.js';
import {sneakpeakChannel,sneakpeakPayload} from '../src/sneakpeak.js';
import {channelName} from '../src/presentation.js';
const guild='123456789012345678',other='123456789012345679';
const photo={url:'https://cdn.discordapp.com/attachments/123/456/preview.png?ex=abc',name:'preview.png',size:1000,contentType:'image/png'};
test('sneak peek destination is independently configured, with mapped setup channel as fallback',()=>{
 const s=defaults();assert.equal(sneakpeakChannel(s,guild),null);configFor(s,guild).channels['sneak-peaks']='mapped';assert.equal(sneakpeakChannel(s,guild),'mapped');configFor(s,guild).sneakpeakChannel='custom';assert.equal(sneakpeakChannel(s,guild),'custom');assert.equal(sneakpeakChannel(s,other),null);assert.equal(channelName('sneak-peaks'),'👀・sneak-peaks');
});
test('sneak peek sends exactly its fresh message and photo, suppresses mass mentions',()=>{
 const a=sneakpeakPayload('First peek @everyone',photo),b=sneakpeakPayload('Second peek',{...photo,url:'https://media.discordapp.net/attachments/123/789/new.webp',contentType:'image/webp'});
 assert.equal(a.content,'First peek @everyone');assert.deepEqual(a.allowedMentions,{parse:[]});assert.equal(a.files[0].name,'sneak-peek.png');assert.equal(b.content,'Second peek');assert.equal(b.files[0].name,'sneak-peek.webp');assert.notEqual(a.files[0].attachment,b.files[0].attachment);
});
test('empty, too long, missing, oversized, non-image and untrusted attachment rejected',()=>{
 assert.throws(()=>sneakpeakPayload('',photo));assert.throws(()=>sneakpeakPayload('a'.repeat(2001),photo));assert.throws(()=>sneakpeakPayload('Test'));assert.throws(()=>sneakpeakPayload('Test',{...photo,size:9*1024*1024}));assert.throws(()=>sneakpeakPayload('Test',{...photo,contentType:'application/pdf'}));assert.throws(()=>sneakpeakPayload('Test',{...photo,url:'https://example.com/image.png'}));
});
