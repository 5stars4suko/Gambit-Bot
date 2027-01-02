import {profilesPanel,profileGuide,profileAccount,profileLinkCode,profileSections} from './profiles.js';
import { Client, GatewayIntentBits, PermissionFlagsBits as P, ChannelType, Events, AttachmentBuilder } from 'discord.js';
import { id,now,clean,publicPlan,privatePlan,roles,configFor,audit,createApplication,reviewApplication,interviewMessage,interviewNextAt,issueLink,queueWhitelist,approvedApplication,requestWhitelist,whitelistMessageRequest,createTicket,completeTask,week } from './core.js';
import {theme,categoryName,legacyCategoryName,categoryMatches,channelName,channelMatches,getWelcome,welcomePayload,em,field,payload,row,btn,select,appEmbed,appButtons,pApp,pTicket,pLink,statusEmbed,leadEmbed,panelPayload} from './presentation.js';
import {sneakpeakChannel,sneakpeakPayload} from './sneakpeak.js';
const staffNames=['Co-Owner','Head Admin','Admin','Moderator','Helper'],seniorNames=staffNames.slice(0,3);
const opt=(name,description,type=3,required=true,choices)=>({name,description,type,required,...(choices?{choices:choices.map(x=>({name:x,value:x}))}:{})});
const cmd=(name,description,options=[])=>({name,description,options});
const sub=(name,description,options=[])=>({name,description,type:1,options});
const user=()=>opt('user','Discord member',6),txt=(n,d,r=true)=>opt(n,d,3,r),choice=(n,d,x)=>opt(n,d,3,true,x),int=(n,d,r=true)=>opt(n,d,4,r);
const cmds=[
 cmd('setup','Scan and configure Gambit server'),cmd('panel','Gambit control center'),
 cmd('refresh-panels','Refresh existing Gambit panel messages in place'),
 cmd('publish','Publish persistent panel',[choice('panel','Panel',['applications','support','whitelist','status','leaderboards','player-profiles'])]),
 cmd('config','Configure Gambit',[sub('channel','Map existing channel',[txt('key','Channel key'),opt('channel','Channel',7)]),sub('role','Map existing role',[choice('key','Role',roles),opt('role','Role',8)]),sub('welcome','Configure welcome message',[txt('message','Use {user}, {username}, {server}, or {memberCount}'),opt('channel','Optional welcome channel',7,false)]),sub('welcome-channel','Set welcome destination',[opt('channel','Welcome text channel',7)]),sub('welcome-enabled','Enable or disable welcome messages',[opt('enabled','Enabled',5)]),sub('welcome-ping','Enable or disable newcomer ping',[opt('enabled','Ping newcomer',5)]),sub('welcome-preview','Preview current welcome message'),sub('sneakpeak-channel','Configure the sneak peek posting channel',[opt('channel','Destination text channel',7)]),sub('quota','Weekly target',[int('target','Weekly quota')]),sub('cooldown','Reapplication cooldown',[int('hours','Hours')]),sub('season','Season label',[txt('name','Name')]),sub('remove-on-leave','Queue dewhitelist on departure',[opt('enabled','Enabled',5)])]),
 cmd('application','Applications',[sub('apply','Submit application'),sub('status','Your applications'),sub('review','Review by ID',[txt('id','Application ID')]),sub('invite','Retry accepted member invite',[user()])]),
 cmd('link','Generate Minecraft verification code'),cmd('whitelist','Manage private SMP admission',[sub('setup','Configure the private whitelist input channel',[{...opt('channel','Private whitelist text channel',7),channel_types:[0]}]),sub('status','Show whitelist channel and bridge status'),sub('add','Whitelist an accepted applicant',[user()]),sub('remove','Remove and block automatic whitelisting',[user()]),sub('unlink','Unlink optional account verification',[user()])]),
 cmd('profile','Minecraft player profile',[opt('user','Discord member',6,false)]),cmd('leaderboard','Player statistics',[choice('sort','Sort',['kills','playtime','deaths'])]),cmd('server','Minecraft status'),
 cmd('ticket','Support tickets',[sub('open','Open ticket'),sub('close','Close current ticket',[txt('reason','Reason')])]),
 cmd('task','Staff tasks',[sub('assign','Assign a task',[user(),txt('description','Task'),txt('due','YYYY-MM-DD')]),sub('list','Your tasks'),sub('complete','Complete a task',[txt('id','Task ID')])]),
 cmd('staff','Staff records',[sub('performance','Weekly performance',[user()]),sub('strike','Record strike',[user(),txt('reason','Reason')]),sub('evaluate','Private evaluation',[user(),txt('notes','Notes')])]),
 cmd('moderate','Discord moderation',[choice('action','Action',['warn','timeout','kick','ban']),user(),txt('reason','Reason'),int('minutes','Timeout minutes',false)]),
 cmd('cases','Moderation cases',[user()]),cmd('event','Events',[sub('create','Schedule an event',[txt('title','Title'),txt('time','ISO 8601 with timezone'),txt('description','Details')]),sub('list','Upcoming events'),sub('cancel','Cancel event',[txt('id','Event ID')])]),
 cmd('inactivity','Inactivity',[sub('request','Request time away',[txt('return','Return YYYY-MM-DD'),txt('reason','Reason')]),sub('list','Your requests')]),
 cmd('sneakpeak','Post a new sneak peek in the configured channel',[txt('message','The message to post'),opt('photo','Attach an image (PNG, JPG, WebP, GIF)',11)]),
 cmd('announce','Post announcement',[opt('channel','Channel',7),txt('title','Title'),txt('message','Message')]),cmd('poll','Create poll',[txt('question','Question')]),cmd('audit','Recent actions')
];
const modal=(custom_id,title,fields)=>({custom_id,title,components:fields.map(f=>row({type:4,custom_id:f[0],label:f[1],style:f[2]??1,required:f[3]??true,max_length:f[4]??500,...(f[5]?{value:f[5]}:{})}))});
export function createDiscord(store,env){
 const client=new Client({intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildMembers,GatewayIntentBits.GuildMessages,GatewayIntentBits.MessageContent]});
 const gids=[env.PUBLIC_GUILD_ID,env.PRIVATE_GUILD_ID],configured=g=>gids.includes(g);
 const isAdmin=i=>i.memberPermissions?.has(P.Administrator);
 async function access(i,senior=false){if(isAdmin(i))return true;const s=await store.get();return (senior?seniorNames:staffNames).map(n=>s.guilds[i.guildId]?.roles[n]).filter(Boolean).some(r=>i.member?.roles?.cache?.has(r)||i.member?.roles?.includes?.(r))}
 async function need(i,senior=false){if(!await access(i,senior))throw Error('You do not have permission.')}
 function admin(i){if(!isAdmin(i))throw Error('Administrator permission required.')}
 async function getChannel(gid,cid){return (await client.guilds.fetch(gid)).channels.fetch(cid)}
 async function sendGuild(gid,key,message){const cid=(await store.get()).guilds[gid]?.channels[key];if(!cid)return null;const ch=await getChannel(gid,cid);if(!ch?.isTextBased())return null;return ch.send(message)}
 async function dm(uid,message){try{await (await client.users.fetch(uid)).send({content:message,allowedMentions:{parse:[]}});return true}catch{return false}}
 async function memberRole(uid,gid=env.PRIVATE_GUILD_ID){const s=await store.get();if(!s.members[uid]?.approved)return false;try{const g=await client.guilds.fetch(gid),m=await g.members.fetch(uid),r=s.guilds[g.id]?.roles['SMP Member'];if(r)await m.roles.add(r,'Approved Gambit member');return Boolean(r)}catch{return false}}
 async function invite(uid){const s=await store.get(),cid=s.guilds[env.PRIVATE_GUILD_ID]?.channels.general;if(!cid||!s.members[uid]?.approved)return false;try{const c=await getChannel(env.PRIVATE_GUILD_ID,cid);const v=await c.createInvite({maxAge:86400,maxUses:1,unique:true,reason:'Approved applicant '+uid});return dm(uid,'Accepted to Gambit SMP! Single-use private invite: '+v.url+'\nDo not share this link.')}catch{return false}}
 async function scan(i){
  const g=i.guild,cfg=(await store.get()).guilds[g.id]??{channels:{},roles:{}};await g.channels.fetch();await g.roles.fetch();const plan=g.id===env.PUBLIC_GUILD_ID?publicPlan:privatePlan;
  let total=0,ready=0,missing=[],candidates=[];
  for(const names of Object.values(plan))for(const n of names){total++;if(g.channels.cache.has(cfg.channels[n]))ready++;else {missing.push(channelName(n));if(g.channels.cache.some(c=>channelMatches(c.name,n)))candidates.push(n)}}
  const roleCandidates=roles.filter(n=>!cfg.roles[n]&&g.roles.cache.some(r=>r.name===n));
  return payload(em('🃏 | Server Setup',g.id===env.PUBLIC_GUILD_ID?'**PUBLIC SERVER**':'**PRIVATE SERVER**',[field('Setup progress',Math.round(ready/total*100)+'% · '+ready+' / '+total+' channels mapped'),field('Missing channels',missing.join(' · ')||'All channels configured'),field('Bot permissions',g.members.me.permissions.has(P.ManageChannels|P.ManageRoles)?'✅ Ready':'⚠️ Missing Manage Channels or Manage Roles'),field('Existing channel matches',candidates.join(', ')||'None'),field('Existing role candidates',roleCandidates.join(', ')||'None'),field('Safe setup','Create missing resources, preview theme changes, or configure welcomes. Existing permissions and channel IDs are preserved.')],{color:theme.gold}),[row(btn('setup:auto','Auto Setup',1,'⚙️'),btn('setup:check','Rescan',2,'🔄'),btn('setup:style','Theme Preview',2,'🎨')),row(btn('setup:welcome','Welcome Settings',2,'👋'),btn('setup:refresh','Refresh Panels',2,'🃏'),btn('panel:home','Control Center',2))]);
 }
 const setupLocks=new Set();
 async function setup(i){
  admin(i);const g=i.guild,privateGuild=g.id===env.PRIVATE_GUILD_ID,plan=privateGuild?privatePlan:publicPlan;
  if(setupLocks.has(g.id))throw Error('Setup already in progress.');setupLocks.add(g.id);
  try{
   await g.roles.fetch();await g.channels.fetch();
   const cfg=structuredClone((await store.get()).guilds[g.id]??{channels:{},roles:{},panels:{}});cfg.categories??={};
   let n=0;
   const map=async (group,key,value)=>{cfg[group]??={};cfg[group][key]=value;await store.tx(st=>{const x=configFor(st,g.id);x[group]??={};x[group][key]=value})};
   for(const name of roles){let r=g.roles.cache.get(cfg.roles[name]);if(!r){r=await g.roles.create({name,permissions:[],reason:'Gambit setup: no privileged permissions'});await map('roles',name,r.id);n++}}
   const staff=staffNames.map(n=>cfg.roles[n]).filter(Boolean),member=cfg.roles['SMP Member'],bot=g.members.me.id;
   for(const [category,names] of Object.entries(plan)){
    const protectedCat=category==='staff'||privateGuild;const allowed=category==='staff'?staff:[member,...staff];
    const botAllowed={id:bot,allow:[P.ViewChannel,P.SendMessages,P.EmbedLinks,P.AttachFiles,P.ManageChannels,P.ReadMessageHistory,P.Connect]};
    const ow=protectedCat?[{id:g.id,deny:[P.ViewChannel]},botAllowed,...allowed.map(id=>({id,allow:[P.ViewChannel,P.SendMessages,P.ReadMessageHistory,P.Connect]}))]:[];
    const validCategory=c=>c?.type===ChannelType.GuildCategory&&(!protectedCat||c.permissionOverwrites.cache.get(g.id)?.deny.has(P.ViewChannel));
    let cat=g.channels.cache.get(cfg.categories[category]);if(!validCategory(cat))cat=g.channels.cache.find(c=>validCategory(c)&&categoryMatches(c.name,category));
    if(!cat){cat=await g.channels.create({name:categoryName(category),type:ChannelType.GuildCategory,permissionOverwrites:ow,reason:'Gambit setup'});n++}
    await map('categories',category,cat.id);
    for(const name of names){
     if(g.channels.cache.has(cfg.channels[name]))continue;
     const voice=name.endsWith('-vc'),type=voice?ChannelType.GuildVoice:ChannelType.GuildText;
     // Do not adopt private/staff candidates from name alone. Admin can map them explicitly.
     let ch=!protectedCat?g.channels.cache.find(c=>channelMatches(c.name,name)&&c.type===type&&!c.permissionOverwrites.cache.get(g.id)?.deny.has(P.ViewChannel)):null;
     if(!ch){
      const readOnly=!voice&&['welcome','announcements','information','rules','sneak-peaks','requirements','applications','accepted-applicants','kit','recipes','server-status','leaderboards','player-profiles'].includes(name);
      const perms=protectedCat?ow.map(x=>({...x,allow:[...(x.allow??[])],deny:[...(x.deny??[])]})):[];
      if(readOnly){const target=privateGuild?member:g.id;const existing=perms.find(x=>x.id===target);if(existing){existing.allow=existing.allow.filter(p=>p!==P.SendMessages);existing.deny.push(P.SendMessages)}else perms.push({id:target,deny:[P.SendMessages]});if(!privateGuild)perms.push(botAllowed,...staff.map(id=>({id,allow:[P.SendMessages]})))}
      ch=await g.channels.create({name:channelName(name),type,parent:cat.id,permissionOverwrites:perms.length?perms:undefined,reason:'Gambit setup'});n++;
     }
     await map('channels',name,ch.id);
    }
   }
   await store.tx(st=>audit(st,i.user.id,'setup.apply',g.id+' created '+n));return n;
  }finally{setupLocks.delete(g.id)}
 }
 async function stylePlan(g){
  await g.channels.fetch();const cfg=(await store.get()).guilds[g.id]??{},plan=g.id===env.PUBLIC_GUILD_ID?publicPlan:privatePlan,changes=[],skipped=[];
  for(const [category,names] of Object.entries(plan)){
   const cat=g.channels.cache.get(cfg.categories?.[category])??g.channels.cache.find(c=>c.type===ChannelType.GuildCategory&&categoryMatches(c.name,category));
   if(cat?.type===ChannelType.GuildCategory&&categoryMatches(cat.name,category)&&cat.name!==categoryName(category))changes.push({channel:cat,newName:categoryName(category)});
   for(const name of names){const c=g.channels.cache.get(cfg.channels?.[name]);if(!c)continue;if(!channelMatches(c.name,name)){skipped.push(c.name);continue}if(c.name!==channelName(name))changes.push({channel:c,newName:channelName(name)})}
  }
  return {changes,skipped};
 }
 async function previewStyle(i){
  const {changes,skipped}=await stylePlan(i.guild);
  return payload(em('🎨 | Gambit Server Theme',changes.length?'**'+changes.length+' existing resources** can be renamed in place. Review the changes below.':'All eligible mapped channels and Gambit categories already use the new theme.',[field('Preview',changes.map(x=>x.channel.name+' → **'+x.newName+'**').join('\n')||'No changes'),field('Preserved','Channel IDs, messages, permission overwrites and category membership. Custom-named mapped channels are skipped.'),...(skipped.length?[field('Custom names skipped',skipped.join(', '))]:[])],{color:theme.gold}),[row(btn('setup:styleapply','Apply Theme',3,'🎨'),btn('setup:check','Back'))])
 }
 async function applyStyle(i){
  admin(i);if(setupLocks.has(i.guildId))throw Error('Setup already running.');setupLocks.add(i.guildId);
  try{const {changes,skipped}=await stylePlan(i.guild);let done=0,fail=0;
   for(const x of changes){try{await x.channel.setName(x.newName,'Gambit theme requested by '+i.user.id);done++}catch(e){fail++;console.error('Theme rename:',e.message)}}
   await store.tx(s=>audit(s,i.user.id,'setup.theme',i.guildId+' renamed '+done+'; failed '+fail));
   return payload(em('🎨 | Theme Applied','**'+done+' renamed** · '+fail+' failed · '+skipped.length+' custom names preserved.\nNo channels were deleted, moved or recreated.',[],{color:fail?theme.gold:theme.green}),[row(btn('setup:check','Back to Setup'),btn('setup:refresh','Refresh Panels'))])
  }finally{setupLocks.delete(i.guildId)}
 }
 async function configureWhitelist(i,ch){
  admin(i);if(i.guildId!==env.PRIVATE_GUILD_ID)throw Error('Run /whitelist setup in the private Gambit Discord server.');
  if(!ch||ch.guildId!==i.guildId||ch.type!==ChannelType.GuildText)throw Error('Select a regular text channel in the private server.');
  const g=i.guild,s=await store.get(),roleId=s.guilds[g.id]?.roles['SMP Member'],role=roleId?await g.roles.fetch(roleId):null;
  if(!role||role.id===g.id||role.managed||role.position>=g.members.me.roles.highest.position)throw Error('Run /setup or map the manageable SMP Member role first.');
  if(ch.permissionsFor(g.roles.everyone)?.has(P.ViewChannel))throw Error('For safety, deny @everyone View Channel on this channel first.');
  if(!ch.permissionsFor(g.members.me)?.has(P.ViewChannel|P.SendMessages|P.ReadMessageHistory|P.EmbedLinks|P.ManageRoles))throw Error('Bot needs View Channel, Send Messages, Read Message History, Embed Links and Manage Roles here.');
  await ch.permissionOverwrites.edit(role,{ViewChannel:true,SendMessages:true,ReadMessageHistory:true},{reason:'Gambit whitelist input setup'});
  await store.tx(st=>{configFor(st,g.id).channels.whitelist=ch.id;audit(st,i.user.id,'configuration.whitelist-channel',ch.id)});
  const old=s.guilds[g.id]?.panels?.whitelist;try{
   let msg;
   if(old?.channel===ch.id){try{msg=await ch.messages.fetch(old.message);if(msg.author.id!==client.user.id)msg=null}catch(e){if(e.code!==10008)throw e}}
   if(msg)await msg.edit(pLink());else msg=await ch.send(pLink());
   await store.tx(st=>{configFor(st,g.id).panels.whitelist={channel:ch.id,message:msg.id}});
  }catch(e){console.error('Whitelist panel:',e.message);return 'Channel configured: <#'+ch.id+'>. Input is active. Panel delivery failed; run /publish panel:whitelist in that channel.'}
  return payload(em('Whitelist channel configured','Accepted applicants can type their approved Minecraft username in <#'+ch.id+'>. The instruction panel is ready.',[field('Access policy','An accepted SMP application from the same Discord account and the exact approved username are required.'),field('Member permissions','SMP Member can view, type, and read history. @everyone remains denied access.'),field('Bridge','Install GambitDiscordBridge 1.1.0, then check /whitelist status.')],{color:theme.green}));
 }

 function assertSneakpeakChannel(g,ch){
  if(!ch||ch.guildId!==g.id||![ChannelType.GuildText,ChannelType.GuildAnnouncement].includes(ch.type))throw Error('Choose a text or announcement channel in this server.');
  if(!ch.permissionsFor(g.members.me)?.has(P.ViewChannel|P.SendMessages|P.AttachFiles))throw Error('The bot needs View Channel, Send Messages and Attach Files in the destination.');
  if(g.id===env.PRIVATE_GUILD_ID&&ch.permissionsFor(g.roles.everyone)?.has(P.ViewChannel))throw Error('The private sneak peek channel must deny @everyone View Channel.');
 }
 function assertWelcomeChannel(g,ch){
  if(!ch||ch.guildId!==g.id||![ChannelType.GuildText,ChannelType.GuildAnnouncement].includes(ch.type))throw Error('Choose a text or announcement channel in this server.');
  if(!ch.permissionsFor(g.members.me)?.has(P.ViewChannel|P.SendMessages|P.EmbedLinks))throw Error('Bot needs View Channel, Send Messages and Embed Links in the welcome channel.');
  if(g.id===env.PRIVATE_GUILD_ID&&ch.permissionsFor(g.roles.everyone)?.has(P.ViewChannel))throw Error('Private welcome channel must deny @everyone View Channel.');
 }
 const memberInfo=(member,g)=>({id:member.id,username:member.user?.username??member.username,server:g.id===env.PRIVATE_GUILD_ID?'Gambit SMP Private':'Gambit SMP',memberCount:g.memberCount,avatar:member.user?.displayAvatarURL?.({size:128})??member.displayAvatarURL?.({size:128})});
 async function welcomeSettings(i){
  admin(i);const s=await store.get(),w=getWelcome(s,i.guildId,i.guildId===env.PRIVATE_GUILD_ID);
  return payload(em('👋 | Welcome Settings','Configure welcome messages independently for this Discord server.',[field('Status',w.enabled?'✅ Enabled':'Disabled',true),field('Newcomer ping',w.ping?'Enabled':'Off',true),field('Destination',w.channel?'<#'+w.channel+'>':'Not configured'),field('Message template',w.message),field('Placeholders','{user} · {username} · {server} · {memberCount} · {rules} · {requirements} · {applications} · {whitelist}')],{color:theme.gold}),[row({type:8,custom_id:'welcome:channel',placeholder:'Choose welcome channel',channel_types:[0,5],min_values:1,max_values:1}),row(btn('welcome:edit','Edit Message',1,'✏️'),btn('welcome:preview','Preview',2,'👁️'),btn('welcome:toggle',w.enabled?'Disable':'Enable',w.enabled?4:3),btn('welcome:ping',w.ping?'Disable Ping':'Enable Ping')),row(btn('setup:check','Back to Setup'))]);
 }
 async function setWelcome(i,patch){
  admin(i);
  if(patch.channel){const ch=await getChannel(i.guildId,patch.channel);assertWelcomeChannel(i.guild,ch)}
  await store.tx(s=>{const cfg=configFor(s,i.guildId);cfg.welcome={...cfg.welcome,...patch};audit(s,i.user.id,'configuration.welcome',i.guildId)});
 }
 async function welcomePreview(i){const s=await store.get(),w=getWelcome(s,i.guildId,i.guildId===env.PRIVATE_GUILD_ID);return welcomePayload(w,memberInfo(i.member??i.user,i.guild),s.guilds[i.guildId],true)}
 async function refreshPanels(i){
  admin(i);const s=await store.get(),items=Object.entries(s.guilds[i.guildId]?.panels??{});
  let edited=0,failed=[];for(const [key,p] of items){try{const body=panelPayload(key,s);if(!body)continue;const c=await getChannel(i.guildId,p.channel),m=await c.messages.fetch(p.message);if(m.author.id!==client.user.id)throw Error('Not a Gambit message');await m.edit(body);edited++}catch(e){failed.push(key);console.error('Panel refresh:',e.message)}}
  return payload(em('🃏 | Panel Refresh','**'+edited+' existing panels refreshed.**\n'+(failed.length?'Could not refresh: '+failed.join(', ')+'. Republish the missing panels.':'No duplicate messages were posted.'),[],{color:failed.length?theme.gold:theme.green}));
 }
 async function nav(i,section='home'){const s=await store.get();if(!await access(i))return payload(em('🃏 | Member Center','Welcome to Gambit SMP. Select a service below.',[field('Applications','Join the SMP or check your recruitment options.'),field('Minecraft','Type your approved username in the private whitelist channel, optionally link your Minecraft account, or view server status.'),field('Support','Contact the staff team privately.')]),[row(btn('apply:menu','Applications',1,'🃏'),btn('link:code','Link Minecraft',2,'🔗'),btn('ticket:open','Support',2,'🎫'),btn('panel:server','Status',2,'🟢'))]);let d='',fields=[],components=[row(select('panel:select',[['Overview','home','🃏'],['Applications','applications','📋'],['Minecraft','minecraft','⛏️'],['Staff & tasks','staff','🛡️'],['Moderation','moderation','⚖️'],['Events','events','📅'],...(isAdmin(i)?[['Setup & configuration','settings']]:[])]))];
 if(section==='home'){d='**Your SMP command center**\nSelect a system below to manage both connected servers.';fields=[field('Open applications',Object.values(s.applications).filter(a=>['pending','claimed','interview'].includes(a.status)).length,true),field('Open tickets',Object.values(s.tickets).filter(t=>t.status==='open').length,true),field('Approved members',Object.values(s.members).filter(m=>m.approved).length,true),field('Linked accounts',Object.keys(s.links).length,true)]}
 if(section==='applications'){await need(i,true);const pending=Object.values(s.applications).filter(a=>['pending','claimed','interview'].includes(a.status)).slice(-15);d=pending.map(a=>a.id+' · '+a.type+' · '+a.status).join('\n')||'No open applications.';if(pending.length)components.push(row(select('app:select',pending.map(a=>[a.type+' · '+a.id,a.id]))))}
 if(section==='minecraft'){d='Account linking, whitelist and live statistics.';components.push(row(btn('panel:server','Status'),btn('panel:leader','Leaderboard'),btn('link:code','Link account')))}
 if(section==='staff'){d='Use /task assign, /task list, /staff performance, /staff strike and /staff evaluate.';fields=[field('Open tasks',Object.values(s.tasks).filter(t=>!t.done).length,true),field('Weekly target',s.config.quota,true)]}
 if(section==='moderation')d='Use /moderate, /cases and /ticket close. Open tickets: '+(Object.values(s.tickets).filter(t=>t.status==='open').slice(0,10).map(t=>t.id).join(', ')||'None');
 if(section==='events'){d=Object.values(s.events).filter(e=>!e.cancelled&&e.time>now()).slice(0,10).map(e=>e.title+' — <t:'+Math.floor(e.time/1000)+':f>').join('\n')||'No upcoming events.';d+='\nUse /event create to schedule one.'}
 if(section==='settings'){admin(i);d='Configure your server without rebuilding existing channels.';components.push(row(btn('setup:check','Smart Setup',1,'⚙️'),btn('setup:welcome','Welcome Settings',2,'👋'),btn('setup:refresh','Refresh Panels',2,'🃏')))}
 return payload(em('♠ | '+({home:'Control Center',applications:'Applications',minecraft:'Minecraft',staff:'Staff & Tasks',moderation:'Moderation',events:'Events',settings:'Settings'}[section]??section),d,fields),components)}
 async function discussTicket(i,kind,subject){const g=i.guild,cfg=(await store.get()).guilds[g.id];if(!cfg)throw Error('Setup required.');const t=await store.tx(st=>createTicket(st,i.user.id,kind,subject,g.id));try{const staff=staffNames.map(n=>cfg.roles[n]).filter(Boolean);const c=await g.channels.create({name:'ticket-'+t.id,type:ChannelType.GuildText,permissionOverwrites:[{id:g.id,deny:[P.ViewChannel]},{id:i.user.id,allow:[P.ViewChannel,P.SendMessages,P.ReadMessageHistory]},{id:g.members.me.id,allow:[P.ViewChannel,P.SendMessages,P.ManageChannels,P.ReadMessageHistory]},...staff.map(id=>({id,allow:[P.ViewChannel,P.SendMessages,P.ReadMessageHistory]}))]});await store.tx(st=>{st.tickets[t.id].channel=c.id});await c.send(payload(em('Support ticket · '+t.id,subject,[field('Opened by','<@'+i.user.id+'>'),field('Type',kind)]),[row(btn('ticket:claim:'+t.id,'Claim'),btn('ticket:close:'+t.id,'Close',4))]));return c.id}catch(e){await store.tx(st=>{st.tickets[t.id].status='failed'});throw e}}
 async function closeTicket(i,t,reason){if(!t||t.status!=='open'||t.guild!==i.guildId)throw Error('No open ticket.');if(t.user!==i.user.id)await need(i);const c=await getChannel(t.guild,t.channel),msgs=await c.messages.fetch({limit:100});const lines=[...msgs.values()].reverse().map(m=>new Date(m.createdTimestamp).toISOString()+' '+m.author.tag+': '+m.content);const transcript=new AttachmentBuilder(Buffer.from(lines.join('\n')),{name:'ticket-'+t.id+'.txt'});if(!await sendGuild(t.guild,'logs',{content:'Ticket '+t.id+' closed: '+clean(reason),files:[transcript],allowedMentions:{parse:[]}}))throw Error('Configure private logs channel before closure.');
 await c.permissionOverwrites.edit(t.user,{SendMessages:false});await c.setName('closed-'+t.id);await store.tx(s=>{const x=s.tickets[t.id];x.status='closed';x.closed=now();x.reason=clean(reason);x.closedBy=i.user.id;audit(s,i.user.id,'ticket.close',t.id)});return 'Ticket closed; latest 100 messages archived.'}
 async function updateApplication(a){const m=await sendGuild(env.PUBLIC_GUILD_ID,'application-review',payload(appEmbed(a),appButtons(a)));if(!m)throw Error('Review channel missing.');await store.tx(s=>{s.applications[a.id].message=m.id;s.applications[a.id].channel=m.channel.id})}
 async function decide(actor,appid,action,reason=''){
 const a=await store.tx(s=>reviewApplication(s,appid,actor,action,reason));let notice='';
 if(action==='interview'){
  const s=await store.get(),vcId=s.guilds[env.PUBLIC_GUILD_ID]?.channels?.['public-vc'];
  const sent=await dm(a.user,interviewMessage(env.PUBLIC_GUILD_ID,vcId));
  const updated=await store.tx(st=>{const current=st.applications[a.id];if(current.interviewLastRequestedAt===a.interviewLastRequestedAt)current.interviewDelivery=sent?'sent':'failed';return current});
  Object.assign(a,updated);
  notice=(sent?'Interview DM sent. Applicant was asked to join Public VC.':'Interview DM failed (possibly closed DMs). Contact the applicant manually.')+' Resend available in one hour.';
 }
 if(action==='deny')notice=await dm(a.user,'Your Gambit application was denied. Reason: '+reason)?'DM sent.':'DM failed — contact manually.';
 if(action==='accept'){if(a.type==='staff')notice=await dm(a.user,'Your staff application was accepted. An administrator will arrange role and onboarding.')?'DM sent.':'DM failed.';else{await memberRole(a.user,env.PUBLIC_GUILD_ID);const granted=await memberRole(a.user),sent=await invite(a.user);notice=(granted?'Member role granted. ':'')+(sent?'Private invite sent.':'Invite/DM failed; use /application invite.');await sendGuild(env.PUBLIC_GUILD_ID,'accepted-applicants',payload(em('Welcome to Gambit SMP','<@'+a.user+'> has been accepted.'))).catch(()=>{})}}
 if(['accept','deny'].includes(action)&&a.interviewChannel){try{const c=await getChannel(env.PUBLIC_GUILD_ID,a.interviewChannel);await c.permissionOverwrites.delete(a.user,'Interview concluded');await c.setName('closed-interview-'+a.id)}catch{}} if(a.message&&a.channel){try{const c=await getChannel(env.PUBLIC_GUILD_ID,a.channel);await (await c.messages.fetch(a.message)).edit(payload(appEmbed(a),appButtons(a)))}catch{}}
 return a.status.toUpperCase()+' · '+a.id+(notice?'\n'+notice:'')}
 async function decision(i,appid,action,reason=''){await need(i,true);return decide(i.user.id,appid,action,reason)} const appModal=type=>modal('applyform:'+type,type==='written'?'Gambit Written Application':'Gambit '+type+' application',type==='staff'?[['details','Experience and why you want to join',2,true,1500]]:type==='written'?[['ign','Minecraft username',1,true,16],['why','Why do you want to join Gambit SMP?',2,true,400],['contribution','What will you contribute? Content plans?',2,true,400],['activity','How active can you be?',2,true,400]]:[['ign','Minecraft username',1,true,16],['link','HTTPS video or streaming channel URL',1,true,500],['details',type==='streamer'?'Analytics and introduction':'Introduction / optional notes',2,type==='streamer',1500]]);
 const ticketModal=()=>modal('ticketform','Open support ticket',[['type','General / report / bug / appeal / partner',1,true,50],['subject','Describe your request',2,true,500]]);
 async function respond(i,p){const x=typeof p==='string'?{content:p,allowedMentions:{parse:[]}}:p;if(i.deferred||i.replied)return i.editReply(x);return i.reply({...x,ephemeral:true})}
 client.on(Events.InteractionCreate,async i=>{
 if(!i.inGuild()||!configured(i.guildId)){if(i.isRepliable())await i.reply({content:'This bot operates only on the configured Gambit servers.',ephemeral:true}).catch(()=>{});return}
 try{
 if(i.isButton()||i.isStringSelectMenu()||i.isChannelSelectMenu()){
 const [a,b,c]=i.customId.split(':');
 if(a==='profiles'){
  if(i.guildId!==env.PRIVATE_GUILD_ID)throw Error('Player Profiles is available only in the private Gambit server.');
  const st=await store.get();
  if(i.channelId!==st.guilds[i.guildId]?.channels?.['player-profiles'])throw Error('Use the configured player-profiles channel.');
  if(b==='section'||b==='refresh'){const section=b==='section'&&i.isStringSelectMenu()?i.values[0]:c;if(!profileSections.includes(section))throw Error('Unknown profile section.');await i.deferUpdate();return i.editReply(profileAccount(await store.get(),i.user.id,section));}
  await i.deferReply({ephemeral:true});
  if(b==='generate')return respond(i,profileLinkCode(await store.tx(state=>issueLink(state,i.user.id))));
  if(b==='guide'||(b==='entry'&&i.isStringSelectMenu()&&i.values[0]==='guide'))return respond(i,profileGuide(st,i.user.id,i.guildId));
  if(b==='account'||(b==='entry'&&i.isStringSelectMenu()&&i.values[0]==='account'))return respond(i,profileAccount(st,i.user.id));
  throw Error('Unknown profile option.');
 }
 if(a==='welcome'&&b==='edit'){admin(i);const w=getWelcome(await store.get(),i.guildId,i.guildId===env.PRIVATE_GUILD_ID);return await i.showModal(modal('welcomeform','Edit welcome message',[['message','Welcome template',2,true,1500,clean(w.message,1500)]]))}
 if(a==='apply'&&b!=='menu')return await i.showModal(appModal(b));
 if(a==='app'&&b==='deny'){await need(i,true);return await i.showModal(modal('denyform:'+c,'Deny application',[['reason','Denial reason',2,true,1000]]))}
 if(a==='ticket'&&b==='open')return await i.showModal(ticketModal());
 if(a==='ticket'&&b==='close')return await i.showModal(modal('closeform:'+c,'Close ticket',[['reason','Closure reason',2,true,500]]));
 await i.deferReply({ephemeral:true});
 if(a==='setup'){admin(i);if(b==='auto'){const n=await setup(i);return respond(i,payload(em('✅ | Setup Complete','Created '+n+' resources. Assign trusted staff roles manually and review existing permission overrides.',[],{color:theme.green}),[row(btn('setup:check','View Setup'),btn('setup:welcome','Configure Welcome'),btn('setup:style','Theme Preview'))]))}if(b==='style')return respond(i,await previewStyle(i));if(b==='styleapply')return respond(i,await applyStyle(i));if(b==='welcome')return respond(i,await welcomeSettings(i));if(b==='refresh')return respond(i,await refreshPanels(i));return respond(i,await scan(i))}
 if(a==='welcome'){admin(i);const w=getWelcome(await store.get(),i.guildId,i.guildId===env.PRIVATE_GUILD_ID);if(b==='channel')await setWelcome(i,{channel:i.values[0]});else if(b==='toggle')await setWelcome(i,{enabled:!w.enabled});else if(b==='ping')await setWelcome(i,{ping:!w.ping});else if(b==='preview')return respond(i,await welcomePreview(i));return respond(i,await welcomeSettings(i))}
 if(a==='panel'){if(b==='server')return respond(i,payload(statusEmbed(await store.get())));if(b==='leader')return respond(i,payload(leadEmbed(await store.get())));return respond(i,await nav(i,b==='select'?i.values[0]:b))}
 if(a==='apply'&&b==='menu')return respond(i,pApp());
 if(a==='app'&&b==='select'){await need(i,true);const app=(await store.get()).applications[i.values[0]];if(!app)throw Error('Application missing.');return respond(i,payload(appEmbed(app),appButtons(app)))}
 if(a==='app')return respond(i,await decision(i,c,b));
 if(a==='link')return respond(i,'Verification code: **'+await store.tx(s=>issueLink(s,i.user.id))+'**\nExpires in 15 minutes. Run /gambitlink CODE in Minecraft. Never share this code.');
 if(a==='ticket'&&b==='claim'){await need(i);await store.tx(s=>{const t=s.tickets[c];if(!t||t.status!=='open'||t.guild!==i.guildId)throw Error('Invalid ticket.');if(t.claim&&t.claim!==i.user.id)throw Error('Already claimed.');t.claim=i.user.id;audit(s,i.user.id,'ticket.claim',c)});return respond(i,'Ticket claimed.')}
 if(a==='rsvp'){await store.tx(s=>{const e=s.events[b];if(!e||e.cancelled||e.time<=now())throw Error('Event unavailable.');e.rsvp??=[];if(e.rsvp.includes(i.user.id))e.rsvp=e.rsvp.filter(u=>u!==i.user.id);else e.rsvp.push(i.user.id)});return respond(i,'RSVP toggled.')}
 if(a==='inactive'){await need(i,true);await store.tx(s=>{const r=s.inactivity[c];if(!r||r.status!=='pending')throw Error('Request closed.');r.status=b==='approve'?'approved':'denied';r.reviewer=i.user.id;audit(s,i.user.id,'inactivity.'+r.status,c)});const r=(await store.get()).inactivity[c];await dm(r.user,'Inactivity request '+r.status+'.');return respond(i,'Request '+r.status+'.')}
 return respond(i,'Unsupported action.')}
 if(i.isModalSubmit()){await i.deferReply({ephemeral:true});const [a,b]=i.customId.split(':');const f=n=>{try{return i.fields.getTextInputValue(n)}catch{return ''}};
 if(a==='welcomeform'){admin(i);const message=clean(f('message'),1500);if(!message)throw Error('Enter a welcome message.');await setWelcome(i,{message});return respond(i,await welcomeSettings(i))}
 if(a==='applyform'){if(!(await store.get()).guilds[env.PUBLIC_GUILD_ID]?.channels['application-review'])throw Error('Review channel not configured.');const app=await store.tx(st=>createApplication(st,{user:i.user.id,type:b,ign:f('ign'),link:f('link'),details:f('details'),answers:b==='written'?{why:f('why'),contribution:f('contribution'),activity:f('activity')}:undefined}));try{await updateApplication(app)}catch{return respond(i,'Application saved: '+app.id+'. Review delivery failed; contact staff with ID.')}return respond(i,'Submitted! ID: '+app.id)}
 if(a==='denyform')return respond(i,await decision(i,b,'deny',f('reason')));
 if(a==='ticketform')return respond(i,'Ticket opened: <#'+await discussTicket(i,f('type'),f('subject'))+'>');
 if(a==='closeform')return respond(i,await closeTicket(i,(await store.get()).tickets[b],f('reason')))}
 if(!i.isChatInputCommand())return;const name=i.commandName,sub=i.options.getSubcommand(false),str=n=>i.options.getString(n),uid=()=>i.options.getUser('user')?.id,member=()=>i.options.getMember('user');
 if(name==='ticket'&&sub==='open')return await i.showModal(ticketModal());
 await i.deferReply({ephemeral:true});
 if(name==='setup'){admin(i);return respond(i,await scan(i))}if(name==='panel')return respond(i,await nav(i));
 if(name==='refresh-panels')return respond(i,await refreshPanels(i));
 if(name==='config'){admin(i);const g=i.guildId;
 if(sub==='channel'&&str('key')==='whitelist')return respond(i,await configureWhitelist(i,i.options.getChannel('channel')));
 if(sub==='sneakpeak-channel'){const c=i.options.getChannel('channel');assertSneakpeakChannel(i.guild,c);await store.tx(s=>{configFor(s,i.guildId).sneakpeakChannel=c.id;audit(s,i.user.id,'configuration.sneakpeak-channel',c.id)});return respond(i,'Sneak peeks will be posted in <#'+c.id+'>. Use /sneakpeak message photo to post.')}
 if(sub==='welcome-preview')return respond(i,await welcomePreview(i));
 if(sub==='welcome'||sub==='welcome-channel'){const c=i.options.getChannel('channel');const patch={};if(c){assertWelcomeChannel(i.guild,c);patch.channel=c.id}if(sub==='welcome'){patch.message=clean(str('message'),1500);if(!patch.message)throw Error('Enter a welcome message.')}await setWelcome(i,patch);return respond(i,await welcomeSettings(i))}
 if(sub==='welcome-enabled'||sub==='welcome-ping'){await setWelcome(i,{[sub==='welcome-enabled'?'enabled':'ping']:i.options.getBoolean('enabled')});return respond(i,await welcomeSettings(i))}await store.tx(s=>{const cfg=configFor(s,g);
 if(sub==='channel'){const key=str('key'),ch=i.options.getChannel('channel'),plan=g===env.PUBLIC_GUILD_ID?publicPlan:privatePlan;if(!Object.values(plan).flat().includes(key))throw Error('Unknown channel key. Use a key from the setup plan.');const voice=key.endsWith('-vc');if(!ch||ch.guildId!==g||(voice?ch.type!==ChannelType.GuildVoice:![ChannelType.GuildText,ChannelType.GuildAnnouncement].includes(ch.type)))throw Error('Choose a matching text or voice channel from this server.');if((g===env.PRIVATE_GUILD_ID||['application-review','staff-chat','staff-management','player-reports','logs','interview-vc','staff-vc'].includes(key))&&ch.permissionsFor(i.guild.roles.everyone)?.has(P.ViewChannel))throw Error('Protected channel must deny @everyone View Channel. Verify all role permissions.');if(key==='welcome'){assertWelcomeChannel(i.guild,ch);cfg.welcome={...cfg.welcome,channel:ch.id}}cfg.channels[key]=ch.id}
 if(sub==='role'){const r=i.options.getRole('role');if(r.id===i.guild.id||r.managed||r.position>=i.guild.members.me.roles.highest.position)throw Error('Choose a manageable role below bot.');if(str('key')==='SMP Member'&&(r.permissions.has(P.Administrator)||r.permissions.has(P.ManageRoles)||r.permissions.has(P.ManageGuild)||r.permissions.has(P.BanMembers)||r.permissions.has(P.KickMembers)||r.permissions.has(P.ManageChannels)||r.permissions.has(P.ModerateMembers)||r.permissions.has(P.ManageWebhooks)||r.permissions.has(P.ManageMessages)))throw Error('SMP Member role cannot be privileged.');cfg.roles[str('key')]=r.id}
 if(sub==='quota'){const n=i.options.getInteger('target');if(n<1||n>1000)throw Error('Quota 1–1000.');s.config.quota=n}
 if(sub==='cooldown'){const n=i.options.getInteger('hours');if(n<0||n>720)throw Error('Cooldown 0–720 hours.');s.config.reapplyHours=n}
 if(sub==='season')s.config.season=clean(str('name'),80);
 if(sub==='remove-on-leave')s.config.removeOnLeave=i.options.getBoolean('enabled');audit(s,i.user.id,'configuration.'+sub,g)});return respond(i,'Configuration saved.')}
 if(name==='publish'){admin(i);const key=str('panel'),s=await store.get(),p=panelPayload(key,s),old=s.guilds[i.guildId]?.panels?.[key];if(!p)throw Error('Invalid panel.');if(key==='whitelist'&&(i.guildId!==env.PRIVATE_GUILD_ID||i.channelId!==s.guilds[i.guildId]?.channels?.whitelist))throw Error('Use /whitelist setup in the private server, then publish in its configured channel.');if(key==='player-profiles'&&(i.guildId!==env.PRIVATE_GUILD_ID||i.channelId!==s.guilds[i.guildId]?.channels?.['player-profiles']||i.channel?.type!==ChannelType.GuildText||i.channel.permissionsFor(i.guild.roles.everyone)?.has(P.ViewChannel)))throw Error('Publish in the mapped, protected private player-profiles text channel. Use /config channel key:player-profiles to map it.');if(!i.channel?.isTextBased())throw Error('Choose a text channel.');if(old?.channel===i.channelId){try{const m=await i.channel.messages.fetch(old.message);if(m.author.id!==client.user.id)throw Error('Not a Gambit message.');await m.edit(p);return respond(i,'Existing panel refreshed in place.')}catch(e){if(e.code!==10008)throw e}}const m=await i.channel.send(p);await store.tx(st=>{configFor(st,i.guildId).panels[key]={channel:i.channelId,message:m.id}});return respond(i,'Panel published.')}
 if(name==='application'){if(sub==='apply')return respond(i,pApp());if(sub==='status'){const mine=Object.values((await store.get()).applications).filter(a=>a.user===i.user.id).slice(-10);return respond(i,payload(em('Your applications',mine.map(a=>a.id+' · '+a.type+' · '+a.status).join('\n')||'No applications.')))}await need(i,true);if(sub==='invite')return respond(i,await invite(uid())?'Invite DM sent.':'Invite failed (not approved, missing setup, or DMs closed).');const a=(await store.get()).applications[str('id')];if(!a)throw Error('Application missing.');return respond(i,payload(appEmbed(a),appButtons(a)))}
 if(name==='link')return respond(i,'Private code: **'+await store.tx(s=>issueLink(s,i.user.id))+'**\nRun /gambitlink CODE in Minecraft within 15 minutes.');
 if(name==='whitelist'){
  if(i.guildId!==env.PRIVATE_GUILD_ID)throw Error('Manage whitelist access in the private Gambit Discord server.');
  if(sub==='setup')return respond(i,await configureWhitelist(i,i.options.getChannel('channel')));
  await need(i,true);
  if(sub==='status'){const s=await store.get(),cid=s.guilds[i.guildId]?.channels?.whitelist,ready=s.status?.bridgeProtocol===2&&now()-s.status.at<90000;return respond(i,payload(em('Whitelist settings',cid?'Listening in <#'+cid+'>.':'No channel configured. Run /whitelist setup.',[field('Bridge',ready?'Ready for username requests':'Waiting for bridge 1.1.0 or later to send a heartbeat.'),field('Pending requests',Object.values(s.jobs).filter(j=>['queued','leased'].includes(j.status)).length),field('Policy','Accepted application + exact approved username. Discord roles alone do not grant access.')],{color:ready?theme.green:theme.gold})))}
  if(sub==='unlink'){await store.tx(s=>{if(!s.links[uid()])throw Error('No link.');delete s.links[uid()];delete s.tokens[uid()];audit(s,i.user.id,'minecraft.unlink',uid())});return respond(i,'Optional account link removed. Whitelist unchanged.')}
  if(sub==='add'){const result=await store.tx(s=>{const a=approvedApplication(s,uid());if(!a)throw Error('This member has no accepted SMP application.');return requestWhitelist(s,uid(),a.ign,i.user.id,null,true)});return respond(i,'Approved account '+result.ign+' queued or already processing. The bridge must confirm the whitelist update.') }
  if(sub==='remove'){const j=await store.tx(s=>queueWhitelist(s,uid(),false,i.user.id));return respond(i,j.id?'Removal queued: '+j.id+'. Self-service access blocked until staff add this applicant again.':'Pending request cancelled. Self-service access blocked until staff add this applicant again.')}
 }
 if(name==='profile'){const s=await store.get();if(i.guildId===env.PRIVATE_GUILD_ID&&(!uid()||uid()===i.user.id)&&i.channelId===s.guilds[i.guildId]?.channels?.['player-profiles'])return respond(i,profileAccount(s,i.user.id));const l=s.links[uid()??i.user.id];if(!l)throw Error('No linked account.');const x=s.stats[l.uuid];return respond(i,payload(em('Player · '+l.ign,x?'Minecraft stats':'No statistics yet.',x?[field('Kills',x.kills,true),field('Deaths',x.deaths,true),field('K/D',x.deaths?(x.kills/x.deaths).toFixed(2):x.kills,true),field('Playtime',Math.floor(x.playtime/1200)+' min',true)]:[])))}
 if(name==='leaderboard')return respond(i,payload(leadEmbed(await store.get(),str('sort'))));if(name==='server')return respond(i,payload(statusEmbed(await store.get())));
 if(name==='ticket'&&sub==='close'){const t=Object.values((await store.get()).tickets).find(t=>t.channel===i.channelId);return respond(i,await closeTicket(i,t,str('reason')))}
 if(name==='task'){await need(i);if(sub==='assign'){await need(i,true);const due=str('due');if(!/^\d{4}-\d{2}-\d{2}$/.test(due)||!Number.isFinite(Date.parse(due)))throw Error('Use YYYY-MM-DD.');const t=await store.tx(s=>{const t={id:id(),user:uid(),description:clean(str('description')),due,creator:i.user.id,created:now()};s.tasks[t.id]=t;audit(s,i.user.id,'task.assign',t.id);return t});await dm(t.user,'New task '+t.id+': '+t.description+' · due '+t.due);return respond(i,'Assigned '+t.id)}if(sub==='complete'){await store.tx(s=>completeTask(s,str('id'),i.user.id,isAdmin(i)));return respond(i,'Task completed.')}return respond(i,payload(em('Your tasks',Object.values((await store.get()).tasks).filter(t=>t.user===i.user.id&&!t.done).map(t=>t.id+' · '+t.description+' · '+t.due).slice(0,15).join('\n')||'No tasks.')))}
 if(name==='staff'){await need(i,true);const s=await store.get(),u=uid();if(sub==='performance'){const start=Date.parse(week()),tasks=Object.values(s.tasks).filter(t=>t.user===u&&t.done>=start).length,tickets=Object.values(s.tickets).filter(t=>t.claim===u&&t.closed>=start).length,apps=Object.values(s.applications).filter(a=>a.reviewer===u&&a.updated>=start&&['accepted','denied'].includes(a.status)).length;return respond(i,payload(em('Weekly performance','Week of '+week(),[field('Tasks',tasks,true),field('Tickets',tickets,true),field('Applications',apps,true),field('Goal',tasks+tickets+apps+'/'+s.config.quota)])))}admin(i);await store.tx(st=>{st.cases.push({id:id(),type:sub,user:u,actor:i.user.id,reason:clean(str(sub==='strike'?'reason':'notes')),at:now(),guild:i.guildId});audit(st,i.user.id,'staff.'+sub,u)});return respond(i,'Private record saved.')}
 if(name==='moderate'){await need(i);const act=str('action'),m=member(),reason=clean(str('reason'));if(!m||!reason)throw Error('Member and reason required.');if(m.id===i.user.id||m.id===i.guild.ownerId||m.user.bot||(!isAdmin(i)&&m.roles.highest.position>=i.member.roles.highest.position))throw Error('Cannot moderate this target.');if(act==='timeout'){if(!i.memberPermissions.has(P.ModerateMembers)||!m.moderatable)throw Error('Moderate Members permission and hierarchy required.');const min=i.options.getInteger('minutes')??10;if(min<1||min>40320)throw Error('Timeout must be 1–40320 minutes.');await m.timeout(min*60000,reason)}if(act==='kick'){if(!i.memberPermissions.has(P.KickMembers)||!m.kickable)throw Error('Kick Members permission required.');await m.kick(reason)}if(act==='ban'){if(!i.memberPermissions.has(P.BanMembers)||!m.bannable)throw Error('Ban Members permission required.');await m.ban({reason})}const record=await store.tx(s=>{const c={id:id(),type:act,user:m.id,actor:i.user.id,reason,at:now(),guild:i.guildId};s.cases.push(c);audit(s,i.user.id,'moderation.'+act,c.id);return c});await sendGuild(i.guildId,'logs',payload(em('Moderation · '+record.id,act+' · <@'+m.id+'>\n'+reason))).catch(()=>{});return respond(i,'Case saved: '+record.id)}
 if(name==='cases'){await need(i);const cases=(await store.get()).cases.filter(c=>c.user===uid()&&c.guild===i.guildId&&(isAdmin(i)||!['strike','evaluate'].includes(c.type))).slice(-10);return respond(i,payload(em('Case history',cases.map(c=>c.id+' · '+c.type+' · '+c.reason).join('\n')||'No cases.')))}
 if(name==='event'){if(sub==='list'){const s=await store.get();return respond(i,payload(em('Upcoming events',Object.values(s.events).filter(e=>e.time>now()&&!e.cancelled).map(e=>e.id+' · '+e.title+' · <t:'+Math.floor(e.time/1000)+':f>').slice(0,15).join('\n')||'No upcoming events.')))}await need(i,true);if(sub==='cancel'){await store.tx(s=>{const e=s.events[str('id')];if(!e)throw Error('Event missing.');e.cancelled=true;audit(s,i.user.id,'event.cancel',e.id)});return respond(i,'Event cancelled.')}const time=Date.parse(str('time'));if(!Number.isFinite(time)||time<=now()||!/(Z|[+-]\d\d:\d\d)$/i.test(str('time')))throw Error('Provide future ISO 8601 with timezone.');const e=await store.tx(s=>{const e={id:id(),title:clean(str('title'),100),time,description:clean(str('description')),rsvp:[],guild:i.guildId,reminded:false};s.events[e.id]=e;audit(s,i.user.id,'event.create',e.id);return e});await sendGuild(i.guildId,'events',payload(em(e.title,e.description+'\n<t:'+Math.floor(e.time/1000)+':F>'),[row(btn('rsvp:'+e.id,'Toggle RSVP',1))])).catch(()=>{});return respond(i,'Event saved: '+e.id)}
 if(name==='inactivity'){if(sub==='list')return respond(i,payload(em('Your inactivity requests',Object.values((await store.get()).inactivity).filter(r=>r.user===i.user.id).map(r=>r.id+' · '+r.until+' · '+r.status).slice(-10).join('\n')||'No requests.')));const until=str('return');if(!/^\d{4}-\d{2}-\d{2}$/.test(until)||!Number.isFinite(Date.parse(until))||Date.parse(until)<Date.now()-86400000)throw Error('Enter future return date YYYY-MM-DD.');const r=await store.tx(s=>{const r={id:id(),until,reason:clean(str('reason')),user:i.user.id,status:'pending'};s.inactivity[r.id]=r;return r});await sendGuild(env.PRIVATE_GUILD_ID,'staff-management',payload(em('Inactivity request · '+r.id,'<@'+r.user+'> until '+r.until+'\n'+r.reason),[row(btn('inactive:approve:'+r.id,'Approve',3),btn('inactive:deny:'+r.id,'Deny',4))])).catch(()=>{});return respond(i,'Request submitted: '+r.id)}
 if(name==='sneakpeak'){
  await need(i,true);
  const cid=sneakpeakChannel(await store.get(),i.guildId);
  if(!cid)throw Error('No sneak peek channel configured. Run /config sneakpeak-channel first.');
  const ch=await getChannel(i.guildId,cid);
  assertSneakpeakChannel(i.guild,ch);
  const body=sneakpeakPayload(str('message'),i.options.getAttachment('photo',true));
  await ch.send(body); // No content, attachment URL, or post record is saved to Gambit storage.
  return respond(i,'Sneak peek posted in <#'+ch.id+'>.');
 }
 if(name==='announce'){await need(i,true);const c=i.options.getChannel('channel');if(!c.isTextBased()||c.guildId!==i.guildId)throw Error('Choose text channel.');await c.send(payload(em(str('title'),str('message'))));return respond(i,'Announcement sent.')}
 if(name==='poll'){await need(i,true);const m=await i.channel.send(payload(em('Community poll',str('question'))));await m.react('✅');await m.react('❌');return respond(i,'Poll posted.')}
 if(name==='audit'){admin(i);const a=(await store.get()).audit.slice(0,15);return respond(i,payload(em('Recent activity',a.map(x=>x.action+' · '+x.actor+' · '+x.detail).join('\n')||'No activity.')))}
 return respond(i,'Unknown command.');
 }catch(e){console.error('Interaction error:',e.message);await respond(i,'Could not complete: '+clean(e.message,400)).catch(()=>{})}
 });
 client.once(Events.ClientReady,async()=>{console.log('Gambit ready as '+client.user.tag);for(const gid of gids){try{const g=await client.guilds.fetch(gid);await g.commands.set(cmds);console.log('Registered commands in '+g.name)}catch(e){console.error('Command registration',gid,e.message)}}});
 client.on(Events.GuildMemberAdd,async m=>{if(!configured(m.guild.id)||m.user.bot)return;try{const s=await store.get(),priv=m.guild.id===env.PRIVATE_GUILD_ID;if(priv&&!s.members[m.id]?.approved)return;await memberRole(m.id,m.guild.id);const w=getWelcome(s,m.guild.id,priv);if(!w.enabled||!w.channel)return;const ch=await getChannel(m.guild.id,w.channel);assertWelcomeChannel(m.guild,ch);await ch.send(welcomePayload(w,memberInfo(m,m.guild),s.guilds[m.guild.id]));}catch(e){console.error('Welcome:',e.message)}});
 client.on(Events.GuildMemberRemove,async m=>{if(m.guild.id!==env.PRIVATE_GUILD_ID)return;try{await store.tx(s=>{if(s.config.removeOnLeave&&(s.links[m.id]||s.admissions?.[m.id]||Object.values(s.jobs).some(j=>j.user===m.id&&['queued','leased'].includes(j.status))))queueWhitelist(s,m.id,false,'system')})}catch(e){console.error('Leave:',e.message)}});
 const whitelistThrottle=new Map();
 client.on(Events.MessageCreate,async m=>{
  if(m.guildId!==env.PRIVATE_GUILD_ID||m.author.bot||m.webhookId||m.channel.type!==ChannelType.GuildText)return;
  try{
   const s=await store.get();if(s.guilds[m.guildId]?.channels?.whitelist!==m.channelId)return;
   const prev=whitelistThrottle.get(m.author.id)??0;if(now()-prev<3000)return;
   whitelistThrottle.set(m.author.id,now());if(whitelistThrottle.size>5000)for(const [u,t] of whitelistThrottle)if(now()-t>60000)whitelistThrottle.delete(u);
   let content;
   try{
    const r=await store.tx(st=>whitelistMessageRequest(st,{guild:m.guildId,privateGuild:env.PRIVATE_GUILD_ID,channel:m.channelId,user:m.author.id,content:m.content,message:m.id}));
    if(!r)return;
    content=r.state==='active'?'**Already whitelisted:** '+r.ign+'.':r.state==='pending'?'**Already processing:** '+r.ign+'. Please wait for confirmation.':'**Request received:** '+r.ign+'. Your application was verified. Wait for the Minecraft server to confirm whitelisting.';
   }catch(e){content='**Whitelist request denied:** '+clean(e.message,200)}
   await m.reply({content,allowedMentions:{parse:[],repliedUser:false}});
  }catch(e){console.error('Whitelist message:',e.message)}
 });
 async function deliverWhitelistResults(s){
  for(const j of Object.values(s.jobs).filter(j=>j.notify&&!j.notifiedAt&&['done','failed','cancelled'].includes(j.status)).slice(0,30)){
   if(j.notify.channel!==s.guilds[env.PRIVATE_GUILD_ID]?.channels?.whitelist){await store.tx(st=>{if(st.jobs[j.id])st.jobs[j.id].notifiedAt=now()});continue}
   try{
    const ch=await getChannel(env.PRIVATE_GUILD_ID,j.notify.channel);
    if(ch.permissionsFor(ch.guild.roles.everyone)?.has(P.ViewChannel))continue;
    const message=j.status==='done'&&j.kind==='whitelist'&&j.allow?'**Whitelisted successfully!** '+j.ign+' can now join Gambit SMP.':'**Whitelist request not completed.** '+clean(j.result,170)+' Try again or contact staff.';
    await ch.send({content:'<@'+j.user+'> '+message,allowedMentions:{parse:[]}});
    await store.tx(st=>{if(st.jobs[j.id])st.jobs[j.id].notifiedAt=now()});
   }catch(e){console.error('Whitelist confirmation:',e.message)}
  }
 }

 let running=false;async function tick(){if(running||!client.isReady())return;running=true;try{const s=await store.get();await deliverWhitelistResults(s);for(const gid of gids){for(const [key,p] of Object.entries(s.guilds[gid]?.panels??{})){if(!['status','leaderboards'].includes(key))continue;try{const c=await getChannel(gid,p.channel);await (await c.messages.fetch(p.message)).edit(panelPayload(key,s))}catch(e){console.error('Panel update:',e.message)}}}
 for(const e of Object.values(s.events)){if(e.cancelled||e.reminded||e.time<now()||e.time-now()>3600000)continue;await store.tx(st=>{st.events[e.id].reminded=true});await sendGuild(e.guild,'events',payload(em('Event reminder',e.title+' starts <t:'+Math.floor(e.time/1000)+':R>.'))).catch(()=>{});for(const u of e.rsvp??[])await dm(u,'Reminder: '+e.title+' starts <t:'+Math.floor(e.time/1000)+':R>.')}}
 catch(e){console.error('Background tick:',e.message)}finally{running=false}}
 const timer=setInterval(tick,60000);timer.unref();
 return {client,cmds,access,sendGuild,memberRole,invite,reviewFromDashboard:decide,async login(){await client.login(env.DISCORD_TOKEN)},stop(){clearInterval(timer);client.destroy()}};
}



