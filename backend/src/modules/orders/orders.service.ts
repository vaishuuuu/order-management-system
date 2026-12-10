import { publishOrderEvent } from "../../realtime/publisher";
import { AppError } from "../../utils/AppError";
import * as repo from "./orders.repository";
import { CreateOrderInput, ListOrdersQuery, OrderStatus } from "./orders.schema";

// Status can only move forward one step at a time.
const NEXT_STATUS: Record<OrderStatus, OrderStatus | null> = {
  PLACED: "PREPARING",
  PREPARING: "COMPLETED",
  COMPLETED: null,
};

export async function createOrder(input: CreateOrderInput) {
  // Merge duplicate item lines: [{a,1},{a,2}] -> [{a,3}]
  const merged = new Map<string, number>();
  for (const { item_id, qty } of input.items) {
    merged.set(item_id, (merged.get(item_id) ?? 0) + qty);
  }
  const items = [...merged].map(([item_id, qty]) => ({ item_id, qty }));

  // Price comes from the database, never from the client.
  const prices = await repo.findItemPrices(items.map((i) => i.item_id));
  const unknown = items.filter((i) => !prices.has(i.item_id)).map((i) => i.item_id);
  if (unknown.length) throw new AppError(400, "Unknown item(s)", { unknown });

  // Work in paise (integer) to avoid floating point drift.
  const totalPaise = items.reduce((sum, i) => sum + Math.round(prices.get(i.item_id)! * 100) * i.qty, 0);

  const order = await repo.insertOrder(input.store_id, items, totalPaise / 100);
  publishOrderEvent("order:created", order);
  return order;
}

export async function listOrders({ store_id, page, limit }: ListOrdersQuery) {
  const { orders, total } = await repo.findPage(store_id, page, limit);
  return {
    data: orders,
    pagination: { page, limit, total, total_pages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function getOrder(id: string) {
  const order = await repo.findById(id);
  if (!order) throw new AppError(404, "Order not found");
  return order;
}

export async function updateStatus(id: string, status: OrderStatus) {
  const order = await getOrder(id);
  if (NEXT_STATUS[order.status] !== status) {
    throw new AppError(409, `Cannot change status from ${order.status} to ${status}`, {
      allowed_next: NEXT_STATUS[order.status],
    });
  }
  const applied = await repo.updateStatus(id, order.status, status);
  if (!applied) throw new AppError(409, "Order was modified by another request, please retry");
  const updated = { ...order, status };
  publishOrderEvent("order:updated", updated);
  return updated;
}
