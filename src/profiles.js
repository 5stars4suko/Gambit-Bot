import {approvedApplication,clean,now,validUUID,validIGN} from './core.js';
import {em,field,payload,row,btn,theme} from './presentation.js';

const SECTIONS=[
 ['Overview','overview','Username, account link and summary','👤'],
 ['Assigned Fortune','fortune','Your currently equipped Fortune and form','🃏'],
 ['Fortune Mastery','mastery','Mastery level, progress and evolution','⭐'],
 ['Combat Statistics','combat','Player kills, deaths and K/D ratio','⚔️'],
 ['Achievements','achievements','Completed Minecraft advancements','🏆'],
 ['SMP Join Date','join','Your first Minecraft server join','📅'],
 ['Leaderboard Position','leaderboards','Your kills, deaths and playtime ranks','📊'],
 ['Online Status','online','Server presence and last confirmed sync','🟢'],
 ['Total Playtime','playtime','Lifetime playtime on the server','⏱️']
];
export const profileSections=SECTIONS.map(x=>x[1]);
const menu=(custom_id,items,placeholder,selected)=>row({type:3,custom_id,placeholder,min_values:1,max_values:1,options:items.map(([label,value,description,emoji])=>({label,value,description,emoji:{name:emoji},...(selected===value?{default:true}:{})}))});
export const profilesPanel=()=>payload(em('♠ | Player Profiles','**Your story. Your Fortune. Your stats.**\nAccess your personal Gambit SMP profile or connect your Minecraft account. Both options open privately.',[field('🔗 Link your account','Get a walkthrough and a private, one-time verification code.'),field('👤 View my account','Explore your personal Fortune, mastery, combat, achievements, rankings and activity.')],{color:theme.gold}),[menu('profiles:entry',[['Account Linking Guide','guide','Learn how to connect your Java account','🔗'],['View My Account','account','Open your personal profile dashboard','👤']],'Choose an option')]);

export function profileGuide(s,user,gid){
 const app=approvedApplication(s,user),link=s.links[user],cid=s.guilds[gid]?.channels?.whitelist;
 const status=link?'Your Minecraft account is already verified as **'+link.ign+'**.':app?'Approved username: **'+app.ign+'**.':'You need an accepted SMP application before linking.';
 const fields=[field('1. Get whitelisted','Type your approved Minecraft username in '+(cid?'<#'+cid+'>':'the configured whitelist channel')+' and wait for successful confirmation.'),field('2. Generate a private code','Use the button below once you are approved and unlinked. The code expires in 15 minutes.'),field('3. Verify in Minecraft','Join Gambit SMP on the approved Java account and run `/gambitlink CODE` using your code. Never share it.'),field('4. View your account','Return to Player Profiles after verification and select View My Account. Statistics sync when you are online.')];
 return payload(em('🔗 | Account Linking Guide',status,fields,{color:theme.gold}),[row(...(!link&&app?[btn('profiles:generate','Generate Link Code',1,'🔗')]:[]),btn('profiles:account','View My Account',2,'👤'))]);
}
export const profileLinkCode=token=>payload(em('🔐 | Private Verification Code','Your one-time code is **`'+token+'`**.\n\nJoin on the approved Minecraft account and run `/gambitlink '+token+'`.\nExpires in 15 minutes. Never share this code.',[],{color:theme.gold}),[row(btn('profiles:account','View My Account',2,'👤'))]);

