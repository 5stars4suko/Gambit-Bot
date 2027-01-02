import {profilesPanel,verifiedStats} from './profiles.js';
import {clean,now,interviewNextAt} from './core.js';
export const theme={red:0xcc202d,gold:0xe3ac4f,white:0xe7e3db,green:0x39a977,muted:0x7d818b};
const catLabels={information:'♠ ┃ INFORMATION',recruitment:'♦ ┃ RECRUITMENT',minecraft:'♦ ┃ MINECRAFT',community:'♣ ┃ COMMUNITY',staff:'♥ ┃ STAFF'};
const icons={'sneak-peaks':'👀',welcome:'👋',announcements:'📢',information:'📖',rules:'📜',requirements:'📋',applications:'🃏','accepted-applicants':'✅',general:'💬',media:'🎬',partnerships:'🤝',support:'🎫','public-vc':'🔊','application-review':'🗂️','staff-chat':'💬',logs:'📑','interview-vc':'🎙️',kit:'🎒',recipes:'🛠️',whitelist:'🔗','server-status':'🟢',leaderboards:'🏆','player-profiles':'👤',events:'📅',polls:'📊','inactivity-excuses':'🕒','general-vc':'🔊','staff-management':'🛡️','player-reports':'🚩','staff-vc':'🔊'};
export const categoryName=key=>catLabels[key]??('♠ ┃ '+key.toUpperCase());
export const legacyCategoryName=key=>'Gambit · '+key;
export const channelName=key=>key.endsWith('-vc')?(icons[key]??'🔊')+'・'+({ 'public-vc':'Public VC','general-vc':'General VC','interview-vc':'Interview VC','staff-vc':'Staff VC'}[key]??key):(icons[key]??'♠')+'・'+key;
export const channelMatches=(actual,key)=>actual.toLowerCase()===key.toLowerCase()||actual.toLowerCase()===channelName(key).toLowerCase();
export const categoryMatches=(actual,key)=>actual===categoryName(key)||actual===legacyCategoryName(key);
export const publicWelcome='Welcome to **Gambit SMP**, {user}! 🃏\n\nEvery fortune begins with a gamble. Read {rules}, check {requirements}, and apply in {applications} when you are ready.\n\n**Play your cards right. Make your own fortune.**';
export const privateWelcome='Welcome to **Gambit SMP Private**, {user}! ♠\n\nYou made the cut. Check the server information, then head to {whitelist} to type your approved Minecraft username.\n\n**Your fortune awaits.**';
export function getWelcome(s,gid,isPrivate=false){
 const cfg=s.guilds?.[gid]??{},w=cfg.welcome??{},legacy=s.config?.welcome;
 const publicTemplate=!legacy||legacy==='Welcome to Gambit SMP, {user}! Read the rules and apply when ready.'?publicWelcome:legacy;
 return {channel:w.channel??cfg.channels?.welcome??null,enabled:w.enabled!==false,ping:w.ping===true,message:w.message??(isPrivate?privateWelcome:publicTemplate)};
}
export function welcomeText(settings,member,cfg={}){
 const channels=cfg.channels??{},mention=key=>channels[key]?'<#'+channels[key]+'>':'#'+key;
 const values={user:'<@'+member.id+'>',username:member.username??'Player',server:member.server??'Gambit SMP',memberCount:String(member.memberCount??''),rules:mention('rules'),requirements:mention('requirements'),applications:mention('applications'),whitelist:mention('whitelist')};
 return clean(String(settings.message).replace(/\{(user|username|server|memberCount|rules|requirements|applications|whitelist)\}/g,(_,k)=>values[k]),4000);
}
export const row=(...components)=>({type:1,components});
export const btn=(custom_id,label,style=2,emoji)=>({type:2,custom_id,label,style,...(emoji?{emoji:{name:emoji}}:{})});
export const field=(name,value,inline=false)=>({name:clean(name,256)||'—',value:clean(value,1024)||'—',inline});
export const em=(title,description='',fields=[],meta={})=>{
 const t=clean(title,256),f=fields.slice(0,25),d=clean(description,4000);
 // Discord limits combined embedded text to 6000 characters.
 let remaining=5900-t.length-d.length;const out=[];
 for(const item of f){if(remaining<5)break;const n=clean(item.name,Math.min(256,remaining-1))||'—',v=clean(item.value,Math.min(1024,remaining-n.length))||'—';out.push({name:n,value:v,inline:!!item.inline});remaining-=n.length+v.length}
 return {author:{name:'♠ GAMBIT SMP'},title:t,description:d||undefined,color:theme.red,fields:out,footer:{text:'Play your cards right. Make your own fortune.'},...meta}
};
export const payload=(embed,components=[])=>({embeds:[embed],components,allowedMentions:{parse:[]}});
export const select=(custom_id,items)=>({type:3,custom_id,placeholder:custom_id==='panel:select'?'Navigate the control center':'Select an application',options:items.map(x=>({label:clean(x[0],100),value:x[1],...(x[2]?{emoji:{name:x[2]}}:{})}))});
const statusLabels={pending:'🟡 Awaiting review',claimed:'🔵 Claimed',interview:'🟠 Interview requested',accepted:'🟢 Accepted',denied:'🔴 Denied'};
const typeLabel={video:'Video Creator',streamer:'Streamer',written:'Written Application',staff:'Staff'};
export const appEmbed=a=>em('Application review',statusLabels[a.status]??a.status,[field('Applicant','<@'+a.user+'>',true),field('Application type',typeLabel[a.type]??a.type,true),field('Minecraft username',a.ign||'Not applicable',true),...(a.type==='written'&&a.answers?[field('Why Gambit SMP?',a.answers.why),field('Contribution & content plans',a.answers.contribution),field('Availability',a.answers.activity)]:[...(a.type==='written'?[]:[field('Video / channel',a.link||'Not applicable')]),field('Applicant details',a.details||'No details supplied.')]),field('Assigned reviewer',a.reviewer?'<@'+a.reviewer+'>':'Unassigned',true),field('Application ID','`'+a.id+'`',true),...(a.interviewLastRequestedAt?[field('Interview DM',({sent:'✅ Sent',failed:'⚠️ Delivery failed',pending:'Sending…'}[a.interviewDelivery]??'Requested')+' · <t:'+Math.floor(a.interviewLastRequestedAt/1000)+':R>'),...(a.status==='interview'?[field('Resend available','<t:'+Math.floor(interviewNextAt(a)/1000)+':R>')]:[])]:[]),...(a.reason&&a.status==='denied'?[field('Decision reason',a.reason)]:[])],{color:a.status==='accepted'?theme.green:a.status==='denied'?theme.red:theme.gold});
export const appButtons=a=>['pending','claimed','interview'].includes(a.status)?[row(btn('app:claim:'+a.id,'Claim',2,'📋'),btn('app:interview:'+a.id,a.interviewLastRequestedAt?'Resend Interview':'Interview',1,'🎙️'),btn('app:accept:'+a.id,'Accept',3,'✅'),btn('app:deny:'+a.id,'Deny',4,'✖️'))]:[];
export const pApp=()=>payload(em('🃏 | Applications','**Every fortune begins with a gamble.**\nApply to join Gambit SMP through a video, stream, written application or staff application. Choose the option that suits you.',[field('🎥 Video Creator','Minecraft username, application video URL and optional introduction.'),field('🔴 Streamer','Minecraft username, streaming channel URL, analytics and introduction.'),field('📝 Written Application','Minecraft username and short written answers about your motivation, contribution and availability. No video or stream link required.'),field('🛡️ Staff','Relevant experience and why you want to join our team.'),field('What happens next?','Staff review your submission and contact you by Discord DM. Keep your DMs open.')]),[row(btn('apply:video','Video Creator',1,'🎥'),btn('apply:streamer','Streamer',2,'🔴'),btn('apply:written','Written Application',2,'📝'),btn('apply:staff','Staff',2,'🛡️'))]);
export const pTicket=()=>payload(em('🎫 | Support Center','Need help? Open a private ticket and a staff member will get back to you.',[field('General support','Questions, server access or account assistance.'),field('Reports & appeals','Player reports, bugs or punishment appeals.'),field('Partnerships','Contact the team about collaborating.')]),[row(btn('ticket:open','Open a Ticket',1,'🎫'))]);
export const pLink=()=>payload(em('♠ | Minecraft Whitelist','**Your seat at the table is waiting.**\nType your Minecraft username directly in this channel.',[field('Accepted applicants only','Your Discord account must have an accepted Gambit SMP application.'),field('One approved username','Enter exactly the Java Minecraft username on your accepted application. No commands, extra text or link code required.'),field('Wait for confirmation','The bridge checks the Minecraft account and updates the server whitelist. You will receive a confirmation when the server acknowledges it.'),field('Need help?','If your username changed or access was removed, contact staff.')],{color:theme.gold}));
export const statusEmbed=s=>{const d=s.status,online=!!(d&&now()-d.at<90000);return em((online?'🟢':'⚫')+' | Minecraft Server',online?'**ONLINE** · The bridge is responding.':'**OFFLINE / STALE** · Awaiting a recent server heartbeat.',d?[field('Players',d.online+'/'+d.max,true),field('TPS',Number(d.tps).toFixed(1),true),field('Version',d.version,true),field('Last heartbeat','<t:'+Math.floor(d.at/1000)+':R>')]:[field('Connection','The Minecraft bridge has not reported status yet.')],{color:online?theme.green:theme.muted,footer:{text:'Gambit SMP • Updates approximately every minute'}})};
export const leadEmbed=(s,sort='kills')=>em('🏆 | '+({kills:'Kills',deaths:'Deaths',playtime:'Playtime'}[sort]??sort)+' Leaderboard',verifiedStats(s).sort((a,b)=>(b[sort]??0)-(a[sort]??0)).slice(0,10).map((x,i)=>(['🥇','🥈','🥉'][i]??'`'+String(i+1).padStart(2,'0')+'`')+'  **'+x.ign+'**  —  '+(sort==='playtime'?Math.floor(x.playtime/1200)+' min':x[sort]??0)).join('\n')||'No verified player statistics yet.',[],{color:theme.gold,footer:{text:'Gambit SMP • Linked Minecraft accounts'}});
export function panelPayload(key,s){return {applications:pApp(),support:pTicket(),whitelist:pLink(),status:payload(statusEmbed(s)),leaderboards:payload(leadEmbed(s)),'player-profiles':profilesPanel()}[key]}
export function welcomePayload(settings,member,cfg={},preview=false){
 const description=welcomeText(settings,member,cfg);
 const thumb=member.avatar?{thumbnail:{url:member.avatar}}:{};
 const p=payload(em('🃏 | Welcome to '+(member.server??'Gambit SMP'),description,[field('Member count',String(member.memberCount??'—'),true)],{color:theme.gold,...thumb}));
 if(!preview&&settings.ping&&String(settings.message).includes('{user}')){p.content='<@'+member.id+'>';p.allowedMentions={parse:[],users:[member.id]}}
 return p;
}
