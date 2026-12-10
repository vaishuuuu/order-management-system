import * as repo from "./archive.repository";

const ARCHIVE_AFTER_DAYS = 30;
const BATCH_SIZE = 1000;

export async function archiveOldOrders() {
  // One cutoff for the whole run, so every batch uses the same definition of "old".
  const cutoff = new Date(Date.now() - ARCHIVE_AFTER_DAYS * 24 * 60 * 60 * 1000);

  // Batches keep each transaction (and its row locks) short, even with millions of old rows.
  let archived = 0;
  for (;;) {
    const moved = await repo.archiveBatch(cutoff, BATCH_SIZE);
    archived += moved;
    if (moved < BATCH_SIZE) break;
  }
  return { archived_orders: archived, older_than: cutoff.toISOString() };
}
