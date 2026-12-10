import { pool } from "./pool";

// Adds demo orders spread over the last 60 days so archiving and analytics have data to work on.
// Usage: npm run seed            (200 orders)
//        npm run seed -- 500     (custom count)
const STORES = ["store-1", "store-2", "store-3"];
const COUNT = Number(process.argv[2]) || 200;

const randInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

async function main() {
  const { rows: items } = await pool.query("SELECT id, price FROM items");
  const client = await pool.connect();
  let old = 0;

  try {
    await client.query("BEGIN");
    for (let n = 0; n < COUNT; n++) {
      const daysAgo = Math.random() * 60;
      if (daysAgo > 30) old++;

      // 1 to 3 distinct items, quantity 1 to 4 each.
      const chosen = [...items].sort(() => Math.random() - 0.5).slice(0, randInt(1, 3));
      const lines = chosen.map((i) => ({ item_id: i.id, qty: randInt(1, 4), price: Number(i.price) }));
      const totalPaise = lines.reduce((s, l) => s + Math.round(l.price * 100) * l.qty, 0);
      const status = daysAgo > 1 ? "COMPLETED" : ["PLACED", "PREPARING", "COMPLETED"][randInt(0, 2)];

      const { rows } = await client.query(
        `INSERT INTO orders (store_id, total_amount, status, created_at)
         VALUES ($1, $2, $3, now() - ($4::float * interval '1 day')) RETURNING id`,
        [STORES[randInt(0, STORES.length - 1)], totalPaise / 100, status, daysAgo]
      );
      await client.query(
        `INSERT INTO order_items (order_id, item_id, qty)
         SELECT $1, * FROM unnest($2::text[], $3::int[])`,
        [rows[0].id, lines.map((l) => l.item_id), lines.map((l) => l.qty)]
      );
    }
    await client.query("COMMIT");
    console.log(`Seeded ${COUNT} orders (${old} older than 30 days).`);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
