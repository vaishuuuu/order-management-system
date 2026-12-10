import { Item, Order, OrdersPage, OrderStatus } from "./types";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Surface the first validation message if the API sent one.
    throw new Error(body.details?.[0]?.message ?? body.error ?? "Request failed");
  }
  return body as T;
}

export const api = {
  listItems: () => request<Item[]>("/items"),
  listOrders: (storeId: string, page: number, limit = 10) => {
    const q = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (storeId) q.set("store_id", storeId);
    return request<OrdersPage>(`/orders?${q}`);
  },
  getOrder: (id: string) => request<Order>(`/orders/${id}`),
  createOrder: (payload: { store_id: string; items: { item_id: string; qty: number }[] }) =>
    request<Order>("/orders", { method: "POST", body: JSON.stringify(payload) }),
  updateStatus: (id: string, status: OrderStatus) =>
    request<Order>(`/orders/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
};
