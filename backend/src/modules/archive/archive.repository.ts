import { pool } from "../../db/pool";

// Moves one batch in a SINGLE statement, so it is all-or-nothing:
//  1. batch: pick old orders and lock them (FOR UPDATE), so a concurrent status update
//     waits instead of being lost. SKIP LOCKED lets two archive runs avoid each other.
//  2. copy the orders and their items into the archive tables
//  3. delete the originals (order_items rows go too, via ON DELETE CASCADE)
// All steps see the same snapshot, so the items are copied before the cascade removes them.
const ARCHIVE_BATCH_SQL = `
  WITH batch AS MATERIALIZED (
    SELECT id FROM orders
    WHERE created_at < $1
    ORDER BY created_at
    LIMIT $2
    FOR UPDATE SKIP LOCKED
  ),
  arch_orders AS (
    INSERT INTO orders_archive (id, store_id, total_amount, status, created_at)
    SELECT o.id, o.store_id, o.total_amount, o.status, o.created_at
    FROM orders o JOIN batch b ON b.id = o.id
  ),
  arch_items AS (
    INSERT INTO order_items_archive (order_id, item_id, qty)
    SELECT oi.order_id, oi.item_id, oi.qty
    FROM order_items oi JOIN batch b ON b.id = oi.order_id
  ),
  removed AS (
    DELETE FROM orders WHERE id IN (SELECT id FROM batch) RETURNING 1
  )
  SELECT COUNT(*)::int AS moved FROM removed`;

export async function archiveBatch(cutoff: Date, limit: number): Promise<number> {
  const { rows } = await pool.query(ARCHIVE_BATCH_SQL, [cutoff, limit]);
  return rows[0].moved;
}