const integer=(x,max=2147483647)=>Number.isInteger(x)&&x>=0&&x<=max;
const fresh=(ts,t=now())=>Number.isFinite(ts)&&ts<=t&&t-ts<90000;
const dateText=ts=>Number.isFinite(ts)&&ts>0?'<t:'+Math.floor(ts/1000)+':D>':'Not synced yet';
const relative=ts=>Number.isFinite(ts)&&ts>0?'<t:'+Math.floor(ts/1000)+':R>':'Not synced yet';
const timeText=ticks=>{if(!integer(ticks))return 'Not synced yet';const mins=Math.floor(ticks/1200),hours=Math.floor(mins/60);return (hours?hours+'h ':'')+(mins%60)+'m'};
const ratio=x=>!x?'Not synced yet':x.deaths>0?(x.kills/x.deaths).toFixed(2):x.kills===0?'— (no combat yet)':'— (0 deaths)';
export const verifiedStats=s=>{const ids=new Set(Object.values(s.links).map(l=>l.uuid));return Object.values(s.stats).filter(x=>ids.has(x.uuid))};
export function rankFor(s,uuid,metric){const rows=verifiedStats(s),x=rows.find(p=>p.uuid===uuid);if(!x||!integer(x[metric]))return 'Not ranked';const eligible=rows.filter(p=>integer(p[metric]));return '#'+(1+eligible.filter(p=>p[metric]>x[metric]).length)+' of '+eligible.length}
export function profileAccount(s,user,section='overview',at=now()){
 if(!profileSections.includes(section))throw Error('Unknown profile section.');
 const link=s.links[user],app=approvedApplication(s,user),ad=s.admissions?.[user],uuid=link?.uuid,x=uuid?s.stats[uuid]:null;
 const fortuneData=s.fortuneSnapshot,fortuneKnown=Boolean(uuid&&fortuneData?.available&&Number.isFinite(fortuneData.at)&&fortuneData.knownUuids?.includes(uuid));
 const f=fortuneKnown?fortuneData.players?.[uuid]:null;
 const online=uuid&&fresh(s.status?.at,at)&&s.status?.observedLinkedUuids?.includes(uuid)&&Array.isArray(s.status?.onlineUuids)?(s.status.onlineUuids.includes(uuid)?'🟢 Online':'⚫ Offline'):'⚪ Status unavailable';
 const whitelist=ad?.blocked?'Blocked by staff':ad?.active?'Confirmed':'Not confirmed';
 const title=SECTIONS.find(z=>z[1]===section)[0],desc=link?'**'+(x?.ign??link.ign)+'** · Verified Minecraft account':app?'**'+app.ign+'** · Approved, not linked':'No verified Minecraft account.';
 let fields=[];
 const noData='Join Minecraft on your linked account and wait for the next bridge heartbeat.';
 const fortuneStatus=fortuneKnown?(f?f.title:'No Fortune equipped')+(fresh(fortuneData.at,at)?'':' (last known)'):'Fortune data unavailable';
 if(section==='overview'){fields=[field('Minecraft username',x?.ign??link?.ign??app?.ign??'Not linked',true),field('Account link',link?'Verified':'Not linked',true),field('Whitelist',whitelist,true),field('Assigned Fortune',fortuneStatus,true),field('Online status',online,true),field('Total playtime',timeText(x?.playtime),true),field('SMP first join',dateText(x?.firstPlayed),true),field('Last statistics sync',relative(x?.at),true)];}
 else if(!link)fields=[field('Account not linked','Open the Account Linking Guide to verify your Minecraft account first.')];
 else if(section==='fortune'){fields=[field('Equipped Fortune',fortuneStatus),...(f?[field('Form',f.evolved?'Evolved':'Base',true),field('Mastery level',f.stage+'/5',true)]:[]),field('Fortune snapshot',fortuneKnown?relative(fortuneData.at):'Requires the supported GambitSMP Fortune adapter and bridge.')];}
 else if(section==='mastery'){fields=[field('Mastery level',f?f.stage+'/5':fortuneKnown?'No Fortune equipped':'Unavailable'),...(f?[field('Evolution',f.evolved?'Evolved':f.stage===5?'Eligible for evolution':'Not yet eligible'),field('Current challenge',f.evolved||f.stage===5?'Mastery complete':f.target?f.metric+' · '+f.progress+' / '+f.target:'Challenge configuration unavailable')]:[]),field('Fortune snapshot',fortuneKnown?relative(fortuneData.at):'Not available')];}
 else if(section==='combat'){fields=x?[field('Player kills',x.kills,true),field('Deaths',x.deaths,true),field('K/D ratio',ratio(x),true),field('Last statistics sync',relative(x.at))]:[field('Combat data',noData)];}
 else if(section==='achievements'){fields=integer(x?.achievementCount,10000)?[field('Completed vanilla advancements',x.achievementCount),field('Recently completed',x.achievements?.length?x.achievements.join('\n'):'No completed advancements recorded.'),field('Fortune milestones',f?(f.stage+'/5 mastery stages · '+(f.evolved?'Evolved':'Not evolved')):fortuneKnown?'No Fortune equipped':'Fortune snapshot unavailable'),field('Last advancement sync',relative(x.achievementsAt))]:[field('Advancement data',noData+' Requires the updated bridge.')];}
 else if(section==='join'){fields=[field('First Minecraft join',dateText(x?.firstPlayed)),field('Application accepted',dateText(app?.updated)),field('Account linked',dateText(link.at)),field('Last statistics sync',relative(x?.at))];}
 else if(section==='leaderboards'){fields=[field('Kills rank',rankFor(s,uuid,'kills'),true),field('Deaths rank',rankFor(s,uuid,'deaths'),true),field('Playtime rank',rankFor(s,uuid,'playtime'),true),field('Ranking basis','Verified accounts with recorded data. Equal scores share a rank; deaths sorted highest first.')];}
 else if(section==='online'){fields=[field('Minecraft presence',online),field('Last server heartbeat',relative(s.status?.at)),field('Last recorded online stats',relative(x?.at))];}
 else if(section==='playtime'){fields=[field('Total playtime',timeText(x?.playtime)),field('Last statistics sync',relative(x?.at))];}
 return payload(em('♠ | '+title,desc,fields,{color:theme.gold}),[menu('profiles:section',SECTIONS,'Choose a profile section',section),row(btn('profiles:guide','Linking Guide',2,'🔗'),btn('profiles:refresh:'+section,'Refresh',2,'🔄'))]);
}

