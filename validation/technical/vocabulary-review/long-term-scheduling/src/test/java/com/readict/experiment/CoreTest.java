package com.readict.experiment;
import io.github.openspacedrepetition.*;
import java.time.*;
import org.junit.jupiter.api.Test;
import static com.readict.experiment.Probe.*;
import static org.junit.jupiter.api.Assertions.*;

class CoreTest {
    @Test void fixedAlgorithmTrajectories() throws Exception {
        Probe p=new Probe("core","E2-01","E2-02","E2-03","E2-04","E2-05","E2-06","E2-07","E2-08","E2-09");
        Card initial=p.initial("fixture");
        p.scenario("E2-01",()->{close(3.2602,initial.getStability());close(initialD(3),initial.getDifficulty());assertEquals(T0.plus(Duration.ofDays(3)),initial.getDue());});
        p.scenario("E2-02",()->{for(int days:new int[]{0,1,3,30}){Instant at=T0.plus(Duration.ofDays(days));Card after=p.call("E2-02","good-"+days,scheduler(),initial,Rating.GOOD,at);checkReference(initial,after,Rating.GOOD,at);}
            Instant at=T0.plus(Duration.ofDays(30));Card after=p.call("E2-02","again-30",scheduler(),initial,Rating.AGAIN,at);checkReference(initial,after,Rating.AGAIN,at);});
        p.scenario("E2-03",()->{Card c=new Card(initial);for(int i=1;i<=6;i++){Card n=p.call("E2-03","good-"+i,scheduler(),c,Rating.GOOD,c.getDue());assertTrue(n.getStability()>c.getStability());c=n;}});
        p.scenario("E2-04",()->{Card c=new Card(initial);for(int i=1;i<=4;i++){Card n=p.call("E2-04","again-"+i,scheduler(),c,Rating.AGAIN,c.getDue());assertTrue(n.getStability()<c.getStability());c=n;}});
        p.scenario("E2-05",()->{Card c=p.mature("E2-05");Card forgotten=p.call("E2-05","mature-forgotten",scheduler(),c,Rating.AGAIN,c.getDue());assertNotEquals(initial.getStability(),forgotten.getStability());assertTrue(forgotten.getStability()<c.getStability());p.call("E2-05","recover",scheduler(),forgotten,Rating.GOOD,forgotten.getDue());});
        p.scenario("E2-06",()->{assertTrue(scheduler().getCardRetrievability(initial,T0.plus(Duration.ofDays(30)))<scheduler().getCardRetrievability(initial,initial.getDue()));
            Instant thirtyDaysOverdue=initial.getDue().plus(Duration.ofDays(30));for(Rating r:new Rating[]{Rating.GOOD,Rating.AGAIN}){
                Card c=p.call("E2-06","due-plus-30d-"+r,scheduler(),initial,r,thirtyDaysOverdue);checkReference(initial,c,r,thirtyDaysOverdue);}});
        p.scenario("E2-07",()->{for(long seconds:new long[]{86399,86400,86401})for(Rating r:new Rating[]{Rating.GOOD,Rating.AGAIN}){Instant at=T0.plusSeconds(seconds);Card c=p.call("E2-07",r.name()+"-"+seconds,scheduler(),initial,r,at);checkReference(initial,c,r,at);}});
        p.scenario("E2-08",()->{Card c=new Card(initial);boolean hit=false;for(int i=0;i<30;i++){Instant at=c.getDue();Card wide=p.call("E2-08","wide-"+i,scheduler(36500),c,Rating.GOOD,at);Card limited=p.call("E2-08","limited-"+i,scheduler(),c,Rating.GOOD,at);close(wide.getStability(),limited.getStability());if(Duration.between(at,wide.getDue()).toDays()>365){assertEquals(365,Duration.between(at,limited.getDue()).toDays());hit=true;break;}same(wide,limited);c=wide;}assertTrue(hit,"must actually exercise the cap");});
        p.scenario("E2-09",()->{Instant at=T0.plus(Duration.ofDays(30));same(scheduler().reviewCard(initial,Rating.AGAIN,at).card(),scheduler().reviewCard(initial,Rating.AGAIN,at).card());});
    }
}
