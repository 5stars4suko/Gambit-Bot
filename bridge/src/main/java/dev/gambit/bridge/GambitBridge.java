package dev.gambit.bridge;

import com.google.gson.*;
import org.bukkit.Bukkit;
import org.bukkit.OfflinePlayer;
import org.bukkit.Statistic;
import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.entity.Player;
import org.bukkit.plugin.java.JavaPlugin;
import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;

public final class GambitBridge extends JavaPlugin {
 private final Gson gson=new Gson();
 private final HttpClient http=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();
 private final AtomicBoolean polling=new AtomicBoolean();
 private final Set<UUID> verifying=ConcurrentHashMap.newKeySet();
 private ExecutorService executor;
 private String base,secret;
 @Override public void onEnable(){
  saveDefaultConfig();base=getConfig().getString("base-url","").replaceAll("/+$","");secret=getConfig().getString("bridge-secret","");
  if(!base.matches("https://[^/?#]+")||base.contains("YOUR-BOT")||secret.length()<32||!Bukkit.getOnlineMode()){
   getLogger().severe("Configure HTTPS base-url and bridge-secret (32+ chars). Online-mode is required. Bridge disabled.");
   Bukkit.getPluginManager().disablePlugin(this);return;
  }
  executor=Executors.newFixedThreadPool(2);
  long ticks=Math.max(15,getConfig().getInt("heartbeat-seconds",30))*20L;
  Bukkit.getScheduler().runTaskTimer(this,this::heartbeat,20L,ticks);
  getLogger().info("Gambit Discord Bridge enabled (secure polling).");
 }
 @Override public void onDisable(){if(executor!=null)executor.shutdownNow();}
 private JsonObject post(String path,Object data)throws Exception{
  HttpRequest req=HttpRequest.newBuilder(URI.create(base+path)).timeout(Duration.ofSeconds(10)).header("Authorization","Bearer "+secret).header("Content-Type","application/json").POST(HttpRequest.BodyPublishers.ofString(gson.toJson(data))).build();
  HttpResponse<String> r=http.send(req,HttpResponse.BodyHandlers.ofString());
  if(r.statusCode()<200||r.statusCode()>=300)throw new IllegalStateException("HTTP "+r.statusCode());
  return JsonParser.parseString(r.body()).getAsJsonObject();
 }
 private void heartbeat(){
  if(executor==null||executor.isShutdown()||!polling.compareAndSet(false,true))return;
  try{
   List<Map<String,Object>> stats=PlayerTelemetry.collect();
   GambitFortuneSnapshot.Result fortunes=GambitFortuneSnapshot.read();
   Map<String,Object> payload=new HashMap<>();
   payload.put("online",Bukkit.getOnlinePlayers().size());payload.put("max",Bukkit.getMaxPlayers());payload.put("tps",Math.max(0,Math.min(30,Bukkit.getTPS()[0])));payload.put("version",Bukkit.getMinecraftVersion());payload.put("players",stats);payload.put("bridgeProtocol",2);
   payload.put("profileProtocol",1);payload.put("fortunesAvailable",fortunes.available());payload.put("fortunes",fortunes.players());
   executor.submit(()->{try{JsonArray jobs=post("/bridge/heartbeat",payload).getAsJsonArray("jobs");if(jobs!=null&&jobs.size()>0)Bukkit.getScheduler().runTask(this,()->{for(JsonElement e:jobs)processJob(e.getAsJsonObject());});}catch(Exception e){getLogger().warning("Bridge heartbeat failed: "+e.getMessage());}finally{polling.set(false);}});
  }catch(Exception e){polling.set(false);getLogger().warning("Heartbeat collection failed: "+e.getMessage());}
 }
 private void processJob(JsonObject j){
  String id=j.get("id").getAsString();boolean ok=false;String message;
  if("resolve-whitelist".equals(j.get("kind").getAsString())){
   resolveProfile(id,j.get("ign").getAsString());
   return;
  }
  try{
   if(!"whitelist".equals(j.get("kind").getAsString()))throw new IllegalArgumentException("Unsupported action");
   UUID uuid=UUID.fromString(j.get("uuid").getAsString());boolean allow=j.get("allow").getAsBoolean();
   if(allow&&!Bukkit.hasWhitelist()){
    acknowledge(Map.of("id",id,"ok",false,"message","Minecraft whitelist is disabled. Ask staff to enable it."));
    return;
   }
   OfflinePlayer p=j.has("ign")?Bukkit.getOfflinePlayerIfCached(j.get("ign").getAsString()):null;
   if(p==null||!uuid.equals(p.getUniqueId()))p=Bukkit.getOfflinePlayer(uuid);
   p.setWhitelisted(allow);ok=p.isWhitelisted()==allow;message=ok?(allow?"Whitelisted":"Removed from whitelist"):"Whitelist state was not updated";
  }catch(Exception e){message="Whitelist change failed: "+e.getClass().getSimpleName();}
  final boolean success=ok;final String result=message;
  executor.submit(()->{try{post("/bridge/ack",Map.of("id",id,"ok",success,"message",result));}catch(Exception e){getLogger().warning("Job acknowledgement failed; it may be retried.");}});
 }

