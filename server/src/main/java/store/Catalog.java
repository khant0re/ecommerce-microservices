package store;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.time.Duration;
import java.util.List;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Profile;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.web.bind.annotation.*;

record Product(int id, String name, String type, String color, long price, String detail) {}

@RestController
@Profile("catalog")
class Catalog {
    private final ObjectProvider<StringRedisTemplate> redis;
    private final ObjectMapper mapper;
    private static final String KEY = "forma:products:v1";

    Catalog(ObjectProvider<StringRedisTemplate> redis, ObjectMapper mapper) {
        this.redis = redis;
        this.mapper = mapper;
    }

    @GetMapping(value="/api/products", produces="application/json")
    public String products() throws IOException {
        var cache = redis.getIfAvailable();
        if (cache != null) {
            try {
                var hit = cache.opsForValue().get(KEY);
                if (hit != null) return hit;
            } catch (RuntimeException ignored) { /* cache is optional */ }
        }
        try (var input = getClass().getResourceAsStream("/products.json")) {
            var body = mapper.writeValueAsString(mapper.readValue(input, Product[].class));
            if (cache != null) {
                try { cache.opsForValue().set(KEY, body, Duration.ofMinutes(2)); }
                catch (RuntimeException ignored) { /* return the fresh result */ }
            }
            return body;
        }
    }
}
