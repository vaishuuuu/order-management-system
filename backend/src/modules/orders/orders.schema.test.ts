import { describe, expect, it } from "vitest";
import { createOrderBody, listOrdersQuery, updateStatusBody } from "./orders.schema";

describe("createOrderBody", () => {
  it("accepts a valid order", () => {
    expect(createOrderBody.safeParse({ store_id: "store-1", items: [{ item_id: "vada-pav", qty: 2 }] }).success).toBe(true);
  });
  it("rejects an empty items list", () => {
    expect(createOrderBody.safeParse({ store_id: "store-1", items: [] }).success).toBe(false);
  });
  it("rejects zero, negative and fractional quantities", () => {
    for (const qty of [0, -1, 1.5]) {
      expect(createOrderBody.safeParse({ store_id: "s", items: [{ item_id: "a", qty }] }).success).toBe(false);
    }
  });
  it("rejects a missing store", () => {
    expect(createOrderBody.safeParse({ items: [{ item_id: "a", qty: 1 }] }).success).toBe(false);
  });
});

describe("listOrdersQuery", () => {
  it("applies defaults and coerces numbers from strings", () => {
    expect(listOrdersQuery.parse({})).toEqual({ page: 1, limit: 20 });
    expect(listOrdersQuery.parse({ page: "3", limit: "50" })).toMatchObject({ page: 3, limit: 50 });
  });
  it("caps the page size", () => {
    expect(listOrdersQuery.safeParse({ limit: "1000" }).success).toBe(false);
  });
});

describe("updateStatusBody", () => {
  it("only allows known statuses", () => {
    expect(updateStatusBody.safeParse({ status: "PREPARING" }).success).toBe(true);
    expect(updateStatusBody.safeParse({ status: "CANCELLED" }).success).toBe(false);
  });
});
