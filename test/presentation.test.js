import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,publicPlan,privatePlan,configFor} from '../src/core.js';
import {theme,categoryName,channelName,channelMatches,categoryMatches,getWelcome,welcomeText,welcomePayload,panelPayload,appButtons,appEmbed,em,field} from '../src/presentation.js';
const pub='123456789012345678',priv='123456789012345679',user='123456789012345680';
test('all planned channels have unique theme labels and recognize old names',()=>{
 for(const plan of [publicPlan,privatePlan]){
  const names=Object.values(plan).flat(),labels=names.map(channelName);assert.equal(labels.length,new Set(labels).size);
  for(const n of names){assert.ok(channelMatches(n,n));assert.ok(channelMatches(channelName(n),n));assert.ok(channelName(n).includes('・'));assert.ok(channelName(n).length<=100)}
  for(const c of Object.keys(plan)){assert.ok(categoryMatches('Gambit · '+c,c));assert.ok(categoryMatches(categoryName(c),c))}
 }
 assert.ok(privatePlan.information.includes('welcome'));
});
test('welcome configurations independent; legacy mapped channel and custom public template preserved',()=>{
 const s=defaults();configFor(s,pub).channels.welcome='old-public';configFor(s,priv).channels.welcome='old-private';
 s.config.welcome='Welcome custom {user}';
 assert.equal(getWelcome(s,pub).channel,'old-public');assert.equal(getWelcome(s,pub).message,'Welcome custom {user}');assert.equal(getWelcome(s,priv,true).channel,'old-private');assert.notEqual(getWelcome(s,priv,true).message,s.config.welcome);
 configFor(s,pub).welcome={channel:'new-public',message:'New {username}',enabled:false,ping:true};
 assert.deepEqual(getWelcome(s,pub),{channel:'new-public',message:'New {username}',enabled:false,ping:true});assert.equal(getWelcome(s,priv,true).enabled,true);assert.equal(getWelcome(s,priv,true).ping,false);
});
test('old stock welcome text upgrades without overriding custom text',()=>{
 const s=defaults();s.config.welcome='Welcome to Gambit SMP, {user}! Read the rules and apply when ready.';assert.match(getWelcome(s,pub).message,/Every fortune begins/);
 s.config.welcome='Custom';assert.equal(getWelcome(s,pub).message,'Custom');
});
test('welcome placeholders render and mention permissions do not allow mass pings',()=>{
 const member={id:user,username:'GambitPlayer',server:'Gambit SMP Private',memberCount:27,avatar:'https://example.com/avatar.png'};
 const cfg={channels:{rules:'123456789012345681',whitelist:'123456789012345682'}};
 const settings={message:'{user} {username} {server} {memberCount} {rules} {whitelist} @everyone {applications}',ping:true};
 const description=welcomeText(settings,member,cfg);assert.match(description,new RegExp('<@'+user+'>'));assert.match(description,/27/);assert.match(description,/<#123456789012345681>/);assert.match(description,/#applications/);
 const live=welcomePayload(settings,member,cfg);assert.equal(live.content,'<@'+user+'>');assert.deepEqual(live.allowedMentions,{parse:[],users:[user]});
 const preview=welcomePayload(settings,member,cfg,true);assert.equal(preview.content,undefined);assert.deepEqual(preview.allowedMentions,{parse:[]});
 const silent=welcomePayload({...settings,ping:false},member,cfg);assert.equal(silent.content,undefined);assert.deepEqual(silent.allowedMentions,{parse:[]});
});
test('all redesigned panels retain expected button IDs and safe payloads',()=>{
 const s=defaults();
 const expected={applications:['apply:video','apply:streamer','apply:written','apply:staff'],support:['ticket:open'],whitelist:[],status:[],leaderboards:[],'player-profiles':['profiles:entry']};
 for(const [key,ids] of Object.entries(expected)){const p=panelPayload(key,s);assert.equal(p.embeds.length,1);assert.ok(p.embeds[0].title);assert.deepEqual(p.components.flatMap(r=>r.components.map(c=>c.custom_id)),ids);assert.deepEqual(p.allowedMentions,{parse:[]});assert.ok(p.components.every(r=>r.components.length<=5))}
 assert.match(panelPayload('status',s).embeds[0].description,/OFFLINE/);
 const a={id:'xyz',status:'pending',user,type:'video',ign:'GambitPlayer',link:'https://example.com/v',details:'Example'};
 assert.equal(appButtons(a)[0].components.length,4);assert.equal(appEmbed(a).color,theme.gold);assert.deepEqual(appButtons({...a,status:'accepted'}),[]);
});
test('shared embed builder enforces Discord combined text limit',()=>{
 const e=em('x'.repeat(1000),'d'.repeat(5000),Array.from({length:30},()=>field('n'.repeat(256),'a'.repeat(1024))));
 assert.ok(e.title.length<=256);assert.ok(e.description.length<=4096);assert.ok(e.fields.length<=25);
 const length=e.title.length+e.description.length+e.author.name.length+e.footer.text.length+e.fields.reduce((sum,f)=>sum+f.name.length+f.value.length,0);
 assert.ok(length<=6000);
});

test('written review shows all answers with no video link field',()=>{
 const a={id:'written1',status:'pending',user,type:'written',ign:'GambitPlayer',answers:{why:'Why answer',contribution:'Contribution answer',activity:'Availability answer'}};
 const e=appEmbed(a);assert.ok(e.fields.some(f=>f.value==='Written Application'));assert.ok(e.fields.some(f=>f.value==='Why answer'));assert.ok(e.fields.some(f=>f.value==='Contribution answer'));assert.ok(e.fields.some(f=>f.value==='Availability answer'));assert.ok(!e.fields.some(f=>f.name==='Video / channel'));assert.equal(appButtons(a)[0].components.length,4);
});
