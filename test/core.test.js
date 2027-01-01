import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {Store} from '../src/store.js';
import {createApplication,reviewApplication,issueLink,verifyLink,queueWhitelist,createTicket,completeTask,defaults,now,hash} from '../src/core.js';
import {createHttp} from '../src/http.js';
const applicant={user:'100000000000000001',type:'video',ign:'GambitPlayer',link:'https://example.com/video',details:'Test'};
const reviewer='100000000000000002',uuid='12345678-1234-1234-1234-123456789abc';
function accepted(){const s=defaults();const a=createApplication(s,applicant);reviewApplication(s,a.id,reviewer,'accept');return s}
test('application validates IGN and HTTPS',()=>{const s=defaults();assert.throws(()=>createApplication(s,{...applicant,ign:'invalid name'}));assert.throws(()=>createApplication(s,{...applicant,link:'http://example.com'}));assert.equal(createApplication(s,applicant).status,'pending')});
test('duplicate open application and self review rejected',()=>{const s=defaults(),a=createApplication(s,applicant);assert.throws(()=>createApplication(s,applicant));assert.throws(()=>reviewApplication(s,a.id,applicant.user,'accept'));assert.equal(a.status,'pending')});
test('claim, interview, acceptance and terminal state',()=>{const s=defaults(),a=createApplication(s,applicant);reviewApplication(s,a.id,reviewer,'claim');reviewApplication(s,a.id,reviewer,'interview');reviewApplication(s,a.id,reviewer,'accept');assert.equal(s.members[applicant.user].approved,true);assert.throws(()=>reviewApplication(s,a.id,reviewer,'deny','reason'))});
test('denial reason and reapply cooldown',()=>{const s=defaults(),a=createApplication(s,applicant);assert.throws(()=>reviewApplication(s,a.id,reviewer,'deny'));reviewApplication(s,a.id,reviewer,'deny','not accepted');assert.throws(()=>createApplication(s,applicant));s.config.reapplyHours=0;assert.equal(createApplication(s,applicant).status,'pending')});
test('staff application does not approve SMP access',()=>{const s=defaults(),a=createApplication(s,{...applicant,type:'staff'});reviewApplication(s,a.id,reviewer,'accept');assert.equal(s.members[applicant.user],undefined)});
test('verified link codes are account-bound, expiring and single-use',()=>{const s=accepted(),code=issueLink(s,applicant.user);assert.equal(s.tokens[applicant.user].hash,hash(code));assert.throws(()=>verifyLink(s,{code,uuid,ign:'WrongIGN'}));const l=verifyLink(s,{code,uuid,ign:'GambitPlayer'});assert.equal(l.uuid,uuid);assert.throws(()=>verifyLink(s,{code,uuid,ign:'GambitPlayer'}));assert.throws(()=>issueLink(s,applicant.user));assert.equal(queueWhitelist(s,applicant.user,true,reviewer).allow,true)});
test('expired code and unapproved user are rejected',()=>{const s=accepted(),code=issueLink(s,applicant.user);s.tokens[applicant.user].expires=now()-1;assert.throws(()=>verifyLink(s,{code,uuid,ign:'GambitPlayer'}));assert.throws(()=>issueLink(s,'other'));assert.throws(()=>queueWhitelist(s,applicant.user,true,reviewer))});
test('ticket duplicates and task ownership',()=>{const s=defaults();createTicket(s,applicant.user,'support','test','guild');assert.throws(()=>createTicket(s,applicant.user,'support','second','guild'));s.tasks.a={id:'a',user:applicant.user};assert.throws(()=>completeTask(s,'a',reviewer));assert.ok(completeTask(s,'a',applicant.user).done)});
test('store serializes concurrent mutations and rolls back failed writes',async()=>{const st=new Store();await Promise.all(Array.from({length:25},()=>st.tx(async s=>{const v=s.config.quota;await new Promise(r=>setTimeout(r,1));s.config.quota=v+1})));assert.equal((await st.get()).config.quota,30);await assert.rejects(st.tx(s=>{s.config.quota=999;throw Error('rollback')}));assert.equal((await st.get()).config.quota,30)});

