import { pool } from "../../db/pool";

// All queries aggregate in the database (GROUP BY), and return only the small result,
// never raw rows. They read the all_orders / all_order_items views, so archived data counts too.
// "($n IS NULL OR created_at >= $n)" makes each date bound optional.

export async function ordersPerDay(from: Date, to: Date, storeId: string | null) {
  const { rows } = await pool.query(
    `SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS date,
            COUNT(*)::int AS orders
     FROM all_orders
     WHERE created_at >= $1 AND created_at < $2
       AND ($3::text IS NULL OR store_id = $3)
     GROUP BY 1
     ORDER BY 1`,
    [from, to, storeId]
  );
  return rows as { date: string; orders: number }[];
}

export async function revenuePerStore(from: Date | null, to: Date | null) {
  const { rows } = await pool.query(
    `SELECT store_id,
            SUM(total_amount)::float AS total_revenue,
            COUNT(*)::int AS orders
     FROM all_orders
     WHERE ($1::timestamptz IS NULL OR created_at >= $1)
       AND ($2::timestamptz IS NULL OR created_at <  $2)
     GROUP BY store_id
     ORDER BY total_revenue DESC`,
    [from, to]
  );
  return rows as { store_id: string; total_revenue: number; orders: number }[];
}

export async function topItems(from: Date | null, to: Date | null, limit: number) {
  const { rows } = await pool.query(
    `SELECT oi.item_id, i.name, SUM(oi.qty)::int AS total_qty
     FROM all_order_items oi
     JOIN all_orders o ON o.id = oi.order_id
     JOIN items i ON i.id = oi.item_id
     WHERE ($1::timestamptz IS NULL OR o.created_at >= $1)
       AND ($2::timestamptz IS NULL OR o.created_at <  $2)
     GROUP BY oi.item_id, i.name
     ORDER BY total_qty DESC, i.name
     LIMIT $3`,
    [from, to, limit]
  );
  return rows as { item_id: string; name: string; total_qty: number }[];
}
