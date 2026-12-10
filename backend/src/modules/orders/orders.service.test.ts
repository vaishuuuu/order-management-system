import { beforeEach, describe, expect, it, vi } from "vitest";

// The service is tested in isolation: the database layer and the socket publisher are mocked.
vi.mock("./orders.repository", () => ({
  findItemPrices: vi.fn(),
  insertOrder: vi.fn(),
  findPage: vi.fn(),
  findById: vi.fn(),
  updateStatus: vi.fn(),
}));
vi.mock("../../realtime/publisher", () => ({ publishOrderEvent: vi.fn() }));

import { publishOrderEvent } from "../../realtime/publisher";
import * as repo from "./orders.repository";
import * as service from "./orders.service";

const mocked = vi.mocked(repo);
const baseOrder = {
  id: "11111111-1111-1111-1111-111111111111",
  store_id: "store-1",
  items: [{ item_id: "vada-pav", qty: 1 }],
  total_amount: 30,
  created_at: "2026-12-08T00:00:00.000Z",
};

beforeEach(() => vi.clearAllMocks());

describe("createOrder", () => {
  it("merges duplicate lines and calculates the total from database prices", async () => {
    mocked.findItemPrices.mockResolvedValue(new Map([["a", 10.1], ["b", 5]]));
    mocked.insertOrder.mockImplementation(async (store, items, total) => ({
      ...baseOrder, store_id: store, items, total_amount: total, status: "PLACED",
    }));

    const order = await service.createOrder({
      store_id: "store-1",
      items: [{ item_id: "a", qty: 1 }, { item_id: "a", qty: 2 }, { item_id: "b", qty: 1 }],
    });

    expect(order.items).toEqual([{ item_id: "a", qty: 3 }, { item_id: "b", qty: 1 }]);
    expect(order.total_amount).toBeCloseTo(35.3, 2); // 3 x 10.10 + 5.00
    expect(publishOrderEvent).toHaveBeenCalledWith("order:created", order);
  });

  it("rejects unknown items and saves nothing", async () => {
    mocked.findItemPrices.mockResolvedValue(new Map());
    await expect(
      service.createOrder({ store_id: "store-1", items: [{ item_id: "ghost", qty: 1 }] })
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(mocked.insertOrder).not.toHaveBeenCalled();
    expect(publishOrderEvent).not.toHaveBeenCalled();
  });
});

describe("updateStatus", () => {
  it("moves PLACED to PREPARING and publishes an event", async () => {
    mocked.findById.mockResolvedValue({ ...baseOrder, status: "PLACED" });
    mocked.updateStatus.mockResolvedValue(true);

    const updated = await service.updateStatus(baseOrder.id, "PREPARING");

    expect(updated.status).toBe("PREPARING");
    expect(mocked.updateStatus).toHaveBeenCalledWith(baseOrder.id, "PLACED", "PREPARING");
    expect(publishOrderEvent).toHaveBeenCalledWith("order:updated", updated);
  });

  it("rejects skipping a step (PLACED to COMPLETED)", async () => {
    mocked.findById.mockResolvedValue({ ...baseOrder, status: "PLACED" });
    await expect(service.updateStatus(baseOrder.id, "COMPLETED")).rejects.toMatchObject({ statusCode: 409 });
    expect(mocked.updateStatus).not.toHaveBeenCalled();
    expect(publishOrderEvent).not.toHaveBeenCalled();
  });

  it("rejects any change once COMPLETED", async () => {
    mocked.findById.mockResolvedValue({ ...baseOrder, status: "COMPLETED" });
    await expect(service.updateStatus(baseOrder.id, "PLACED")).rejects.toMatchObject({ statusCode: 409 });
  });

  it("returns 409 when another request changed the order first", async () => {
    mocked.findById.mockResolvedValue({ ...baseOrder, status: "PLACED" });
    mocked.updateStatus.mockResolvedValue(false); // compare-and-set matched no row
    await expect(service.updateStatus(baseOrder.id, "PREPARING")).rejects.toMatchObject({ statusCode: 409 });
    expect(publishOrderEvent).not.toHaveBeenCalled();
  });

  it("returns 404 for an unknown order", async () => {
    mocked.findById.mockResolvedValue(null);
    await expect(service.updateStatus(baseOrder.id, "PREPARING")).rejects.toMatchObject({ statusCode: 404 });
  });
});
