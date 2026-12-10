"use client";
import { useState } from "react";
import { useCreateOrder, useItems } from "@/hooks/useOrders";
import { formatINR, STORES } from "@/lib/constants";

export default function CreateOrderPage() {
  const { data: items, isLoading, error } = useItems();
  const create = useCreateOrder();
  const [storeId, setStoreId] = useState(STORES[0]);
  const [qty, setQty] = useState<Record<string, number>>({});

  const lines = Object.entries(qty).filter(([, q]) => q > 0);
  // Display-only preview; the server recalculates the real total.
  const preview = lines.reduce(
    (sum, [id, q]) => sum + (items?.find((i) => i.id === id)?.price ?? 0) * q,
    0
  );

  function submit(e: React.FormEvent) {
    e.preventDefault();
    create.mutate(
      { store_id: storeId, items: lines.map(([item_id, q]) => ({ item_id, qty: q })) },
      { onSuccess: () => setQty({}) }
    );
  }

  if (isLoading) return <p>Loading menu…</p>;
  if (error) return <p className="error">Could not load the menu. Check that the API is running.</p>;

  return (
    <form onSubmit={submit} className="panel">
      <h1>New order</h1>

      <label>
        Store
        <select value={storeId} onChange={(e) => setStoreId(e.target.value)}>
          {STORES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>

      <ul className="menu">
        {items?.map((item) => (
          <li key={item.id}>
            <span>
              {item.name} <small>{formatINR(item.price)}</small>
            </span>
            <input
              type="number"
              min={0}
              max={100}
              aria-label={`Quantity of ${item.name}`}
              value={qty[item.id] ?? 0}
              onChange={(e) => setQty({ ...qty, [item.id]: Math.max(0, Number(e.target.value)) })}
            />
          </li>
        ))}
      </ul>

      <div className="row">
        <strong>Total {formatINR(preview)}</strong>
        <button disabled={!lines.length || create.isPending}>
          {create.isPending ? "Placing…" : "Place order"}
        </button>
      </div>

      {create.isError && <p className="error">{create.error.message}</p>}
      {create.isSuccess && <p className="ok">Order placed for {create.data.store_id}.</p>}
    </form>
  );
}
