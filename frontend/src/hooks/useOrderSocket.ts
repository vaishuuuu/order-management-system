"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { getSocket } from "@/lib/socket";
import { Order, OrdersPage } from "@/lib/types";

export type LiveStatus = "connecting" | "live" | "reconnecting";

/**
 * Listens for order events and writes them straight into the React Query cache.
 * storeId: "" = all stores, "store-1" = that store only, null = do nothing.
 */
export function useOrderSocket(storeId: string | null, onNotice?: (message: string) => void) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const noticeRef = useRef(onNotice);
  noticeRef.current = onNotice;

  useEffect(() => {
    if (storeId === null) return;
    const socket = getSocket();
    let lostConnection = false;

    // Rooms live on the server, so every (re)connect must subscribe again.
    const subscribe = () => socket.emit("subscribe", storeId ? { store_id: storeId } : {});

    const onConnect = () => {
      subscribe();
      setStatus("live");
      if (lostConnection) {
        // Events fired while we were offline are gone, so reload instead of guessing.
        lostConnection = false;
        qc.invalidateQueries({ queryKey: ["orders"] });
        qc.invalidateQueries({ queryKey: ["order"] });
      }
    };
    const onDisconnect = () => {
      lostConnection = true;
      setStatus("reconnecting");
    };

    const onCreated = (order: Order) => {
      // Put the new order at the top of page 1 of the matching list.
      qc.setQueryData<OrdersPage>(["orders", storeId, 1], (old) => {
        if (!old || old.data.some((o) => o.id === order.id)) return old; // already there
        const total = old.pagination.total + 1;
        return {
          data: [order, ...old.data].slice(0, old.pagination.limit),
          pagination: {
            ...old.pagination,
            total,
            total_pages: Math.max(1, Math.ceil(total / old.pagination.limit)),
          },
        };
      });
      // Other cached pages are now out of date; refetch them only when next viewed.
      qc.invalidateQueries({ queryKey: ["orders"], refetchType: "none" });
      noticeRef.current?.(`New order in ${order.store_id}`);
    };

    const onUpdated = (order: Order) => {
      qc.setQueriesData<OrdersPage>({ queryKey: ["orders"] }, (old) =>
        old ? { ...old, data: old.data.map((o) => (o.id === order.id ? order : o)) } : old
      );
      qc.setQueryData(["order", order.id], order);
      noticeRef.current?.(`Order ${order.id.slice(0, 8)} is now ${order.status.toLowerCase()}`);
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onDisconnect);
    socket.on("order:created", onCreated);
    socket.on("order:updated", onUpdated);

    if (socket.connected) onConnect(); // already connected (e.g. navigating between pages)
    else socket.connect();

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onDisconnect);
      socket.off("order:created", onCreated);
      socket.off("order:updated", onUpdated);
      if (socket.connected) socket.emit("unsubscribe");
    };
  }, [storeId, qc]);

  return { status };
}
