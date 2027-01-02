package dev.gambit.bridge;

import org.bukkit.Bukkit;
import org.bukkit.configuration.file.YamlConfiguration;
import org.bukkit.plugin.Plugin;
import java.io.File;
import java.util.*;

/**
 * Read-only adapter for the verified GambitSMP 1.2.1 registry format.
 * Runs on the server thread, reads the plugin's atomically saved snapshot,
 * and exports only equipped-Fortune profile fields, never tokens or controls.
 */
final class GambitFortuneSnapshot {
 record Result(boolean available,List<Map<String,Object>> players) {}
 private record Fortune(String base,String evolved,String[] mastery) {
  Fortune(String base,String evolved,String steps){this(base,evolved,steps.split(" "));}
 }
 private static final Map<String,Fortune> FORTUNES=Map.of(
  "gambler",new Fortune("The Gambler","The House","critical:30 gamble:15 roll:12 sacrifice:20 ultimate:3"),
  "high_roller",new Fortune("The High Roller","The Tycoon","hit:40 sacrifice:20 shield:20 cash:20 ultimate:3"),
  "oracle",new Fortune("The Oracle","The Seer","dodge:10 predict:8 markedhit:35 negate:5 ultimate:3"),
  "dealer",new Fortune("The Dealer","The Cardmaster","commission:15 trade:10 card:15 redirect:25 ultimate:3"),
  "wildcard",new Fortune("The Wildcard","The Joker","chaos:15 wild:12 shuffle:12 copy:8 ultimate:3"),
  "reaper",new Fortune("The Reaper","The Grim Sovereign","lifesteal:20 rend:12 lowhealth:30 harvest:25 ultimate:3"),
  "lucky_one",new Fortune("The Lucky One","Lady Luck","lucky:20 luckyboost:15 coin:12 curse:8 ultimate:3"),
  "paradox",new Fortune("The Paradox","The Chronarch","echo:10 rewind:20 field:20 reset:8 ultimate:3"));
 private static final Result UNAVAILABLE=new Result(false,List.of());
 static Result read(){
  Plugin plugin=Bukkit.getPluginManager().getPlugin("GambitSMP");
  if(plugin==null||!plugin.isEnabled()||!"1.2.1".equals(plugin.getDescription().getVersion()))return UNAVAILABLE;
  File file=new File(plugin.getDataFolder(),"fortunes.yml");
  if(!file.isFile())return UNAVAILABLE;
  try{
   YamlConfiguration y=new YamlConfiguration();
   y.load(file);
   List<Map<String,Object>> results=new ArrayList<>();
   Set<UUID> seen=new HashSet<>();
   for(var e:FORTUNES.entrySet()){
    String id=e.getKey(),prefix=id+".";
    Fortune fortune=e.getValue();
    String state=y.getString(prefix+"state");
    if(state==null)return UNAVAILABLE;
    if(!"EQUIPPED".equals(state))continue;
    UUID owner=UUID.fromString(y.getString(prefix+"owner",""));
    if(!seen.add(owner)||!y.isInt(prefix+"stage")||!y.isInt(prefix+"progress")||!y.isBoolean(prefix+"evolved"))return UNAVAILABLE;
    int stage=y.getInt(prefix+"stage"),progress=y.getInt(prefix+"progress");boolean evolved=y.getBoolean(prefix+"evolved");
    if(stage<0||stage>5||progress<0)return UNAVAILABLE;
    Map<String,Object> p=new HashMap<>();
    p.put("uuid",owner.toString());p.put("id",id);p.put("title",evolved?fortune.evolved():fortune.base());p.put("evolved",evolved);p.put("stage",stage);p.put("progress",progress);
    if(!evolved&&stage<5){
     String[] step=plugin.getConfig().getString("mastery."+id+"."+(stage+1),fortune.mastery()[stage]).split(":",2);
     if(step.length==2)try{int target=Integer.parseInt(step[1]);if(target>0){p.put("target",target);p.put("metric",step[0].replace('_',' '));}}catch(NumberFormatException ignored){}
    }
    results.add(p);
   }
   return new Result(true,List.copyOf(results));
  }catch(Exception ex){return UNAVAILABLE;}
 }
}
