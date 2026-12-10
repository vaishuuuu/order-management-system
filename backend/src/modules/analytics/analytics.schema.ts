import { z } from "zod";

// `from` is inclusive, `to` is exclusive. Both optional ISO dates, e.g. 2026-11-01.
const range = {
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
};

const ordered = (q: { from?: Date; to?: Date }) => !q.from || !q.to || q.from < q.to;
const orderedMsg = { message: "`from` must be earlier than `to`" };

export const ordersPerDayQuery = z
  .object({ ...range, store_id: z.string().trim().min(1).optional() })
  .refine(ordered, orderedMsg);

export const revenueQuery = z.object(range).refine(ordered, orderedMsg);

export const topItemsQuery = z
  .object({ ...range, limit: z.coerce.number().int().min(1).max(50).default(5) })
  .refine(ordered, orderedMsg);
