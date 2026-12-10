-- Item catalog. Prices live on the server so clients cannot tamper with totals.
CREATE TABLE IF NOT EXISTS items (
  id    TEXT PRIMARY KEY,
  name  TEXT NOT NULL,
  price NUMERIC(10,2) NOT NULL CHECK (price >= 0)
);

CREATE TABLE IF NOT EXISTS orders (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id     TEXT NOT NULL,
  total_amount NUMERIC(12,2) NOT NULL CHECK (total_amount >= 0),
  status       TEXT NOT NULL DEFAULT 'PLACED'
               CHECK (status IN ('PLACED','PREPARING','COMPLETED')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Normalised line items (instead of a JSON column) so Task 3 can aggregate
-- "top selling items" with a plain GROUP BY.
CREATE TABLE IF NOT EXISTS order_items (
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  item_id  TEXT NOT NULL REFERENCES items(id),
  qty      INTEGER NOT NULL CHECK (qty > 0),
  PRIMARY KEY (order_id, item_id)
);

-- Composite index: its leading column also serves plain store_id lookups,
-- and the second column serves "newest first" ordering within a store.
CREATE INDEX IF NOT EXISTS idx_orders_store_created ON orders (store_id, created_at DESC);
-- Serves the unfiltered list and the archival job (created_at < now() - 30 days).
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders (created_at DESC);
-- Serves "top items" aggregation.
CREATE INDEX IF NOT EXISTS idx_order_items_item ON order_items (item_id);

INSERT INTO items (id, name, price) VALUES
  ('masala-dosa',  'Masala dosa',  120.00),
  ('vada-pav',     'Vada pav',      30.00),
  ('filter-coffee','Filter coffee', 60.00),
  ('paneer-wrap',  'Paneer wrap',  150.00),
  ('mango-lassi',  'Mango lassi',   90.00)
ON CONFLICT (id) DO NOTHING;

-- ===== Task 3: archive tables =====
-- Same shape as the live tables, plus archived_at. No foreign keys: archived rows are
-- historical records and must never block or cascade from anything.
CREATE TABLE IF NOT EXISTS orders_archive (
  id           UUID PRIMARY KEY,
  store_id     TEXT NOT NULL,
  total_amount NUMERIC(12,2) NOT NULL,
  status       TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL,
  archived_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS order_items_archive (
  order_id UUID NOT NULL,
  item_id  TEXT NOT NULL,
  qty      INTEGER NOT NULL,
  PRIMARY KEY (order_id, item_id)
);

CREATE INDEX IF NOT EXISTS idx_orders_archive_store_created ON orders_archive (store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_archive_created_at ON orders_archive (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_archive_item ON order_items_archive (item_id);

-- Analytics read live + archived data through these views, so archiving never changes the numbers.
CREATE OR REPLACE VIEW all_orders AS
  SELECT id, store_id, total_amount, status, created_at FROM orders
  UNION ALL
  SELECT id, store_id, total_amount, status, created_at FROM orders_archive;

CREATE OR REPLACE VIEW all_order_items AS
  SELECT order_id, item_id, qty FROM order_items
  UNION ALL
  SELECT order_id, item_id, qty FROM order_items_archive;
