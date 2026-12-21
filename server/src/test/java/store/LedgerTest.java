package store;

import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;

class LedgerTest {
    private final Product[] products = { new Product(0,"a","b","c",123L,"d") };

    private Purchase order(int quantity) {
        return new Purchase(UUID.randomUUID(), new TreeMap<>(Map.of(0, quantity)));
    }

    @Test void usesCatalogPrice() {
        assertEquals(369L, Ledger.quote(order(3), products));
    }

    @Test void rejectsInvalidQuantities() {
        for (int n : new int[]{-1, 0, 11}) {
            assertThrows(ResponseStatusException.class, () -> Ledger.quote(order(n), products));
        }
    }
}