test('HTTP request handler: bridge auth, heartbeat, verification, whitelist lease and ack',async()=>{
 const st=new Store();await st.tx(s=>{const a=createApplication(s,applicant);reviewApplication(s,a.id,reviewer,'accept')});const code=await st.tx(s=>issueLink(s,applicant.user));
 const secret='secret'.repeat(8),bot={client:{isReady:()=>false}},server=createHttp(st,bot,{BRIDGE_SECRET:secret,SESSION_SECRET:'session'.repeat(8),BASE_URL:'https://example.com'});
 const handler=server.listeners('request')[0];
 async function req(path,method='GET',b={},auth=secret){const r=Readable.from([Buffer.from(JSON.stringify(b))]);r.url=path;r.method=method;r.headers={authorization:'Bearer '+auth};let status,bytes,headersSent=false;const res={setHeader(){},writeHead(s){status=s;headersSent=true},get headersSent(){return headersSent},end(x){bytes=x}};await handler(r,res);return {status,json:()=>JSON.parse(bytes.toString())}}
 const post=(p,b,a)=>req(p,'POST',b,a);
 assert.equal((await req('/health')).status,200);assert.equal((await req('/api/overview')).status,401);
 assert.equal((await post('/bridge/heartbeat',{},'wrong')).status,401);
 assert.equal((await post('/bridge/verify',{code,uuid,ign:'WrongIGN'})).status,400);
 assert.equal((await post('/bridge/verify',{code,uuid,ign:'GambitPlayer'})).status,200);
 assert.equal((await post('/bridge/verify',{code,uuid,ign:'GambitPlayer'})).status,400);
 const hb={online:1,max:30,tps:20,version:'1.21.11',players:[{uuid,ign:'GambitPlayer',kills:4,deaths:2,playtime:1200}]};
 const res=await post('/bridge/heartbeat',hb);assert.equal(res.status,200);const data=res.json();assert.equal(data.jobs.length,1);assert.equal(data.jobs[0].allow,true);
 const again=(await post('/bridge/heartbeat',hb)).json();assert.equal(again.jobs.length,0);
 assert.equal((await post('/bridge/ack',{id:data.jobs[0].id,ok:true,message:'Whitelisted'})).status,200);
 const s=await st.get();assert.equal(s.jobs[data.jobs[0].id].status,'done');assert.equal(s.stats[uuid].kills,4);
 assert.equal((await req('/')).status,200);
});

test('written application requires username and three answers but no URL; accepted member can link',()=>{
 const s=defaults(),answers={why:'I want to join the community.',contribution:'I make Minecraft stories.',activity:'Weekly playtime.'};
 const input={user:applicant.user,type:'written',ign:applicant.ign,answers};
 assert.throws(()=>createApplication(s,{...input,ign:'invalid name'}));
 assert.throws(()=>createApplication(s,{...input,answers:{...answers,activity:'   '}}));
 const a=createApplication(s,input);
 assert.equal(a.type,'written');assert.equal(a.link,'');assert.deepEqual(a.answers,answers);assert.match(a.details,/Weekly playtime/);
 assert.throws(()=>createApplication(s,input));
 reviewApplication(s,a.id,reviewer,'claim');reviewApplication(s,a.id,reviewer,'interview');reviewApplication(s,a.id,reviewer,'accept');
 assert.equal(s.members[applicant.user].approved,true);assert.ok(issueLink(s,applicant.user));
});
test('written application denial and reapplication follow existing cooldown',()=>{
 const s=defaults(),input={...applicant,type:'written',answers:{why:'Test',contribution:'Test',activity:'Test'}};
 const a=createApplication(s,input);reviewApplication(s,a.id,reviewer,'deny','Not selected');
 assert.throws(()=>createApplication(s,input));s.config.reapplyHours=0;assert.equal(createApplication(s,input).status,'pending');
});
