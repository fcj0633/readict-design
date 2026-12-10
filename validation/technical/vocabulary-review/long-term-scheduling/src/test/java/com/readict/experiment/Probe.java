package com.readict.experiment;

import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.openspacedrepetition.*;
import java.nio.file.*;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

/** Fixed synthetic observations only. No production service, database or implicit clock. */
final class Probe {
    static final Instant T0=Instant.parse("2026-01-01T12:00:00Z");
    static final double[] W={.2172,1.1771,3.2602,16.1507,7.0114,.57,2.0966,.0069,1.5261,.112,1.0178,1.849,.1133,.3127,2.2934,.2191,3.0004,.7536,.3332,.1437,.2};
    static final ObjectMapper JSON=new ObjectMapper();
    final Path out=Path.of(System.getProperty("rv.output", ".local/run/standalone"));
    final String suite;
    final List<Map<String,Object>> traces=new ArrayList<>();
    final Map<String,Object> results=new TreeMap<>();
    Probe(String suite,String... scenarios) throws Exception {
        this.suite=suite; Files.createDirectories(out);
        if(Files.exists(out.resolve(suite+"-checks.json"))) throw new IllegalStateException("Use a fresh rv.output directory");
        for(String s:scenarios) results.put(s,row("status","NOT_RUN"));
        save();
    }
    interface Action {void run() throws Exception;}
    void scenario(String id,Action a) throws Exception {
        try {a.run();results.put(id,row("status","PASS"));}
        catch(Throwable e){results.put(id,row("status","FAIL","error",e.toString()));save();throw e;}
        save();
    }
    void save() throws Exception {write(out.resolve(suite+"-checks.json"),results);writeLines(out.resolve(suite+"-traces.jsonl"),traces);}
    static Map<String,Object> row(Object... args){Map<String,Object> m=new TreeMap<>();for(int i=0;i<args.length;i+=2)m.put((String)args[i],args[i+1]);return m;}
    static Map<String,Object> state(Card c){return row("cardId",c.getCardId(),"state",c.getState().name(),"step",c.getStep(),"S",c.getStability(),"D",c.getDifficulty(),"lastReview",str(c.getLastReview()),"rawDue",str(c.getDue()));}
    static String str(Instant t){return t==null?null:t.toString();}
    static void write(Path path,Object v) throws Exception {Files.writeString(path,JSON.writeValueAsString(v)+"\n");}
    static void writeLines(Path path,List<? extends Object> values) throws Exception {StringBuilder b=new StringBuilder();for(Object v:values)b.append(JSON.writeValueAsString(v)).append('\n');Files.writeString(path,b);}
    static Scheduler scheduler(){return scheduler(365);}
    static Scheduler scheduler(int cap){return Scheduler.builder().parameters(W.clone()).desiredRetention(.9).learningSteps(new Duration[]{}).relearningSteps(new Duration[]{}).maximumInterval(cap).enableFuzzing(false).build();}
    static Card fresh(){return Card.builder().cardId(1).state(State.LEARNING).due(T0).build();}
    static Card rebuild(Card c){return Card.builder().cardId(c.getCardId()).state(c.getState()).step(c.getStep()).stability(c.getStability()).difficulty(c.getDifficulty()).due(c.getDue()).lastReview(c.getLastReview()).build();}
    static void close(double expected,double actual){assertEquals(expected,actual,Math.max(1e-8,1e-8*Math.max(Math.abs(expected),Math.abs(actual))));}
    static void same(Card a,Card b){assertEquals(state(a),state(b));}
    Card call(String scenario,String step,Scheduler scheduler,Card before,Rating rating,Instant at) throws Exception {
        Card snapshot=new Card(before);
        CardAndReviewLog response=scheduler.reviewCard(before,rating,at);
        Card after=response.card();
        same(snapshot,before);assertNotSame(before,after);
        assertEquals(State.REVIEW,after.getState());assertNull(after.getStep());
        assertTrue(Double.isFinite(after.getStability())&&after.getStability()>=.001);
        assertTrue(Double.isFinite(after.getDifficulty())&&after.getDifficulty()>=1&&after.getDifficulty()<=10);
        long seconds=Duration.between(at,after.getDue()).getSeconds();
        assertEquals(0,seconds%86400);assertTrue(seconds>=86400&&seconds<=86400L*scheduler.getMaximumInterval());
        assertEquals(at,after.getLastReview());assertEquals(at,response.reviewLog().reviewDatetime());assertEquals(rating,response.reviewLog().rating());
        traces.add(row("scenarioId",scenario,"step",step,"fixtureId","fixed-card-1","reviewAt",str(at),"rating",rating.name(),
            "before",state(before),"after",state(after),"elapsedDays",before.getLastReview()==null?null:ChronoUnit.DAYS.between(before.getLastReview(),at),
            "R",before.getLastReview()==null?null:scheduler.getCardRetrievability(before,at),"rawIntervalDays",seconds/86400,"maximumInterval",scheduler.getMaximumInterval(),"reviewLog",JSON.readTree(response.reviewLog().toJson())));
        return after;
    }
    Card initial(String scenario) throws Exception {return call(scenario,"initialize",scheduler(),fresh(),Rating.GOOD,T0);}
    Card mature(String scenario) throws Exception {Card c=initial(scenario);for(int i=1;i<=3;i++)c=call(scenario,"mature-"+i,scheduler(),c,Rating.GOOD,c.getDue());return c;}
    // Independent excerpts for the few requested formula comparisons, not an FSRS implementation.
    static double clampD(double d){return Math.max(1,Math.min(10,d));}
    static double initialD(int rating){return clampD(W[4]-Math.exp(W[5]*(rating-1))+1);}
    static double r(double s,long days){double f=Math.pow(.9,-1/W[20])-1;return Math.pow(1+f*days/s,-W[20]);}
    static double[] reference(Card old,Rating rating,long days){
        int g=rating.getValue(); double s=old.getStability(),d=old.getDifficulty(),next;
        if(days==0){double multiplier=Math.exp(W[17]*(g-3+W[18]))*Math.pow(s,-W[19]);if(rating==Rating.GOOD)multiplier=Math.max(1,multiplier);next=s*multiplier;}
        else if(rating==Rating.AGAIN) next=Math.min(W[11]*Math.pow(d,-W[12])*(Math.pow(s+1,W[13])-1)*Math.exp((1-r(s,days))*W[14]),s/Math.exp(W[17]*W[18]));
        else next=s*(1+Math.exp(W[8])*(11-d)*Math.pow(s,-W[9])*(Math.exp((1-r(s,days))*W[10])-1));
        double nd=clampD(W[7]*initialD(4)+(1-W[7])*(d+(10-d)*(-W[6]*(g-3))/9));
        return new double[]{Math.max(.001,next),nd};
    }
    static void checkReference(Card before,Card after,Rating rating,Instant at){long days=ChronoUnit.DAYS.between(before.getLastReview(),at);double[] expected=reference(before,rating,days);close(expected[0],after.getStability());close(expected[1],after.getDifficulty());
        close(r(before.getStability(),days),scheduler().getCardRetrievability(before,at));
        assertEquals(Math.max(1,Math.min(365,Math.round(expected[0]))),ChronoUnit.DAYS.between(at,after.getDue()));}
}
