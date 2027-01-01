import http from 'node:http';
import { createHmac,randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { equal,now,clean,validUUID,validIGN,verifyLink,queueWhitelist,audit } from './core.js';
const WEB=fileURLToPath(new URL('../web/',import.meta.url));
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
const redirect=(res,url,headers={})=>{res.writeHead(302,{Location:url,...headers});res.end()};
const body=async req=>{let data='';for await(const chunk of req){data+=chunk;if(data.length>512000)throw Error('Request too large.')}return JSON.parse(data||'{}')};
const cookie=(req,key)=>String(req.headers.cookie??'').split(';').map(x=>x.trim()).find(x=>x.startsWith(key+'='))?.slice(key.length+1);
const number=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
export function createHttp(store,bot,env){
 const base=env.BASE_URL?.replace(/\/$/,'')||'',secure=base.startsWith('https://')?'; Secure':'';
 const sign=v=>createHmac('sha256',env.SESSION_SECRET).update(v).digest('base64url');
 const encode=o=>{const v=Buffer.from(JSON.stringify(o)).toString('base64url');return v+'.'+sign(v)};
 const decode=v=>{try{const [p,s]=v.split('.');if(!equal(sign(p),s))return null;const o=JSON.parse(Buffer.from(p,'base64url'));return o.exp>now()?o:null}catch{return null}};
 const setCookie=(key,value,max)=>key+'='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+max+secure;
 async function isAdminBoth(uid){if(!bot.client.isReady())return false;try{for(const gid of [env.PUBLIC_GUILD_ID,env.PRIVATE_GUILD_ID]){const g=await bot.client.guilds.fetch(gid),m=await g.members.fetch({user:uid,force:true});if(!m.permissions.has(8n))return false}return true}catch{return false}}
 async function session(req){const o=decode(cookie(req,'gambit_session'));return o&&await isAdminBoth(o.uid)?o:null}
 async function bridge(req,res,path){
  if(!equal(req.headers.authorization,'Bearer '+env.BRIDGE_SECRET))return json(res,401,{error:'Unauthorized'});
  if(req.method!=='POST')return json(res,405,{error:'POST required'});
  const b=await body(req);
  if(path==='/bridge/heartbeat'){
   if(!number(b.online,0,100000)||!number(b.max,1,100000)||!number(b.tps,0,30)||!Array.isArray(b.players)||b.players.length>500)return json(res,400,{error:'Invalid heartbeat'});
   const jobs=await store.tx(s=>{s.status={online:b.online,max:b.max,tps:b.tps,version:clean(b.version,100),at:now()};const linked=new Set(Object.values(s.links).map(x=>x.uuid));for(const p of b.players){if(validUUID(p.uuid)&&linked.has(p.uuid.toLowerCase())&&validIGN(p.ign)&&['kills','deaths','playtime'].every(k=>number(p[k],0,2147483647)))s.stats[p.uuid.toLowerCase()]={uuid:p.uuid.toLowerCase(),ign:p.ign,kills:Math.floor(p.kills),deaths:Math.floor(p.deaths),playtime:Math.floor(p.playtime),at:now()}}const list=Object.values(s.jobs).filter(j=>j.status==='queued'||(j.status==='leased'&&j.lease<now())).slice(0,20);for(const j of list){j.status='leased';j.lease=now()+60000;j.attempt=(j.attempt??0)+1;if(j.attempt>5){j.status='failed';j.result='Retry limit exceeded'}}return list.filter(j=>j.status==='leased').map(({id,kind,uuid,allow})=>({id,kind,uuid,allow}))});return json(res,200,{jobs})
  }
  if(path==='/bridge/verify'){try{const l=await store.tx(s=>{const link=verifyLink(s,b);queueWhitelist(s,link.user,true,'bridge');return link});return json(res,200,{ok:true,ign:l.ign})}catch(e){return json(res,400,{error:'Code invalid, expired, wrong account, or account already linked.'})}}
  if(path==='/bridge/ack'){const ok=await store.tx(s=>{const j=s.jobs[b.id];if(!j||!['leased','done','failed'].includes(j.status))return false;if(j.status==='leased'){j.status=b.ok===true?'done':'failed';j.result=clean(b.message,200);j.completed=now();audit(s,'bridge','minecraft.whitelist.'+j.status,j.id)}return true});return json(res,ok?200:404,{ok})}
  return json(res,404,{error:'Not found'});
 }
 const server=http.createServer(async(req,res)=>{try{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'");
  const u=new URL(req.url,'http://localhost'),path=u.pathname;
  if(path==='/health')return json(res,200,{ok:true,discord:bot.client.isReady()});
  if(path.startsWith('/bridge/'))return await bridge(req,res,path);
  if(path==='/auth/login'){if(!base||!env.DISCORD_CLIENT_SECRET)return json(res,503,{error:'OAuth not configured'});const nonce=randomBytes(24).toString('hex');const params=new URLSearchParams({client_id:env.DISCORD_CLIENT_ID,response_type:'code',redirect_uri:base+'/auth/callback',scope:'identify',state:nonce});return redirect(res,'https://discord.com/oauth2/authorize?'+params,{'Set-Cookie':setCookie('gambit_oauth',encode({nonce,exp:now()+600000}),600)})}
  if(path==='/auth/callback'){const o=decode(cookie(req,'gambit_oauth'));if(!o||!equal(o.nonce,u.searchParams.get('state'))||!u.searchParams.get('code'))return json(res,400,{error:'Invalid OAuth state'});const token=await fetch('https://discord.com/api/oauth2/token',{method:'POST',body:new URLSearchParams({client_id:env.DISCORD_CLIENT_ID,client_secret:env.DISCORD_CLIENT_SECRET,grant_type:'authorization_code',code:u.searchParams.get('code'),redirect_uri:base+'/auth/callback'}),signal:AbortSignal.timeout(10000)});if(!token.ok)return json(res,401,{error:'Discord authorization failed'});const t=await token.json();const r=await fetch('https://discord.com/api/v10/users/@me',{headers:{Authorization:'Bearer '+t.access_token},signal:AbortSignal.timeout(10000)});if(!r.ok)return json(res,401,{error:'Discord identity failed'});const me=await r.json();if(!await isAdminBoth(me.id))return json(res,403,{error:'Dashboard access requires Administrator in both Gambit servers.'});return redirect(res,'/',{'Set-Cookie':[setCookie('gambit_session',encode({uid:me.id,name:clean(me.global_name??me.username,80),exp:now()+8*3600000}),28800),setCookie('gambit_oauth','',0)]})}
  if(path==='/auth/logout'&&req.method==='POST'){if(req.headers.origin!==base)return json(res,403,{error:'Invalid origin'});return redirect(res,'/',{'Set-Cookie':setCookie('gambit_session','',0)})}
  if(path.startsWith('/api/')){const me=await session(req);if(!me)return json(res,401,{error:'Login required'});if(req.method==='POST'&&req.headers.origin!==base)return json(res,403,{error:'Invalid origin'});
   if(path==='/api/overview'&&req.method==='GET'){const s=await store.get();return json(res,200,{me:{id:me.uid,name:me.name},season:s.config.season,status:s.status,applications:Object.values(s.applications).sort((a,b)=>b.created-a.created),members:Object.entries(s.members).map(([user,m])=>({user,...m,link:s.links[user]??null})),tickets:Object.values(s.tickets),tasks:Object.values(s.tasks),events:Object.values(s.events),inactivity:Object.values(s.inactivity),stats:Object.values(s.stats),jobs:Object.values(s.jobs),audit:s.audit.slice(0,100),cases:s.cases.slice(-100),settings:{quota:s.config.quota,reapplyHours:s.config.reapplyHours,welcome:s.config.welcome,season:s.config.season,removeOnLeave:s.config.removeOnLeave},guilds:s.guilds})}
   if(path==='/api/review'&&req.method==='POST'){const b=await body(req);if(!['claim','interview','accept','deny'].includes(b.action)||typeof b.id!=='string')return json(res,400,{error:'Invalid action'});let time=null;if(b.action==='interview'){time=Date.parse(b.time);if(!Number.isFinite(time)||time<=now()||!/(Z|[+-]\d\d:\d\d)$/i.test(b.time??''))return json(res,400,{error:'Provide future ISO time with timezone.'})}try{return json(res,200,{ok:true,message:await bot.reviewFromDashboard(me.uid,b.id,b.action,clean(b.reason,1000),time)})}catch(e){return json(res,400,{error:clean(e.message,300)})}} if(path==='/api/settings'&&req.method==='POST'){const b=await body(req);await store.tx(s=>{if(typeof b.season==='string'&&clean(b.season))s.config.season=clean(b.season,80);if(typeof b.welcome==='string')s.config.welcome=clean(b.welcome,1500);if(Number.isInteger(b.quota)&&number(b.quota,1,1000))s.config.quota=b.quota;if(Number.isInteger(b.reapplyHours)&&number(b.reapplyHours,0,720))s.config.reapplyHours=b.reapplyHours;if(typeof b.removeOnLeave==='boolean')s.config.removeOnLeave=b.removeOnLeave;audit(s,me.uid,'dashboard.settings','updated')});return json(res,200,{ok:true})}
   return json(res,404,{error:'Not found'})
  }
  const files={'/':'index.html','/style.css':'style.css','/app.js':'app.js'};if(req.method==='GET'&&files[path]){const f=files[path],type=f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'text/javascript';res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store'});res.end(await readFile(WEB+f));return}return json(res,404,{error:'Not found'})
 }catch(e){console.error('HTTP error:',e.message);if(!res.headersSent)json(res,400,{error:'Request could not be completed'});else res.end()}});
 server.requestTimeout=20000;server.headersTimeout=10000;return server;
}