const knownFortunes=new Set(['gambler','high_roller','oracle','dealer','wildcard','reaper','lucky_one','paradox']);
export function storeProfileTelemetry(s,b,at=now()){
 const links=new Set(Object.values(s.links).map(x=>x.uuid.toLowerCase()));
 const online=[];
 let validList=b.players.length===b.online;
 for(const p of b.players){
  if(!p||!validUUID(p.uuid)||!validIGN(p.ign)){validList=false;continue}
  const uuid=p.uuid.toLowerCase();if(!links.has(uuid))continue;
  online.push(uuid);
  if(!['kills','deaths','playtime'].every(k=>Number.isFinite(p[k])&&p[k]>=0&&p[k]<=2147483647))continue;
  const old=s.stats[uuid]??{},rec={...old,uuid,ign:p.ign,kills:Math.floor(p.kills),deaths:Math.floor(p.deaths),playtime:Math.floor(p.playtime),at};
  if(Number.isSafeInteger(p.firstPlayed)&&p.firstPlayed>0&&p.firstPlayed<=at)rec.firstPlayed=p.firstPlayed;
  if(integer(p.achievementCount,10000)&&Array.isArray(p.achievements)&&p.achievements.length<=12&&p.achievements.length<=p.achievementCount&&p.achievements.every(a=>typeof a==='string'&&a.length<=100)){rec.achievementCount=p.achievementCount;rec.achievements=p.achievements.map(a=>clean(a,100));rec.achievementsAt=at;}
  s.stats[uuid]=rec;
 }
 if(validList){s.status.onlineUuids=[...new Set(online)];s.status.observedLinkedUuids=[...links]}
 if(b.profileProtocol!==1)return;
 const snap={available:false,players:{},at,knownUuids:[...links]};
 if(b.fortunesAvailable===true&&Array.isArray(b.fortunes)&&b.fortunes.length<=8){
  const seen=new Set();let ok=true;
  for(const f of b.fortunes){
   if(!f||!validUUID(f.uuid)||!knownFortunes.has(f.id)||typeof f.title!=='string'||!f.title.trim()||f.title.length>80||typeof f.evolved!=='boolean'||!integer(f.stage,5)||!integer(f.progress)){ok=false;break}
   const uuid=f.uuid.toLowerCase();if(seen.has(uuid)){ok=false;break}seen.add(uuid);if(!links.has(uuid))continue;
   const rec={id:f.id,title:clean(f.title,80),evolved:f.evolved,stage:f.stage,progress:f.progress};
   if(integer(f.target)&&f.target>0&&typeof f.metric==='string'&&f.metric.length<=80){rec.metric=clean(f.metric,80);rec.target=f.target}
   snap.players[uuid]=rec;
  }
  if(ok)snap.available=true;else snap.players={};
 }
 s.fortuneSnapshot=snap;
}
