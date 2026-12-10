package com.readict.experiment;

import io.github.openspacedrepetition.*;
import java.time.*;
import java.util.*;
import static com.readict.experiment.Probe.*;

/** Single-threaded contract simulator. Not a transaction/concurrency implementation. */
final class MemoryAdapter {
    enum Fault {NONE,CALCULATE,BEFORE_COMMIT,AFTER_COMMIT}
    record Plan(Card model,Instant actualDue) {}
    record Event(String task,Rating rating,Instant observed,Instant completed) {}
    record Request(boolean pass,Instant at) {}
    final String user,favorite;
    String task;
    boolean active=true,materials=true;
    int stage=0,practiceCount=0,errors=0,reinforce=0,calculationAttempts=0,applied=0;
    boolean completed=false;
    Rating first;
    Instant firstAt,lastPractice;
    Plan plan;
    final Map<String,Event> events=new HashMap<>();
    final Set<String> receipts=new HashSet<>();
    final Map<String,Request> requests=new HashMap<>();
    final Probe probe;
    final String scenario;
    void audit(String action){probe.traces.add(row("scenarioId",scenario,"kind","MEMORY_EVENT_STATE","action",action,
        "userId",user,"favoriteId",favorite,"taskId",task,"stage",stage,"firstRating",first==null?null:first.name(),"firstRecallAt",str(firstAt),
        "completed",completed,"calculationAttempts",calculationAttempts,"appliedEvents",applied,"practiceCount",practiceCount,"errors",errors,
        "model",plan==null?null:state(plan.model()),"actualDue",plan==null?null:str(plan.actualDue())));}
    MemoryAdapter(Probe p,String scenario,String user,String favorite){this.probe=p;this.scenario=scenario;this.user=user;this.favorite=favorite;this.task="new-"+favorite;}
    void valid(String user,String favorite,String task,Instant at){
        if(!active||!this.user.equals(user)||!this.favorite.equals(favorite)||!this.task.equals(task))throw new IllegalStateException("STALE_OR_FOREIGN");
        if(lastPractice!=null&&at.isBefore(lastPractice))throw new IllegalStateException("TIME_REVERSED");
        if(!materials)throw new IllegalStateException("MATERIAL_UNAVAILABLE");
    }
    void beginDue(String nextTask,Instant at){
        if(!active||plan==null||completed==false||at.isBefore(plan.actualDue))throw new IllegalStateException("NOT_DUE_OR_PENDING");
        task=nextTask;completed=false;first=null;firstAt=null;reinforce=0;lastPractice=null;
    }
    boolean submit(String u,String f,String t,String request,boolean pass,Instant at,Fault fault) throws Exception {
        valid(u,f,t,at);
        String key=u+"/"+f+"/"+t+"/"+request;
        Rating rating=first==null?(pass?Rating.GOOD:Rating.AGAIN):first;
        if(receipts.contains(key)){
            if(!Objects.equals(requests.get(key),new Request(pass,at)))throw new IllegalStateException("CONFLICT");
            audit("duplicate-"+request);
            return completed;
        }
        if(completed)throw new IllegalStateException("TASK_COMPLETED");
        boolean newWord=plan==null;
        if(!newWord&&first==null&&at.isBefore(plan.actualDue))throw new IllegalStateException("NOT_DUE");
        boolean willComplete=newWord?(pass&&stage==2):(first==null?pass:(pass&&reinforce==1));
        if(willComplete){
            Instant observed=firstAt==null?at:firstAt;
            Event event=new Event(t,rating,observed,at);
            calculationAttempts++;
            if(fault==Fault.CALCULATE){audit("calculation-failed-"+request);throw new IllegalStateException("INJECTED_CALCULATION_FAILURE");}
            Card after=probe.call(scenario,"event-"+request,scheduler(),newWord?fresh():plan.model,rating,observed);
            Instant actual=newWord?earlier(after.getDue(),at.plus(Duration.ofDays(1))):
                rating==Rating.AGAIN?later(after.getDue(),at.plus(Duration.ofDays(1))):after.getDue();
            Plan candidate=new Plan(after,actual);
            if(fault==Fault.BEFORE_COMMIT){audit("save-failed-"+request);throw new IllegalStateException("INJECTED_SAVE_FAILURE");}
            // Commit boundary: no mutation of confirmed state precedes the fault above.
            plan=candidate;events.put(key,event);receipts.add(key);requests.put(key,new Request(pass,at));completed=true;applied++;
            practiceCount++;if(!pass)errors++;stage=newWord?3:stage;first=rating;firstAt=observed;lastPractice=at;
            audit("committed-"+request);
            if(fault==Fault.AFTER_COMMIT)throw new IllegalStateException("INJECTED_LOST_RESPONSE");
            return true;
        }
        practiceCount++;if(!pass)errors++;
        if(newWord)stage=pass?stage+1:0;
        else if(first==null){first=Rating.AGAIN;firstAt=at;reinforce=0;}
        else reinforce=pass?(reinforce==0?1:reinforce):0;
        lastPractice=at;receipts.add(key);requests.put(key,new Request(pass,at));
        audit("practice-"+request);
        return false;
    }
    boolean submit(String request,boolean pass,Instant at) throws Exception {return submit(user,favorite,task,request,pass,at,Fault.NONE);}
    boolean due(Instant at){return active&&plan!=null&&!at.isBefore(plan.actualDue);}
    void cancel(){active=false;}
    static Instant earlier(Instant a,Instant b){return a.isBefore(b)?a:b;}
    static Instant later(Instant a,Instant b){return a.isAfter(b)?a:b;}
}
