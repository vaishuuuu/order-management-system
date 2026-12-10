// Assumption: stores are a fixed list for this assessment (no stores table).
export const STORES = ["store-1", "store-2", "store-3"];

export const NEXT_STATUS = {
  PLACED: "PREPARING",
  PREPARING: "COMPLETED",
  COMPLETED: null,
} as const;

export const formatINR = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(n);
