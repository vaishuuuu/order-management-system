"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LiveIndicator } from "@/components/LiveIndicator";
import { StatusBadge } from "@/components/StatusBadge";
import { useOrders } from "@/hooks/useOrders";
import { useOrderSocket } from "@/hooks/useOrderSocket";
import { formatINR, STORES } from "@/lib/constants";

export default function OrdersPage() {
  const [storeId, setStoreId] = useState("");
  const [page, setPage] = useState(1);
  const { data, isLoading, error, isPlaceholderData } = useOrders(storeId, page);
  const [notice, setNotice] = useState("");
  const { status } = useOrderSocket(storeId, setNotice);

  // Hide the notice after a few seconds.
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  return (
    <div className="panel">
      <div className="row">
        <h1>Orders</h1>
        <label className="inline">
          Store
          <select
            value={storeId}
            onChange={(e) => {
              setStoreId(e.target.value);
              setPage(1); // a new filter starts from page 1
            }}
          >
            <option value="">All stores</option>
            {STORES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="row">
        <LiveIndicator status={status} />
        <span className="notice" aria-live="polite">{notice}</span>
      </div>

      {isLoading && <p>Loading orders…</p>}
      {error && <p className="error">{error.message}</p>}
      {data && data.data.length === 0 && <p>No orders yet. Place one from the New order page.</p>}

      {data && data.data.length > 0 && (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Store</th>
                <th>Items</th>
                <th>Total</th>
                <th>Status</th>
                <th>Placed</th>
                <th />
              </tr>
            </thead>
            <tbody style={{ opacity: isPlaceholderData ? 0.5 : 1 }}>
              {data.data.map((o) => (
                <tr key={o.id}>
                  <td>{o.id.slice(0, 8)}</td>
                  <td>{o.store_id}</td>
                  <td>{o.items.map((i) => `${i.item_id} × ${i.qty}`).join(", ")}</td>
                  <td>{formatINR(o.total_amount)}</td>
                  <td>
                    <StatusBadge status={o.status} />
                  </td>
                  <td>{new Date(o.created_at).toLocaleString("en-IN")}</td>
                  <td>
                    <Link href={`/orders/${o.id}`}>Update status</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && (
        <div className="row">
          <button onClick={() => setPage((p) => p - 1)} disabled={page <= 1}>
            Previous
          </button>
          <span>
            Page {data.pagination.page} of {data.pagination.total_pages} ({data.pagination.total} orders)
          </span>
          <button
            onClick={() => setPage((p) => p + 1)}
            disabled={isPlaceholderData || page >= data.pagination.total_pages}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
