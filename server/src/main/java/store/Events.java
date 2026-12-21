package store;

import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@Profile("checkout & !offline")
class Publisher {
    private final JdbcTemplate db;
    private final KafkaTemplate<String,String> kafka;
    Publisher(JdbcTemplate db,KafkaTemplate<String,String> kafka){this.db=db;this.kafka=kafka;}

    @Scheduled(fixedDelay=3000)
    public void dispatch() throws Exception {
        for(var id:db.queryForList("select id from orders where not sent order by created limit 50",UUID.class)){
            kafka.send("forma.paid",id.toString(),id.toString()).get(12,TimeUnit.SECONDS);
            db.update("update orders set sent=true where id=?",id);
        }
    }
}

@Component
@Profile("worker")
class Fulfillment {
    @KafkaListener(topics="forma.paid",groupId="fulfillment")
    public void receive(String orderId) {
        System.out.println("Simulated pickup notification for order " + orderId);
    }
}
