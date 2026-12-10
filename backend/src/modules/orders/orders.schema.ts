import { z } from "zod";

export const ORDER_STATUSES = ["PLACED", "PREPARING", "COMPLETED"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const createOrderBody = z.object({
  store_id: z.string().trim().min(1).max(50),
  items: z
    .array(
      z.object({
        item_id: z.string().trim().min(1),
        qty: z.number().int().positive().max(100),
      })
    )
    .min(1, "An order needs at least one item"),
});

export const listOrdersQuery = z.object({
  store_id: z.string().trim().min(1).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const idParams = z.object({ id: z.string().uuid() });

export const updateStatusBody = z.object({ status: z.enum(ORDER_STATUSES) });

export type CreateOrderInput = z.infer<typeof createOrderBody>;
export type ListOrdersQuery = z.infer<typeof listOrdersQuery>;
