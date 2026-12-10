package com.readict.experiment;

import io.github.openspacedrepetition.*;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.junit.jupiter.api.Test;
import static com.readict.experiment.Probe.*;
import static com.readict.experiment.MemoryAdapter.*;
import static org.junit.jupiter.api.Assertions.*;

class BusinessTest {
    final List<Map<String,Object>> adaptations=new ArrayList<>();
    MemoryAdapter learned(Probe p,String id,String favorite) throws Exception {
        MemoryAdapter m=new MemoryAdapter(p,id,"user-A",favorite);
        m.submit("s1",true,T0.minusSeconds(2));m.submit("s2",true,T0.minusSeconds(1));m.submit("s3",true,T0);
        return m;
    }
    @Test void businessAndTimeContracts() throws Exception {
        Probe p=new Probe("business","E3-01","E3-02","E3-03","E3-04","E3-05","E3-06","E3-07","E3-08","E3-09","E3-10");
        p.scenario("E3-01",()->{
            MemoryAdapter m=new MemoryAdapter(p,"E3-01","user-A","favorite-1");assertNull(m.plan);
            m.submit("a",true,T0.minusSeconds(5));m.submit("b",true,T0.minusSeconds(4));m.submit("c",false,T0.minusSeconds(3));assertEquals(0,m.stage);assertEquals(0,m.calculationAttempts);
            m.submit("d",true,T0.minusSeconds(2));m.submit("e",true,T0.minusSeconds(1));assertEquals(0,m.applied);
            m.submit("f",true,T0);m.submit("f",true,T0);assertEquals(1,m.calculationAttempts);assertEquals(1,m.applied);assertEquals(6,m.practiceCount);
        });
        p.scenario("E3-02",()->{
            Card nativeCard=p.initial("E3-02");Instant nativeDue=nativeCard.getDue(),capped=earlier(nativeDue,T0.plus(Duration.ofDays(1)));
            assertEquals(T0.plus(Duration.ofDays(3)),nativeDue);assertEquals(T0.plus(Duration.ofDays(1)),capped);
            Card businessDue=new Card(nativeCard);businessDue.setDue(capped);
            for(Rating r:new Rating[]{Rating.GOOD,Rating.AGAIN}){
                p.call("E3-02","native-at-own-due-"+r,scheduler(),nativeCard,r,nativeDue);
                p.call("E3-02","cap-at-own-due-"+r,scheduler(),nativeCard,r,capped);
                Instant common=T0.plus(Duration.ofDays(3));
                Card a=p.call("E3-02","native-common-"+r,scheduler(),nativeCard,r,common);
                Card b=p.call("E3-02","cap-common-"+r,scheduler(),businessDue,r,common);same(a,b);
            }
            adaptations.add(row("scenarioId","E3-02","policy","FIRST_DAY_CAP","rawDue",str(nativeDue),"actualDue",str(capped),"model",state(nativeCard)));
        });
        p.scenario("E3-03",()->{
            MemoryAdapter good=learned(p,"E3-03","good");Instant at=good.plan.actualDue();good.beginDue("due-1",at);
            assertEquals(1,good.applied); // Clicking/reading an answer is deliberately no mutation.
            good.submit("formal-good",true,at);assertEquals(Rating.GOOD,good.first);assertEquals(2,good.applied);
            MemoryAdapter corrected=learned(p,"E3-03","corrected");Instant f=corrected.plan.actualDue();corrected.beginDue("due-1",f);
            corrected.submit("formal-corrected-again",false,f);assertEquals(Rating.AGAIN,corrected.first);assertFalse(corrected.completed);assertEquals(1,corrected.applied);
        });
        p.scenario("E3-04",()->{
            MemoryAdapter m=learned(p,"E3-04","reinforce");Instant at=m.plan.actualDue();m.beginDue("review-1",at);Plan original=m.plan;int count=m.practiceCount;
            m.submit("first",false,at);m.submit("choice-1",true,at.plusSeconds(60));m.submit("recall-fail",false,at.plusSeconds(120));m.submit("choice-2",true,at.plusSeconds(180));
            assertSame(original,m.plan);assertEquals(1,m.applied);assertEquals(1,m.calculationAttempts);
            m.submit("finish",true,at.plusSeconds(240));assertEquals(2,m.applied);assertEquals(2,m.calculationAttempts);assertEquals(Rating.AGAIN,m.first);assertEquals(at,m.firstAt);assertEquals(at,m.plan.model().getLastReview());assertEquals(5,m.practiceCount-count);assertEquals(2,m.errors);
        });
        p.scenario("E3-05",()->{
            Card previous=p.initial("E3-05");Instant first=T0.plus(Duration.ofDays(14));
            for(Duration pause:new Duration[]{Duration.ofMinutes(10),Duration.ofDays(2),Duration.ofDays(30)})comparePolicies(p,"E3-05",previous,first,first.plus(pause),pause.toString());
        });
        p.scenario("E3-06",()->{
            Card mature=p.mature("E3-06");Instant first=mature.getDue(),completed=first.plusSeconds(600);
            Card after=p.call("E3-06","mature-again",scheduler(),mature,Rating.AGAIN,first);
            assertTrue(after.getDue().isAfter(completed.plus(Duration.ofDays(1))),"real mature fixture must exercise no protection");
            assertEquals(after.getDue(),later(after.getDue(),completed.plus(Duration.ofDays(1))));
            comparePolicies(p,"E3-06",mature,first,completed,"mature-no-protection");
            Instant late=first.plus(Duration.ofDays(400));comparePolicies(p,"E3-06",mature,first,late,"pause-400d");
            assertTrue(Duration.between(first,late.plus(Duration.ofDays(1))).toDays()>365);
        });
        p.scenario("E3-07",()->{
            MemoryAdapter m=learned(p,"E3-07","clock");Instant due=m.plan.actualDue();assertFalse(m.due(due.minusSeconds(1)));assertTrue(m.due(due));assertTrue(m.due(due.plusSeconds(1)));
            Instant night=ZonedDateTime.of(2026,1,1,23,0,0,0,ZoneId.of("Asia/Shanghai")).toInstant();Instant morning=night.plus(Duration.ofHours(9));assertEquals(0,ChronoUnit.DAYS.between(night,morning));
            for(String zone:new String[]{"Asia/Shanghai","UTC","America/Los_Angeles"})assertEquals(due,due.atZone(ZoneId.of(zone)).toInstant());
            assertThrows(IllegalStateException.class,()->m.beginDue("early",due.minusSeconds(1)));assertEquals(1,m.applied);
            adaptations.add(row("scenarioId","E3-07","night",str(night),"morning",str(morning),"elapsedDays",0,"actualDue",str(due),"zones",List.of("Asia/Shanghai","UTC","America/Los_Angeles")));
        });
        p.scenario("E3-08",()->{
            MemoryAdapter partial=new MemoryAdapter(p,"E3-08","user-A","partial");partial.submit("one",true,T0);assertNull(partial.plan);assertEquals(0,partial.applied);
            MemoryAdapter m=learned(p,"E3-08","pause");Instant at=m.plan.actualDue();m.beginDue("old-task",at);m.submit("first",false,at);Plan original=m.plan;
            m.materials=false;assertThrows(IllegalStateException.class,()->m.submit("cannot-finish",true,at.plus(Duration.ofDays(2))));assertSame(original,m.plan);assertEquals(at,m.firstAt);assertEquals(Rating.AGAIN,m.first);assertEquals("old-task",m.task);assertEquals(1,m.applied);assertTrue(m.due(at.plus(Duration.ofDays(30))));assertFalse(m.completed);
        });
        p.scenario("E3-09",()->{
            MemoryAdapter m=learned(p,"E3-09","identity");assertThrows(IllegalStateException.class,()->m.submit("s3",false,T0));
            Instant at=m.plan.actualDue();m.beginDue("review-1",at);m.submit("first",false,at);
            assertThrows(IllegalStateException.class,()->m.submit("backwards",true,at.minusSeconds(1)));
            assertThrows(IllegalStateException.class,()->m.submit("user-B",m.favorite,m.task,"foreign",true,at,Fault.NONE));
            assertThrows(IllegalStateException.class,()->m.submit(m.user,m.favorite,"new-identity","late",true,at,Fault.NONE));
            m.cancel();assertFalse(m.due(at));assertThrows(IllegalStateException.class,()->m.submit("late",true,at));
            MemoryAdapter recollected=new MemoryAdapter(p,"E3-09","user-A","identity-new");assertNull(recollected.plan);
            assertThrows(IllegalStateException.class,()->recollected.submit("user-A","identity","review-1","old",true,at,Fault.NONE));
            MemoryAdapter other=new MemoryAdapter(p,"E3-09","user-B","identity-new");assertNull(other.plan);assertEquals(0,other.applied);
            MemoryAdapter newTask=learned(p,"E3-09","again-due");newTask.beginDue("next-task",newTask.plan.actualDue());assertEquals(1,newTask.events.size());
        });
        p.scenario("E3-10",()->{
            for(Fault fault:new Fault[]{Fault.CALCULATE,Fault.BEFORE_COMMIT,Fault.AFTER_COMMIT}){
                MemoryAdapter m=new MemoryAdapter(p,"E3-10","user-A","fault-"+fault);m.submit("s1",true,T0.minusSeconds(2));m.submit("s2",true,T0.minusSeconds(1));
                assertThrows(IllegalStateException.class,()->m.submit(m.user,m.favorite,m.task,"finish",true,T0,fault));
                assertEquals(fault==Fault.AFTER_COMMIT?1:0,m.applied);assertEquals(fault==Fault.AFTER_COMMIT,m.completed);
                if(fault!=Fault.AFTER_COMMIT){assertNull(m.plan);assertEquals(2,m.stage);}
                m.submit("finish",true,T0);assertEquals(1,m.applied);assertEquals(1,m.events.size());assertEquals(fault==Fault.AFTER_COMMIT?1:2,m.calculationAttempts);assertEquals(3,m.practiceCount);
                adaptations.add(row("scenarioId","E3-10","fault",fault.name(),"calculationAttempts",m.calculationAttempts,"applied",m.applied,"completionEvents",m.events.size()));
            }
        });
        writeLines(p.out.resolve("time-adaptation.jsonl"),adaptations);
    }