 // Resolve only. The bot checks the UUID against the accepted application and
 // all stored bindings before issuing a separate whitelist mutation job.
 private void resolveProfile(String id,String ign){
  if(!ign.matches("[A-Za-z0-9_]{3,16}")||!Bukkit.getOnlineMode()){
   acknowledge(Map.of("id",id,"ok",false,"message","Invalid username or server authentication disabled."));
   return;
  }
  try{
   Bukkit.createPlayerProfile(ign).update().orTimeout(20,TimeUnit.SECONDS).whenComplete((profile,error)->{
    if(error!=null||profile==null||profile.getUniqueId()==null||profile.getName()==null||!ign.equalsIgnoreCase(profile.getName())){
     acknowledge(Map.of("id",id,"ok",false,"message","Java account could not be resolved. Check the name or try again."));
     return;
    }
    UUID resolved=profile.getUniqueId();
    // Never accept an offline-mode name-derived UUID.
    if(resolved.version()==3||resolved.equals(UUID.nameUUIDFromBytes(("OfflinePlayer:"+profile.getName()).getBytes(java.nio.charset.StandardCharsets.UTF_8)))){
     acknowledge(Map.of("id",id,"ok",false,"message","Authenticated Java profile required."));
     return;
    }
    acknowledge(Map.of("id",id,"ok",true,"message","Authenticated profile resolved","ign",profile.getName(),"uuid",resolved.toString()));
   });
  }catch(Exception e){acknowledge(Map.of("id",id,"ok",false,"message","Java profile lookup failed. Try again later."));}
 }
 private void acknowledge(Map<String,Object> data){
  if(executor==null||executor.isShutdown())return;
  try{executor.submit(()->{try{post("/bridge/ack",data);}catch(Exception e){getLogger().warning("Job acknowledgement failed; it may be retried.");}});}catch(RejectedExecutionException ignored){}
 }
 @Override public boolean onCommand(CommandSender sender,Command command,String label,String[] args){
  if(!(sender instanceof Player p)){sender.sendMessage("Only an authenticated Minecraft player may verify.");return true;}
  if(args.length!=1||!args[0].matches("[A-Fa-f0-9]{12}")){p.sendMessage("Use /gambitlink CODE from Discord.");return true;}
  UUID uuid=p.getUniqueId();String name=p.getName();if(!verifying.add(uuid)){p.sendMessage("Verification already processing.");return true;}
  String code=args[0].toUpperCase(Locale.ROOT);
  executor.submit(()->{boolean ok=false;try{ok=post("/bridge/verify",Map.of("uuid",uuid.toString(),"ign",name,"code",code)).get("ok").getAsBoolean();}catch(Exception ignored){}finally{verifying.remove(uuid);}
   boolean success=ok;Bukkit.getScheduler().runTask(this,()->{Player current=Bukkit.getPlayer(uuid);if(current!=null)current.sendMessage(success?"Account linked! Whitelist will update shortly.":"Link failed: verify the approved username and request a fresh code in Discord.");});});
  return true;
 }
}
