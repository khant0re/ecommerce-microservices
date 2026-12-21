CREATE TABLE IF NOT EXISTS customers (login text PRIMARY KEY, password_hash text NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token uuid PRIMARY KEY, login text REFERENCES customers, expires timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS inventory (sku int PRIMARY KEY, stock int NOT NULL CHECK(stock>=0));
INSERT INTO inventory SELECT generate_series(0,5),100 ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS orders (
 id uuid PRIMARY KEY, login text NOT NULL REFERENCES customers, request_key uuid NOT NULL,
 items text NOT NULL, total bigint NOT NULL CHECK(total>0), created timestamptz DEFAULT now(),
 sent boolean NOT NULL DEFAULT false, UNIQUE(login,request_key)
);
