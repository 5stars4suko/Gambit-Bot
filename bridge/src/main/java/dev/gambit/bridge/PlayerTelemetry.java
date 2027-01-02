package dev.gambit.bridge;
import org.bukkit.Bukkit;
import org.bukkit.Statistic;
import org.bukkit.advancement.Advancement;
import org.bukkit.advancement.AdvancementProgress;
import org.bukkit.entity.Player;
import java.util.*;

final class PlayerTelemetry {
 private record Completed(String name,long at) {}
 private static List<Advancement> advancements(){
  List<Advancement> out=new ArrayList<>();
  Bukkit.advancementIterator().forEachRemaining(a->{if("minecraft".equals(a.getKey().getNamespace())&&!a.getKey().getKey().startsWith("recipes/")&&a.getDisplay()!=null)out.add(a);});
  return out;
 }
 static List<Map<String,Object>> collect(){
  List<Map<String,Object>> out=new ArrayList<>();
  List<Advancement> advancements=advancements();
  for(Player p:Bukkit.getOnlinePlayers()){
   Map<String,Object> row=new HashMap<>();
   row.put("uuid",p.getUniqueId().toString());row.put("ign",p.getName());
   row.put("kills",p.getStatistic(Statistic.PLAYER_KILLS));row.put("deaths",p.getStatistic(Statistic.DEATHS));row.put("playtime",p.getStatistic(Statistic.PLAY_ONE_MINUTE));
   if(p.getFirstPlayed()>0)row.put("firstPlayed",p.getFirstPlayed());
   try{
    List<Completed> complete=new ArrayList<>();
    for(Advancement a:advancements){
     AdvancementProgress prog=p.getAdvancementProgress(a);
     if(!prog.isDone())continue;
     long latest=0;for(String criterion:prog.getAwardedCriteria()){Date date=prog.getDateAwarded(criterion);if(date!=null)latest=Math.max(latest,date.getTime());}
     String path=a.getKey().getKey();String raw=path.substring(path.lastIndexOf('/')+1);
     StringJoiner name=new StringJoiner(" ");for(String word:raw.split("_"))if(!word.isEmpty())name.add(word.substring(0,1).toUpperCase(Locale.ROOT)+word.substring(1));
     complete.add(new Completed(name.toString(),latest));
    }
    complete.sort(Comparator.comparingLong(Completed::at).reversed().thenComparing(Completed::name));
    row.put("achievementCount",complete.size());row.put("achievements",complete.stream().limit(12).map(Completed::name).toList());
   }catch(Exception ignored){/* Keep base stats and leave advancements unavailable rather than inventing zero. */}
   out.add(row);
  }
  return out;
 }
}
