import test from 'node:test';
import assert from 'node:assert/strict';
import {Store} from '../src/store.js';
import {defaults,createApplication,reviewApplication,interviewNextAt,interviewMessage,INTERVIEW_COOLDOWN_MS,now} from '../src/core.js';
import {appEmbed,appButtons} from '../src/presentation.js';
const applicant={user:'123456789012345678',type:'written',ign:'GambitPlayer',answers:{why:'Join the community.',contribution:'Make stories.',activity:'Weekly.'}};
const staff='123456789012345679',staff2='123456789012345680',guild='123456789012345681',voice='123456789012345682';
test('interview sends an immediate request and can be requested again after one hour',()=>{
 const s=defaults(),a=createApplication(s,applicant),first=reviewApplication(s,a.id,staff,'interview');
 assert.equal(first.status,'interview');assert.equal(first.interviewDelivery,'pending');assert.equal(first.interviewAt,null);
 assert.equal(interviewNextAt(first)-first.interviewLastRequestedAt,INTERVIEW_COOLDOWN_MS);
 assert.throws(()=>reviewApplication(s,a.id,staff,'interview'),/cooldown/);
 assert.throws(()=>reviewApplication(s,a.id,staff2,'interview'),/cooldown/);
 first.interviewLastRequestedAt=now()-INTERVIEW_COOLDOWN_MS;
 const again=reviewApplication(s,a.id,staff2,'interview');assert.equal(again.id,a.id);assert.equal(Object.keys(s.applications).length,1);assert.equal(again.reviewer,staff2);assert.ok(interviewNextAt(again)>now());
 reviewApplication(s,a.id,staff2,'accept');assert.throws(()=>reviewApplication(s,a.id,staff,'interview'),/closed/);
});
test('simultaneous reviewer clicks are serialized and only one invitation is eligible',async()=>{
 const store=new Store();const a=await store.tx(s=>createApplication(s,applicant));
 const outcomes=await Promise.allSettled([store.tx(s=>reviewApplication(s,a.id,staff,'interview')),store.tx(s=>reviewApplication(s,a.id,staff2,'interview'))]);
 assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,1);assert.equal(outcomes.filter(x=>x.status==='rejected').length,1);assert.match(outcomes.find(x=>x.status==='rejected').reason.message,/cooldown/);
 const loaded=await store.get();assert.ok(interviewNextAt(loaded.applications[a.id])>now());
});
test('interview DM directs applicant to Public VC and optional configured link',()=>{
 const text=interviewMessage(guild,voice);assert.match(text,/ready to interview you/i);assert.match(text,/Public VC/);assert.match(text,/drag you into the interview room/);assert.ok(text.includes('https://discord.com/channels/'+guild+'/'+voice));assert.ok(!interviewMessage(guild,undefined).includes('undefined'));
});
test('review panel retains resend button, cooldown time and delivery outcome',()=>{
 const s=defaults(),a=createApplication(s,applicant);assert.equal(appButtons(a)[0].components[1].label,'Interview');reviewApplication(s,a.id,staff,'interview');a.interviewDelivery='sent';
 assert.equal(appButtons(a)[0].components[1].label,'Resend Interview');assert.ok(appEmbed(a).fields.some(f=>f.name==='Resend available'));assert.ok(appEmbed(a).fields.some(f=>f.value.includes('Sent')));
 a.interviewDelivery='failed';assert.ok(appEmbed(a).fields.some(f=>f.value.includes('Delivery failed')));
});
