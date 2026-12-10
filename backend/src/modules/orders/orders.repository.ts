import { pool } from "../../db/pool";
import { OrderStatus } from "./orders.schema";

export interface Order {
  id: string;
  store_id: string;
  items: { item_id: string; qty: number }[];
  total_amount: number;
  status: OrderStatus;
  created_at: string;
}

// pg returns NUMERIC as a string; the API contract says number.
const toOrder = (r: any): Order => ({
  id: r.id,
  store_id: r.store_id,
  items: r.items,
  total_amount: Number(r.total_amount),
  status: r.status,
  created_at: r.created_at,
});

// One query fetches orders AND their items (no N+1):
// paginate orders in a subquery first, then join items for just that page.
const SELECT_WITH_ITEMS = `
  SELECT o.id, o.store_id, o.total_amount, o.status, o.created_at,
         COALESCE(
           json_agg(json_build_object('item_id', oi.item_id, 'qty', oi.qty))
             FILTER (WHERE oi.item_id IS NOT NULL),
           '[]'
         ) AS items
  FROM`;

export async function findItemPrices(ids: string[]): Promise<Map<string, number>> {
  const { rows } = await pool.query("SELECT id, price FROM items WHERE id = ANY($1)", [ids]);
  return new Map(rows.map((r) => [r.id, Number(r.price)]));
}

export async function insertOrder(
  storeId: string,
  items: { item_id: string; qty: number }[],
  total: number
): Promise<Order> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      `INSERT INTO orders (store_id, total_amount) VALUES ($1, $2)
       RETURNING id, store_id, total_amount, status, created_at`,
      [storeId, total]
    );
    await client.query(
      `INSERT INTO order_items (order_id, item_id, qty)
       SELECT $1, * FROM unnest($2::text[], $3::int[])`,
      [rows[0].id, items.map((i) => i.item_id), items.map((i) => i.qty)]
    );
    await client.query("COMMIT");
    return toOrder({ ...rows[0], items });
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function findPage(storeId: string | undefined, page: number, limit: number) {
  const where = storeId ? "WHERE store_id = $1" : "";
  const params: unknown[] = storeId ? [storeId] : [];
  const n = params.length;

  const [data, count] = await Promise.all([
    pool.query(
      `${SELECT_WITH_ITEMS}
         (SELECT * FROM orders ${where} ORDER BY created_at DESC, id
          LIMIT $${n + 1} OFFSET $${n + 2}) o
       LEFT JOIN order_items oi ON oi.order_id = o.id
       GROUP BY o.id, o.store_id, o.total_amount, o.status, o.created_at
       ORDER BY o.created_at DESC, o.id`,
      [...params, limit, (page - 1) * limit]
    ),
    pool.query(`SELECT COUNT(*)::int AS total FROM orders ${where}`, params),
  ]);

  return { orders: data.rows.map(toOrder), total: count.rows[0].total as number };
}

export async function findById(id: string): Promise<Order | null> {
  const { rows } = await pool.query(
    `${SELECT_WITH_ITEMS}
       (SELECT * FROM orders WHERE id = $1) o
     LEFT JOIN order_items oi ON oi.order_id = o.id
     GROUP BY o.id, o.store_id, o.total_amount, o.status, o.created_at`,
    [id]
  );
  return rows[0] ? toOrder(rows[0]) : null;
}

// Compare-and-set: only updates if the status is still what the caller saw.
// Two concurrent requests can't both apply the same transition.
export async function updateStatus(id: string, from: OrderStatus, to: OrderStatus): Promise<boolean> {
  const { rowCount } = await pool.query(
    "UPDATE orders SET status = $3 WHERE id = $1 AND status = $2",
    [id, from, to]
  );
  return (rowCount ?? 0) > 0;
}
