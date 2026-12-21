package store;

import java.util.*;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.Pbkdf2PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;
import com.fasterxml.jackson.databind.ObjectMapper;
import static org.springframework.http.HttpStatus.*;

record Credentials(String username, String password) {}
record Purchase(UUID key, SortedMap<Integer,Integer> items) {}
record Receipt(UUID id, long total, Map<Integer,Integer> items, String status) {}

@RestController
@Profile("checkout")
class Checkout {
    private final JdbcTemplate sql;
    private final Ledger ledger;
    private final RestClient catalog;
    private final Pbkdf2PasswordEncoder passwords = Pbkdf2PasswordEncoder.defaultsForSpringSecurity_v5_8();

    Checkout(JdbcTemplate sql, Ledger ledger, @Value("${CATALOG_URL:http://catalog:8080}") String url) {
        this.sql = sql;
        this.ledger = ledger;
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(3));
        factory.setReadTimeout(Duration.ofSeconds(4));
        this.catalog = RestClient.builder().baseUrl(url).requestFactory(factory).build();
    }

    @PostMapping({"/api/register","/api/login"})
    @Transactional
    public Map<String,Object> authenticate(@RequestBody Credentials c, jakarta.servlet.http.HttpServletRequest req) {
        if (c.username()==null || !c.username().matches("[a-zA-Z0-9_]{3,32}") ||
            c.password()==null || c.password().length()<8 || c.password().length()>100)
            throw new ResponseStatusException(BAD_REQUEST);
        if (req.getRequestURI().equals("/api/register")) {
            if (sql.update("insert into customers values(?,?) on conflict do nothing",
                    c.username(), passwords.encode(c.password()))==0) throw new ResponseStatusException(CONFLICT);
        } else {
            var hashes=sql.queryForList("select password_hash from customers where login=?",String.class,c.username());
            if (hashes.isEmpty() || !passwords.matches(c.password(),hashes.getFirst()))
                throw new ResponseStatusException(UNAUTHORIZED);
        }
        UUID token=UUID.randomUUID();
        sql.update("insert into sessions values(?,?,now()+interval '6 hours')",token,c.username());
        return Map.of("username",c.username(),"token",token);
    }

    private String owner(String auth) {
        if (!auth.matches("Bearer [a-fA-F0-9-]{36}")) throw new ResponseStatusException(UNAUTHORIZED);
        try {
            return sql.queryForList("select login from sessions where token=? and expires>now()",
                    String.class,UUID.fromString(auth.substring(7))).stream().findFirst()
                    .orElseThrow(()->new ResponseStatusException(UNAUTHORIZED));
        } catch (IllegalArgumentException e) { throw new ResponseStatusException(UNAUTHORIZED); }
    }

    @GetMapping("/api/orders")
    public List<Receipt> orders(@RequestHeader(value="Authorization",defaultValue="") String auth) {
        return ledger.history(owner(auth));
    }

    @PostMapping("/api/orders")
    public Receipt pay(@RequestHeader(value="Authorization",defaultValue="") String auth,
                       @RequestBody Purchase order) throws Exception {
        String login=owner(auth);
        Product[] products=catalog.get().uri("/api/products").retrieve().body(Product[].class);
        return ledger.place(login,order,products);
    }
}

@Service
@Profile("checkout")
class Ledger {
    private final JdbcTemplate sql;
    private final ObjectMapper json;
    Ledger(JdbcTemplate sql,ObjectMapper json){ this.sql=sql; this.json=json; }

    private Receipt read(java.sql.ResultSet rs,int index) throws java.sql.SQLException {
        try {
            var items=json.readValue(rs.getString("items"),
                new com.fasterxml.jackson.core.type.TypeReference<Map<Integer,Integer>>(){});
            return new Receipt(rs.getObject("id",UUID.class),rs.getLong("total"),items,"PAID");
        } catch(java.io.IOException err){ throw new java.sql.SQLException(err); }
    }

    List<Receipt> history(String login) {
        return sql.query("select * from orders where login=? order by created desc",this::read,login);
    }

    static long quote(Purchase order,Product[] products) {
        if(order.key()==null || order.items()==null || order.items().isEmpty() || order.items().size()>6)
            throw new ResponseStatusException(BAD_REQUEST);
        long total=0;
        for(var line:order.items().entrySet()){
            var n=line.getValue();
            if(n==null || n<1 || n>10) throw new ResponseStatusException(BAD_REQUEST);
            var product=Arrays.stream(products).filter(p->p.id()==line.getKey()).findFirst()
                    .orElseThrow(()->new ResponseStatusException(BAD_REQUEST));
            total=Math.addExact(total,Math.multiplyExact(product.price(),n));
        }
        return total;
    }

    @Transactional
    public Receipt place(String login,Purchase order,Product[] products) throws Exception {
        long total=quote(order,products);
        UUID id=UUID.randomUUID();
        String body=json.writeValueAsString(order.items());
        int inserted=sql.update("insert into orders(id,login,request_key,items,total) values(?,?,?,?,?) on conflict do nothing",
                id,login,order.key(),body,total);
        if(inserted==0){
            var previous=sql.queryForObject("select * from orders where login=? and request_key=?",this::read,login,order.key());
            if(!previous.items().equals(order.items())) throw new ResponseStatusException(CONFLICT);
            return previous;
        }
        // Sorted keys guarantee consistent lock order. A conflict rolls back every line.
        for(var line:order.items().entrySet()){
            int updated=sql.update("update inventory set stock=stock-? where sku=? and stock>=?",
                    line.getValue(),line.getKey(),line.getValue());
            if(updated==0) throw new ResponseStatusException(CONFLICT);
        }
        return new Receipt(id,total,order.items(),"PAID");
    }
}
