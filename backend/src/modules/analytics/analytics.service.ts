import * as repo from "./analytics.repository";

const DAY_MS = 24 * 60 * 60 * 1000;

type Range = { from?: Date; to?: Date };

export async function ordersPerDay(q: Range & { store_id?: string }) {
  // Default window: the last 30 days.
  const to = q.to ?? new Date();
  const from = q.from ?? new Date(to.getTime() - 30 * DAY_MS);
  return { from: from.toISOString(), to: to.toISOString(), data: await repo.ordersPerDay(from, to, q.store_id ?? null) };
}

export async function revenuePerStore(q: Range) {
  return { data: await repo.revenuePerStore(q.from ?? null, q.to ?? null) };
}

export async function topItems(q: Range & { limit: number }) {
  return { data: await repo.topItems(q.from ?? null, q.to ?? null, q.limit) };
}
