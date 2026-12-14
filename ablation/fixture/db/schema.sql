CREATE TABLE customers (id UUID PRIMARY KEY, email TEXT UNIQUE NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE products (id UUID PRIMARY KEY, sku TEXT UNIQUE NOT NULL, name TEXT NOT NULL, price_cents INT NOT NULL, stock INT NOT NULL DEFAULT 0);
CREATE TABLE orders (id UUID PRIMARY KEY, customer_id UUID NOT NULL REFERENCES customers(id), status TEXT NOT NULL DEFAULT 'pending', total_cents INT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE order_items (order_id UUID NOT NULL REFERENCES orders(id), product_id UUID NOT NULL REFERENCES products(id), quantity INT NOT NULL, unit_price_cents INT NOT NULL, PRIMARY KEY (order_id, product_id));
CREATE TABLE payments (id UUID PRIMARY KEY, order_id UUID NOT NULL REFERENCES orders(id), provider_ref TEXT, amount_cents INT NOT NULL, status TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE shipments (id UUID PRIMARY KEY, order_id UUID UNIQUE NOT NULL REFERENCES orders(id), carrier TEXT NOT NULL, tracking TEXT, shipped_at TIMESTAMPTZ);
CREATE TABLE jobs (id BIGSERIAL PRIMARY KEY, kind TEXT NOT NULL, order_id UUID NOT NULL, attempts INT NOT NULL DEFAULT 0, run_at TIMESTAMPTZ NOT NULL DEFAULT now(), done BOOLEAN NOT NULL DEFAULT false);
