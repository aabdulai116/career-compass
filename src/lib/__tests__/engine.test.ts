import { beforeEach, describe, expect, it } from "vitest";
import {
  BUY,
  SELL,
  formatTicks,
  imbalance,
  loadEngineModule,
  peakLevelQuantity,
  resetEngineModule,
  settleRestingOrders,
  type RestingOrder,
} from "@/lib/engine";

/** The wasm module itself needs a browser; its shape is all a test needs. */
const fakeModule = () =>
  ({ Engine: class {} }) as unknown as Awaited<ReturnType<typeof loadEngineModule>>;

describe("loading the wasm module", () => {
  beforeEach(() => {
    resetEngineModule();
  });

  it("fetches once and shares the result", async () => {
    let loads = 0;
    const load = async () => {
      loads += 1;
      return fakeModule();
    };
    await Promise.all([loadEngineModule(load), loadEngineModule(load)]);
    await loadEngineModule(load);
    expect(loads).toBe(1);
  });

  it("tries again after a failed load", async () => {
    // The bug: the rejected promise stayed in the cache, so every later
    // attempt awaited it and failed instantly with the same stale error. The
    // order book lab stayed broken until the page was reloaded.
    let loads = 0;
    let fail = true;
    const load = async () => {
      loads += 1;
      if (fail) throw new Error("network");
      return fakeModule();
    };

    await expect(loadEngineModule(load)).rejects.toThrow("network");
    fail = false;
    await expect(loadEngineModule(load)).resolves.toBeDefined();
    expect(loads).toBe(2);
  });

  it("does not leave a rejection behind for a concurrent caller", async () => {
    let loads = 0;
    const load = async () => {
      loads += 1;
      throw new Error("network");
    };
    const both = await Promise.allSettled([
      loadEngineModule(load),
      loadEngineModule(load),
    ]);
    expect(both.every((r) => r.status === "rejected")).toBe(true);
    // Shared while in flight, so one fetch - but forgotten afterwards.
    expect(loads).toBe(1);
    await expect(loadEngineModule(load)).rejects.toThrow("network");
    expect(loads).toBe(2);
  });
});

describe("imbalance", () => {
  it("is the bid share of resting size", () => {
    expect(imbalance({ bidQuantity: 75, askQuantity: 25 })).toBe(0.75);
    expect(imbalance({ bidQuantity: 50, askQuantity: 50 })).toBe(0.5);
  });

  it("is null on an empty book rather than NaN", () => {
    expect(imbalance({ bidQuantity: 0, askQuantity: 0 })).toBeNull();
  });

  it("is 1 when only bids are showing", () => {
    expect(imbalance({ bidQuantity: 10, askQuantity: 0 })).toBe(1);
  });
});

describe("peakLevelQuantity", () => {
  it("takes the widest level on either side", () => {
    expect(
      peakLevelQuantity({
        bids: [{ price: 1, quantity: 4, orders: 1 }],
        asks: [{ price: 2, quantity: 9, orders: 1 }],
      }),
    ).toBe(9);
  });

  it("never returns zero, so the depth bars cannot divide by it", () => {
    expect(peakLevelQuantity({ bids: [], asks: [] })).toBe(1);
  });
});

describe("formatTicks", () => {
  it("reads integer ticks as cents", () => {
    expect(formatTicks(10000)).toBe("100.00");
    expect(formatTicks(10050)).toBe("100.50");
    expect(formatTicks(1)).toBe("0.01");
    expect(formatTicks(0)).toBe("0.00");
  });

  it("keeps the sign on a negative price change", () => {
    expect(formatTicks(-250)).toBe("-2.50");
  });
});

describe("settleRestingOrders", () => {
  const bid = (id: number, quantity: number): RestingOrder => ({
    id,
    side: BUY,
    price: 10000,
    quantity,
  });
  const trade = (maker: number, quantity: number) => ({
    taker: 99,
    maker,
    price: 10000,
    quantity,
  });

  it("leaves the list alone when nothing traded", () => {
    const orders = [bid(1, 10)];
    expect(settleRestingOrders(orders, [])).toBe(orders);
  });

  it("takes the filled quantity off a partly hit order", () => {
    expect(settleRestingOrders([bid(1, 10)], [trade(1, 4)])).toEqual([
      { id: 1, side: BUY, price: 10000, quantity: 6 },
    ]);
  });

  it("drops an order that filled completely", () => {
    expect(settleRestingOrders([bid(1, 10)], [trade(1, 10)])).toEqual([]);
  });

  it("sums several trades against the same order", () => {
    // One incoming market order can sweep a level in more than one trade.
    expect(
      settleRestingOrders([bid(1, 10)], [trade(1, 4), trade(1, 6)]),
    ).toEqual([]);
  });

  it("only touches the orders that were actually hit", () => {
    expect(
      settleRestingOrders([bid(1, 10), bid(2, 5)], [trade(2, 5)]),
    ).toEqual([{ id: 1, side: BUY, price: 10000, quantity: 10 }]);
  });

  it("ignores a trade whose maker is someone else's order", () => {
    const orders = [bid(1, 10)];
    expect(settleRestingOrders(orders, [trade(42, 3)])).toEqual(orders);
  });

  it("keeps both sides apart", () => {
    const ask: RestingOrder = { id: 2, side: SELL, price: 10100, quantity: 7 };
    expect(settleRestingOrders([bid(1, 4), ask], [trade(1, 4)])).toEqual([ask]);
  });
});
