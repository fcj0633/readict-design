package com.readict.experiment;
import io.github.openspacedrepetition.*;
import java.time.*;
import org.junit.jupiter.api.Test;
import static com.readict.experiment.Probe.*;
import static org.junit.jupiter.api.Assertions.*;

class CompatibilityTest {
    @Test void actualLibraryAndRestore() throws Exception {
        String id=System.getProperty("rv.mode","standalone").equals("app-compat")?"E1-02":"E1-01";
        Probe p=new Probe("compatibility",id,"E1-03");
        final Card[] initialized=new Card[1];
        p.scenario(id,()->{
            Scheduler s=scheduler();
            assertArrayEquals(W,s.getParameters());assertEquals(.9,s.getDesiredRetention());assertFalse(s.isEnableFuzzing());
            assertEquals(0,s.getLearningSteps().length);assertEquals(0,s.getRelearningSteps().length);assertEquals(365,s.getMaximumInterval());
            initialized[0]=p.call(id,"first-good",s,fresh(),Rating.GOOD,T0);
            p.call(id,"again",s,initialized[0],Rating.AGAIN,T0.plus(Duration.ofDays(3)));
        });
        p.scenario("E1-03",()->{
            Card a=initialized[0],json=Card.fromJson(a.toJson()),fields=rebuild(a);
            same(a,json);same(a,fields);
            Instant at=T0.plus(Duration.ofDays(3));
            Card x=p.call("E1-03","original",scheduler(),a,Rating.GOOD,at);
            Card y=p.call("E1-03","json-restored",scheduler(),json,Rating.GOOD,at);
            Card z=p.call("E1-03","field-restored",scheduler(),fields,Rating.GOOD,at);
            same(x,y);same(x,z);
            Scheduler restored=Scheduler.fromJson(scheduler().toJson());
            same(x,restored.reviewCard(a,Rating.GOOD,at).card());
            ReviewLog log=new ReviewLog(1,Rating.GOOD,at,null);
            assertEquals(log,ReviewLog.fromJson(log.toJson()));
            write(p.out.resolve("compatibility-result.json"),row("initial",state(a),"afterRestore",state(x),"scheduler",JSON.readTree(scheduler().toJson()),"reviewLog",JSON.readTree(log.toJson())));
        });
    }
}
