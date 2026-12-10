"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { StatusBadge } from "@/components/StatusBadge";
import { useOrder, useUpdateStatus } from "@/hooks/useOrders";
import { useOrderSocket } from "@/hooks/useOrderSocket";
import { formatINR, NEXT_STATUS } from "@/lib/constants";

export default function UpdateStatusPage() {
  const { id } = useParams<{ id: string }>();
  const { data: order, isLoading, error } = useOrder(id);
  const update = useUpdateStatus(id);
  useOrderSocket(order?.store_id ?? null); // keeps this order's status live

  if (isLoading) return <p>Loading order…</p>;
  if (error || !order) return <p className="error">{error?.message ?? "Order not found"}</p>;

  const next = NEXT_STATUS[order.status];

  return (
    <div className="panel">
      <Link href="/orders">Back to orders</Link>
      <h1>Order {order.id.slice(0, 8)}</h1>
      <p>
        {order.store_id} · {formatINR(order.total_amount)} · <StatusBadge status={order.status} />
      </p>
      <ul>
        {order.items.map((i) => (
          <li key={i.item_id}>
            {i.item_id} × {i.qty}
          </li>
        ))}
      </ul>

      {next ? (
        <button onClick={() => update.mutate(next)} disabled={update.isPending}>
          {update.isPending ? "Updating…" : `Mark as ${next.toLowerCase()}`}
        </button>
      ) : (
        <p className="ok">This order is completed.</p>
      )}
      {update.isError && <p className="error">{update.error.message}</p>}
    </div>
  );
}
