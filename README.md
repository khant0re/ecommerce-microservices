# Forma · Audio store

Russian-language audio storefront with prices in Kazakhstani tenge. Explore six products, filter by category, compare prices, save favorites and place a simulated pickup order.

![Forma on desktop](docs/store.jpg)

## Быстрый старт на Mac

В скачанном архиве открой **Forma.html** двойным щелчком. В этом режиме корзина и история хранятся в браузере. Регистрация и сервер не нужны.

Для полной версии запусти Docker Desktop. Открой терминал в папке с файлом compose.yaml и выполни `sh start.sh`. После сборки откроется http://127.0.0.1:8080. Добавь товар в корзину, нажми «Оформить заказ», выбери «Зарегистрироваться» и создай тестовый аккаунт. Оплата имитируется. Для остановки выполни `docker compose down`. База магазина остаётся в отдельном томе Docker.

## Run the full stack

Requires Docker Compose v2 with --wait. First build downloads the images, npm packages and Maven dependencies. Only the web port is published on loopback.

```sh
docker compose up -d --build --wait
python3 tests/shop.py
docker compose logs -f worker
```

The test creates random users and consumes demo stock. Stop following logs with Ctrl+C. Run `docker compose down` to stop the stack.

## Design

- React and Nginx serve the storefront and route same-origin requests.
- One Java 21 / Spring Boot artifact runs in three processes selected by ROLE. Catalog reads a bundled JSON file with a two-minute Redis cache. Checkout owns the PostgreSQL tables. The worker consumes Kafka events.
- Checkout fetches catalog prices over HTTP, ignores client totals and uses integer KZT. A single transaction writes the receipt and decrements inventory in SKU order. Insufficient stock rolls back the entire basket.
- The pair (customer, request UUID) is unique. Identical retries return the first receipt. Changing the basket under that key returns HTTP 409.
- Unsent orders form a transactional outbox. A scheduler sends order IDs to forma.paid and marks rows sent after broker acknowledgement. Delivery is at least once. A crash between those steps can duplicate log entries. The consumer only logs a simulated notification.
- Browser favorites and baskets are device-local. In server mode each account has its own order history.

## API

| Method | Route | Input |
|---|---|---|
| GET | /api/products | Public catalog |
| POST | /api/register | JSON username and password |
| POST | /api/login | Same fields, returns a six-hour bearer token |
| POST | /api/orders | Bearer token and JSON basket |
| GET | /api/orders | Bearer token |

Use a test username of 3–32 letters (ASCII), digits or underscores and an 8–100 character test password. Both account endpoints return a token. Send it in the Authorization header as `Bearer <token>`.

Example basket with one Arc One and two units of SKU 1

```json
{"key":"d1c4a475-3467-4e23-b086-3f1712b45b33","items":{"0":1,"1":2}}
```

## Development and verification

- Run `mvn test` in server/ for pricing and quantity checks. Docker builds also run those tests.
- GitHub Actions builds the stack, probes Redis, exercises concurrent checkout and user isolation with tests/shop.py, then checks the consumer log.
- To regenerate the standalone preview, run `(cd web && npm ci && npm run build) && python3 make_demo.py` from the root with Node 22.12+ and Python 3. Leave VITE_LIVE unset for this build. The web Dockerfile enables live mode.
- Keep web/public/products.json and server/src/main/resources/products.json in sync when editing products.

Local portfolio sandbox only. Payments and notifications are simulated. Use synthetic data. Local HTTP, browser token storage, a demo database password, single-broker messaging and no rate limits make this unsuitable for public deployment. The shop does not access the banking-api database.
