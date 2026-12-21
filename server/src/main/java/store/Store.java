package store;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.web.bind.annotation.*;

@SpringBootApplication
@EnableScheduling
@RestController
public class Store {
    public static void main(String[] args) { SpringApplication.run(Store.class, args); }
    @GetMapping("/health")
    public String health() { return "ok"; }
}
