import { randomUUID, randomBytes, createHash, timingSafeEqual } from 'node:crypto';
export const now=()=>Date.now();
export const id=()=>randomUUID().slice(0,12);
export const code=()=>randomBytes(6).toString('hex').toUpperCase();
export const hash=s=>createHash('sha256').update(String(s)).digest('hex');
export const equal=(a,b)=>{const x=Buffer.from(String(a??'')),y=Buffer.from(String(b??''));return x.length===y.length&&timingSafeEqual(x,y)};
export const validIGN=s=>/^[A-Za-z0-9_]{3,16}$/.test(s??'');
export const validUUID=s=>/^[a-fA-F0-9]{8}-(?:[a-fA-F0-9]{4}-){3}[a-fA-F0-9]{12}$/.test(s??'');
export const validId=s=>/^\d{17,20}$/.test(s??'');
export const clean=(s,n=1000)=>String(s??'').trim().slice(0,n);
export const today=()=>new Date().toISOString().slice(0,10);
export const week=()=>{const d=new Date();d.setUTCHours(0,0,0,0);d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return d.toISOString().slice(0,10)};
export const publicPlan={
 'information':['welcome','announcements','information','rules','sneak-peaks'],
 'recruitment':['requirements','applications','accepted-applicants'],
 'community':['general','media','partnerships','support','public-vc'],
 'staff':['application-review','staff-chat','logs','interview-vc']
};
export const privatePlan={
 'information':['welcome','announcements','information','kit','recipes'],
 'minecraft':['whitelist','server-status','leaderboards','player-profiles'],
 'community':['general','events','polls','inactivity-excuses','general-vc'],
 'staff':['staff-management','player-reports','logs','staff-vc']
};
export const roles=['SMP Member','Content Creator','Helper','Moderator','Admin','Head Admin','Partner Manager','Media Team','Co-Owner'];
export const defaults=()=>({guilds:{},applications:{},tickets:{},tasks:{},cases:[],events:{},inactivity:{},members:{},links:{},admissions:{},tokens:{},jobs:{},status:null,stats:{},audit:[],config:{quota:5,reapplyHours:24,welcome:'Welcome to **Gambit SMP**, {user}! 🃏 Every fortune begins with a gamble. Read {rules}, check {requirements}, and apply in {applications} when you are ready.',removeOnLeave:false,applicationQuestions:'Tell us about yourself and your experience.',season:'Season 1',invite:'',staffRoles:{},channelMap:{}},sessions:{}});
export const configFor=(s,g)=>s.guilds[g]??={channels:{},roles:{},panels:{}};
export function audit(s,actor,action,detail=''){s.audit.unshift({id:id(),actor,action,detail:clean(detail,500),at:now()});s.audit=s.audit.slice(0,2000)}
export function createApplication(s,{user,type,ign,link,details,answers}){
 if(!['video','streamer','written','staff'].includes(type))throw Error('Invalid application type.');
 if(type!=='staff'&&!validIGN(ign))throw Error('Enter a valid Java Minecraft username.');
 if(['video','streamer'].includes(type)){let u;try{u=new URL(link)}catch{} if(!u||u.protocol!=='https:')throw Error('Provide a valid HTTPS video/channel URL.')}
 if(Object.values(s.applications).some(a=>a.user===user&&a.type===type&&['pending','claimed','interview'].includes(a.status)))throw Error('You already have an open application of this type.');
 if(Object.values(s.applications).some(a=>a.user===user&&a.type===type&&a.status==='denied'&&now()-a.updated<s.config.reapplyHours*3600000))throw Error('Reapplication cooldown is still active.');
 if(type!=='staff'&&s.members[user]?.approved)throw Error('You are already approved.');
 let writtenAnswers;
 if(type==='written'){
  writtenAnswers={why:clean(answers?.why,400),contribution:clean(answers?.contribution,400),activity:clean(answers?.activity,400)};
  if(Object.values(writtenAnswers).some(x=>!x))throw Error('All three written application answers are required.');
  details='Why Gambit SMP?\n'+writtenAnswers.why+'\n\nContribution & content plans\n'+writtenAnswers.contribution+'\n\nAvailability\n'+writtenAnswers.activity;
  link='';
 }
 const a={id:id(),user,type,ign:clean(ign,16),link:clean(link,500),details:clean(details,1500),...(writtenAnswers?{answers:writtenAnswers}:{}),status:'pending',reviewer:null,created:now(),updated:now()};s.applications[a.id]=a;audit(s,user,'application.submit',a.id);return a;
}
export const INTERVIEW_COOLDOWN_MS=60*60*1000;
export const interviewNextAt=a=>Number.isFinite(a?.interviewLastRequestedAt)?a.interviewLastRequestedAt+INTERVIEW_COOLDOWN_MS:null;
export function interviewMessage(publicGuildId,vcId){
 const link=validId(publicGuildId)&&validId(vcId)?'\n\nJoin Public VC: https://discord.com/channels/'+publicGuildId+'/'+vcId:'';
 return "🃏 **Gambit SMP | Interview Ready**\n\nWe're ready to interview you! Please join **Public VC** in the Gambit SMP public Discord server and wait for a staff member to drag you into the interview room."+link+"\n\nThank you, and good luck!";
}
export function reviewApplication(s,appId,actor,action,reason=''){
 const a=s.applications[appId];if(!a)throw Error('Application not found.');
 if(!['pending','claimed','interview'].includes(a.status))throw Error('Application is already closed.');
 if(a.user===actor)throw Error('You cannot review your own application.');
 if(!['claim','interview','accept','deny'].includes(action))throw Error('Invalid action.');
 if(a.reviewer&&a.reviewer!==actor&&action==='claim')throw Error('Already claimed.');
 if(action==='deny'&&!clean(reason))throw Error('A denial reason is required.');
 if(action==='interview'){
  const at=now(),available=interviewNextAt(a);
  if(available!==null&&at<available)throw Error('Interview DM is on cooldown. Try again in '+Math.max(1,Math.ceil((available-at)/60000))+' minute(s).');
  a.interviewLastRequestedAt=at;a.interviewDelivery='pending';a.interviewAt=null;a.interviewReminded=true;
 }
 a.reviewer=actor;a.status={claim:'claimed',interview:'interview',accept:'accepted',deny:'denied'}[action];a.reason=clean(reason);a.updated=now();
 if(action==='accept'&&a.type!=='staff'){if(Object.entries(s.members).some(([u,m])=>u!==a.user&&m.approved&&m.ign?.toLowerCase()===a.ign.toLowerCase()))throw Error('Minecraft username already approved for another applicant.');s.members[a.user]={...s.members[a.user],approved:true,ign:a.ign,at:now()};}
 audit(s,actor,'application.'+action,a.id);return a;
}
export function issueLink(s,user){
 if(!approvedApplication(s,user))throw Error("You need an accepted Minecraft application.");
 const m=s.members[user];if(!m?.approved||!validIGN(m.ign))throw Error('You need an accepted Minecraft application.');
 if(s.links[user])throw Error('Already linked. Ask an administrator to unlink.');
 const token=code();s.tokens[user]={hash:hash(token),ign:m.ign,expires:now()+15*60000};return token;
}
export function verifyLink(s,{code:token,ign,uuid}){
 if(!validUUID(uuid)||!validIGN(ign)||!/^([A-F0-9]{12})$/.test(token??''))throw Error('Invalid verification.');
 uuid=uuid.toLowerCase();
 const pair=Object.entries(s.tokens).find(([u,t])=>t.expires>=now()&&equal(t.hash,hash(token))&&t.ign.toLowerCase()===ign.toLowerCase()&&approvedApplication(s,u));
 if(!pair)throw Error('Invalid or expired link code, or wrong account.');
 const [user]=pair;if(s.links[user]||Object.values(s.links).some(l=>l.uuid===uuid)||uuidConflict(s,user,uuid)||s.admissions?.[user]?.uuid&&s.admissions[user].uuid!==uuid)throw Error('Account already linked or differs from the approved account.');
 s.links[user]={uuid,ign,at:now()};delete s.tokens[user];audit(s,user,'minecraft.link',ign);return {user,ign,uuid};
}
export const approvedApplication=(s,user)=>{
 const m=s.members[user];
 if(!m?.approved||!validIGN(m.ign))return null;
 return Object.values(s.applications).find(a=>a.user===user&&['video','streamer','written'].includes(a.type)&&a.status==='accepted'&&validIGN(a.ign)&&a.ign.toLowerCase()===m.ign.toLowerCase())??null;
};
const admissions=s=>s.admissions??={};
const activeJob=j=>['queued','leased'].includes(j.status);
const sameName=(a,b)=>validIGN(a)&&validIGN(b)&&a.toLowerCase()===b.toLowerCase();
const uuidConflict=(s,user,uuid)=>[...Object.entries(s.links),...Object.entries(admissions(s))].some(([u,l])=>u!==user&&l.uuid?.toLowerCase()===uuid.toLowerCase());
const pendingAdd=(s,user)=>Object.values(s.jobs).find(j=>j.user===user&&activeJob(j)&&(j.kind==='resolve-whitelist'||j.allow===true));
function newJob(s,data,actor){
 const j={id:id(),created:now(),status:'queued',...data};s.jobs[j.id]=j;
 audit(s,actor,'minecraft.whitelist.queue',j.kind+' '+(j.ign??j.uuid??'')+' '+(j.allow??''));return j;
}
function finishJob(s,j,status,result){
 j.status=status;j.result=clean(result,200);j.completed=now();
 audit(s,'bridge','minecraft.whitelist.'+status,j.id);
}
export function requestWhitelist(s,user,typedName,actor=user,notify=null,staff=false){
 const app=approvedApplication(s,user);
 if(!app)throw Error('You must be accepted through the Gambit SMP application system first.');
 if(!validIGN(typedName))throw Error('Type just one valid Java Minecraft username (3-16 characters).');
 if(!sameName(typedName,app.ign))throw Error('Use the exact Minecraft username from your own accepted application. Contact staff if it changed.');
 const ad=admissions(s)[user]??={};
 if(ad.blocked&&!staff)throw Error('Your whitelist access was removed by staff. Contact staff before trying again.');
 if(staff)ad.blocked=false;
 if(Object.values(s.jobs).some(j=>j.user===user&&activeJob(j)&&j.kind==='whitelist'&&j.allow===false))throw Error('A whitelist removal is still processing. Try again later.');
 const existing=pendingAdd(s,user);
 if(existing){if(notify&&!existing.notify)existing.notify=notify;return {state:'pending',ign:app.ign,job:existing}}
 if(ad.active&&!staff&&sameName(ad.ign,app.ign))return {state:'active',ign:app.ign};
 const j=newJob(s,{kind:'resolve-whitelist',user,ign:app.ign,applicationId:app.id,notify},actor);
 return {state:'queued',ign:app.ign,job:j};
}
export function queueWhitelist(s,user,allow,actor){
 const ad=admissions(s)[user]??={},link=s.links[user];
 if(allow){
  const app=approvedApplication(s,user);
  if(!app||ad.blocked)throw Error('No active accepted Minecraft application or access was removed.');
  if(!link||!sameName(link.ign,app.ign)||!validUUID(link.uuid)||uuidConflict(s,user,link.uuid)||ad.uuid&&ad.uuid!==link.uuid)throw Error('User must verify their approved Minecraft account first.');
  if(Object.values(s.jobs).some(j=>j.user===user&&activeJob(j)&&j.kind==='whitelist'&&j.allow===false))throw Error('Whitelist removal is processing.');
  const existing=pendingAdd(s,user);if(existing)return existing;
  Object.assign(ad,{uuid:link.uuid,ign:app.ign,applicationId:app.id});
  return newJob(s,{kind:'whitelist',uuid:link.uuid,ign:app.ign,applicationId:app.id,allow:true,user},actor);
 }
 // A staff removal prevents self-service re-entry; a configured departure removal does not.
 const hadPending=Boolean(pendingAdd(s,user));
 const uuid=ad.uuid??link?.uuid;
 if(!validUUID(uuid)&&!hadPending&&!approvedApplication(s,user))throw Error('No approved or recorded Minecraft account.');
 if(actor!=='system')ad.blocked=true;
 for(const j of Object.values(s.jobs))if(j.user===user&&activeJob(j)&&(j.kind==='resolve-whitelist'||j.allow===true))finishJob(s,j,'cancelled','Access removed or member departed.');
 ad.active=false;
 if(!validUUID(uuid))return {id:null,status:'cancelled'};
 const existing=Object.values(s.jobs).find(j=>j.user===user&&activeJob(j)&&j.kind==='whitelist'&&j.allow===false);if(existing)return existing;
 ad.uuid=uuid;ad.ign??=link?.ign;
 return newJob(s,{kind:'whitelist',uuid,ign:ad.ign,allow:false,user},actor);
}
export function whitelistMessageRequest(s,{guild,privateGuild,channel,user,content,message}){
 if(guild!==privateGuild||s.guilds[privateGuild]?.channels?.whitelist!==channel)return null;
 return requestWhitelist(s,user,String(content??'').trim(),user,{channel,message},false);
}
function allowedAdd(s,j){
 const a=approvedApplication(s,j.user),ad=admissions(s)[j.user];
 if(!a||ad?.blocked||j.applicationId&&a.id!==j.applicationId)return false;
 if(j.kind==='resolve-whitelist')return sameName(a.ign,j.ign);
 if(j.allow!==true)return true;
 const binding=ad?.uuid===j.uuid&&sameName(ad.ign,a.ign)||s.links[j.user]?.uuid===j.uuid&&sameName(s.links[j.user].ign,a.ign);
 return Boolean(binding&&!uuidConflict(s,j.user,j.uuid));
}
export function leaseWhitelistJobs(s,protocol=1){
 const list=[];
 for(const j of Object.values(s.jobs)){
  if(list.length>=20)break;
  if(j.status!=='queued'&&!(j.status==='leased'&&j.lease<now()))continue;
  if(j.kind==='resolve-whitelist'||j.allow===true){if(!allowedAdd(s,j)){finishJob(s,j,'cancelled','Approval is no longer valid.');continue}}
  if(j.kind==='resolve-whitelist'&&protocol<2)continue;
  if((j.attempt??0)>=5){finishJob(s,j,'failed','Retry limit exceeded.');continue}
  j.status='leased';j.lease=now()+60000;j.attempt=(j.attempt??0)+1;
  list.push(j.kind==='resolve-whitelist'?{id:j.id,kind:j.kind,ign:j.ign}:{id:j.id,kind:j.kind,uuid:j.uuid,allow:j.allow,...(j.ign?{ign:j.ign}:{})});
 }
 return list;
}
export function acknowledgeWhitelistJob(s,b){
 const j=s.jobs[b.id];if(!j||!['leased','done','failed','cancelled'].includes(j.status))return false;
 if(j.status!=='leased')return true;
 if(b.ok!==true){finishJob(s,j,'failed',b.message||'Bridge reported failure.');return true}
 if(j.kind==='resolve-whitelist'){
  if(!allowedAdd(s,j)||!validUUID(b.uuid)||!sameName(b.ign,j.ign)){finishJob(s,j,'failed','Could not confirm the approved Minecraft profile.');return true}
  const uuid=b.uuid.toLowerCase(),ad=admissions(s)[j.user]??={};
  if(uuidConflict(s,j.user,uuid)||(ad.uuid&&ad.uuid!==uuid)||(s.links[j.user]&&s.links[j.user].uuid!==uuid)){finishJob(s,j,'failed','Minecraft account conflicts with an existing approved account. Contact staff.');return true}
  Object.assign(ad,{uuid,ign:j.ign,applicationId:j.applicationId,active:false});
  newJob(s,{kind:'whitelist',uuid,ign:j.ign,user:j.user,applicationId:j.applicationId,allow:true,notify:j.notify},'bridge');
  delete j.notify;finishJob(s,j,'done','Profile resolved; whitelist update queued.');return true;
 }
 if(j.kind!=='whitelist'){finishJob(s,j,'failed','Unknown job type.');return true}
 if(j.allow&&!allowedAdd(s,j)){finishJob(s,j,'cancelled','Approval revoked before acknowledgement.');return true}
 const ad=admissions(s)[j.user]??={};
 if(j.allow){Object.assign(ad,{uuid:j.uuid,ign:j.ign??s.links[j.user]?.ign,active:true,at:now()})}
 else ad.active=false;
 finishJob(s,j,'done',b.message||'Whitelist updated.');return true;
}
export function createTicket(s,user,type,subject,guild){
 if(Object.values(s.tickets).some(t=>t.user===user&&t.guild===guild&&t.status==='open'))throw Error('You already have an open ticket here.');
 const t={id:id(),user,type,subject:clean(subject,500),guild,status:'open',created:now(),claim:null};s.tickets[t.id]=t;audit(s,user,'ticket.open',t.id);return t;
}
export function completeTask(s,task,actor,admin=false){const t=s.tasks[task];if(!t||t.done)throw Error('Task missing or complete.');if(t.user!==actor&&!admin)throw Error('Not your task.');t.done=now();audit(s,actor,'task.complete',task);return t}


