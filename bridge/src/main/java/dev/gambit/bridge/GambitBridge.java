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
   List<Map<String,Object>> stats=new ArrayList<>();
   for(Player p:Bukkit.getOnlinePlayers())stats.add(Map.of("uuid",p.getUniqueId().toString(),"ign",p.getName(),"kills",p.getStatistic(Statistic.PLAYER_KILLS),"deaths",p.getStatistic(Statistic.DEATHS),"playtime",p.getStatistic(Statistic.PLAY_ONE_MINUTE)));
   Map<String,Object> payload=Map.of("online",Bukkit.getOnlinePlayers().size(),"max",Bukkit.getMaxPlayers(),"tps",Math.max(0,Math.min(30,Bukkit.getTPS()[0])),"version",Bukkit.getMinecraftVersion(),"players",stats);
   executor.submit(()->{try{JsonArray jobs=post("/bridge/heartbeat",payload).getAsJsonArray("jobs");if(jobs!=null&&jobs.size()>0)Bukkit.getScheduler().runTask(this,()->{for(JsonElement e:jobs)processJob(e.getAsJsonObject());});}catch(Exception e){getLogger().warning("Bridge heartbeat failed: "+e.getMessage());}finally{polling.set(false);}});
  }catch(Exception e){polling.set(false);getLogger().warning("Heartbeat collection failed: "+e.getMessage());}
 }
 private void processJob(JsonObject j){
  String id=j.get("id").getAsString();boolean ok=false;String message;
  try{
   if(!"whitelist".equals(j.get("kind").getAsString()))throw new IllegalArgumentException("Unsupported action");
   UUID uuid=UUID.fromString(j.get("uuid").getAsString());boolean allow=j.get("allow").getAsBoolean();
   OfflinePlayer p=Bukkit.getOfflinePlayer(uuid);p.setWhitelisted(allow);ok=true;message=allow?"Whitelisted":"Removed from whitelist";
  }catch(Exception e){message="Whitelist change failed: "+e.getClass().getSimpleName();}
  final boolean success=ok;final String result=message;
  executor.submit(()->{try{post("/bridge/ack",Map.of("id",id,"ok",success,"message",result));}catch(Exception e){getLogger().warning("Job acknowledgement failed; it may be retried.");}});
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