    void comparePolicies(Probe p,String scenario,Card old,Instant first,Instant completed,String label) throws Exception {
        Card real=p.call(scenario,label+"-true-time",scheduler(),old,Rating.AGAIN,first);
        Card wrong=p.call(scenario,label+"-wrong-completion-time",scheduler(),old,Rating.AGAIN,completed);
        Instant protectedDue=later(real.getDue(),completed.plus(Duration.ofDays(1)));
        Instant common=later(protectedDue,wrong.getDue()).plus(Duration.ofDays(1));
        for(String policy:new String[]{"A","B","C"}){
            Card model=policy.equals("B")?wrong:real;Instant actual=policy.equals("C")?protectedDue:model.getDue();
            Map<String,Object> data=row("scenarioId",scenario,"label",label,"policy",policy,"firstRecallAt",str(first),"completedAt",str(completed),
                "algorithmReviewAt",str(model.getLastReview()),"after",state(model),"rawDue",str(model.getDue()),"actualDue",str(actual),
                "immediateDueAtCompletion",!completed.isBefore(actual),"protectionSeconds",Duration.between(model.getDue(),actual).getSeconds(),
                "commonNextAt",str(common),"commonNextR",scheduler().getCardRetrievability(model,common));
            for(Rating rating:new Rating[]{Rating.GOOD,Rating.AGAIN}){
                Card next=p.call(scenario,label+"-"+policy+"-common-next-"+rating,scheduler(),model,rating,common);
                data.put("next"+rating.name(),state(next));
                if(!policy.equals("B"))same(next,scheduler().reviewCard(real,rating,common).card());
            }
            if(policy.equals("C")){
                assertFalse(completed.isAfter(actual));assertTrue(!actual.isBefore(completed.plus(Duration.ofDays(1))));assertEquals(first,model.getLastReview());
                data.put("ownDueR",scheduler().getCardRetrievability(model,actual));
                for(Rating r:new Rating[]{Rating.GOOD,Rating.AGAIN})data.put("ownDueNext"+r.name(),state(p.call(scenario,label+"-C-own-due-"+r,scheduler(),model,r,actual)));
            }
            adaptations.add(data);
        }
    }
}
