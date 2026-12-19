/**
 * Bridge to the C++ matching engine compiled to WebAssembly.
 *
 * The engine lives in /engine and is built with `npm run build:engine`. Its
 * output sits in public/, so it is fetched at runtime rather than bundled:
 * Emscripten's loader resolves the .wasm next to its own .js, which only works
 * if the bundler leaves both alone. The indirect import below is what keeps
 * webpack and Turbopack from trying to follow it at build time.
 */

export interface EngineTrade {
  taker: number;
  maker: number;
  price: number;
  quantity: number;
}

export interface EngineLevel {
  price: number;
  quantity: number;
  orders: number;
}

/** Emscripten returns vectors as objects with size()/get(); this unwraps them. */
interface WasmVector<T> {
  size: () => number;
  get: (index: number) => T;
  delete: () => void;
}

export interface EngineResult {
  trades: WasmVector<EngineTrade>;
  resting: number;
  restingId: number;
}

export interface EngineSnapshot {
  bids: WasmVector<EngineLevel>;
  asks: WasmVector<EngineLevel>;
  bestBid: number;
  bestAsk: number;
  hasBid: boolean;
  hasAsk: boolean;
  spread: number;
  midDoubled: number;
  bidQuantity: number;
  askQuantity: number;
  restingOrders: number;
}

interface WasmEngine {
  limit: (side: number, price: number, quantity: number) => EngineResult;
  market: (side: number, quantity: number) => EngineResult;
  cancel: (id: number) => boolean;
  clear: () => void;
  snapshot: (depth: number) => EngineSnapshot;
  delete: () => void;
}

interface WasmModule {
  Engine: new () => WasmEngine;
}

export const BUY = 0;
export const SELL = 1;

/** Plain JS copies, so nothing holds a reference into wasm memory. */
export interface Snapshot {
  bids: EngineLevel[];
  asks: EngineLevel[];
  bestBid: number | null;
  bestAsk: number | null;
  spread: number | null;
  mid: number | null;
  bidQuantity: number;
  askQuantity: number;
  restingOrders: number;
}

/**
 * What came of an order.
 *
 * The engine has always reported the id of the order that rested, and the
 * bridge dropped it on the floor: limit() returned the trades and nothing
 * else. cancel() was exposed all the same, so the app had a way to cancel an
 * order and no way to learn which order to name - the C++ supported it, the
 * bindings exposed it, and the feature was unreachable from the UI.
 */
export interface OrderOutcome {
  trades: EngineTrade[];
  /** Quantity left sitting on the book. 0 when the order filled completely. */
  resting: number;
  /** The resting order's id, or null when nothing rested. */
  restingId: number | null;
}

const drain = <T>(vector: WasmVector<T>): T[] => {
  const out: T[] = [];
  for (let i = 0; i < vector.size(); i += 1) out.push(vector.get(i));
  vector.delete();
  return out;
};

/** 0 is the engine's "nothing rested"; null says that out loud. */
const toOutcome = (result: EngineResult): OrderOutcome => ({
  trades: drain(result.trades),
  resting: result.resting,
  restingId: result.restingId === 0 ? null : result.restingId,
});

let modulePromise: Promise<WasmModule> | null = null;

const loadModule = async (): Promise<WasmModule> => {
  // Hidden from the bundler with its own ignore comments - see the note at
  // the top of the file. This used to build the import with new Function(),
  // which is eval: the moment the app got a real Content-Security-Policy the
  // engine stopped loading entirely, because 'wasm-unsafe-eval' permits
  // WebAssembly and pointedly does not permit evaluating a string. The magic
  // comments keep webpack and Turbopack from following the import at build
  // time without executing anything.
  // Through a variable, so TypeScript does not try to resolve a path that
  // only exists in public/ after `npm run build:engine` has run.
  const url = "/engine/order_book.js";
  const loaded = (await import(
    /* webpackIgnore: true */ /* turbopackIgnore: true */ url
  )) as { default: () => Promise<WasmModule> };
  return loaded.default();
};

/**
 * The module is fetched once and shared, because it is a megabyte of wasm and
 * every panel on the page wants the same copy.
 *
 * A rejection must not be what gets shared. `modulePromise ??= loadModule()`
 * cached the promise whatever became of it, so one failed fetch - a dropped
 * connection on a campus wifi, a cold CDN, a reload mid-flight - was
 * remembered forever: every later attempt awaited the same rejected promise
 * and failed instantly with a stale error, and the order book lab stayed
 * broken until the page was reloaded. Retrying could not work, because
 * nothing was ever retried.
 *
 * A failure is now forgotten, so the next caller genuinely tries again. The
 * loader is a parameter only so a test can drive that; the app never passes
 * one.
 */
export const loadEngineModule = (
  load: () => Promise<WasmModule> = loadModule,
): Promise<WasmModule> => {
  modulePromise ??= load().catch((error: unknown) => {
    modulePromise = null;
    throw error;
  });
  return modulePromise;
};

/** Test seam; nothing in the app calls this. */
export const resetEngineModule = (): void => {
  modulePromise = null;
};

/** The order book, with the wasm details kept on this side of the wall. */
export class MatchingEngine {
  private constructor(private readonly engine: WasmEngine) {}

  static async create(): Promise<MatchingEngine> {
    const wasm = await loadEngineModule();
    return new MatchingEngine(new wasm.Engine());
  }

  limit(side: number, price: number, quantity: number): OrderOutcome {
    return toOutcome(this.engine.limit(side, price, quantity));
  }

  market(side: number, quantity: number): OrderOutcome {
    // A market order never rests - it fills or it is dropped - so restingId
    // is always null here. Same shape as limit() so callers need not care.
    return toOutcome(this.engine.market(side, quantity));
  }

  cancel(id: number): boolean {
    return this.engine.cancel(id);
  }

  clear(): void {
    this.engine.clear();
  }

  snapshot(depth = 10): Snapshot {
    const raw = this.engine.snapshot(depth);
    return {
      bids: drain(raw.bids),
      asks: drain(raw.asks),
      bestBid: raw.hasBid ? raw.bestBid : null,
      bestAsk: raw.hasAsk ? raw.bestAsk : null,
      spread: raw.hasBid && raw.hasAsk ? raw.spread : null,
      mid: raw.hasBid && raw.hasAsk ? raw.midDoubled / 2 : null,
      bidQuantity: raw.bidQuantity,
      askQuantity: raw.askQuantity,
      restingOrders: raw.restingOrders,
    };
  }

  dispose(): void {
    this.engine.delete();
  }
}

/* --------------------------------------------------- your resting orders */

/** An order of yours that is sitting on the book, waiting. */
export interface RestingOrder {
  id: number;
  /** BUY or SELL. */
  side: number;
  /** In integer ticks, as the engine works in. */
  price: number;
  quantity: number;
}

/**
 * Take filled quantity off your resting orders, and drop the ones now empty.
 *
 * The engine does not announce that one of your orders was hit, and polling
 * the snapshot cannot tell you either - a level is an aggregate and says
 * nothing about whose order is in it. But a trade names its maker, so a fill
 * against an order of yours is visible in the result of whatever caused it.
 * One order can be hit by several trades at once, hence the sum.
 */
export const settleRestingOrders = (
  orders: RestingOrder[],
  trades: EngineTrade[],
): RestingOrder[] => {
  if (trades.length === 0) return orders;

  const filled = new Map<number, number>();
  for (const trade of trades) {
    filled.set(trade.maker, (filled.get(trade.maker) ?? 0) + trade.quantity);
  }

  return orders
    .map((order) => {
      const taken = filled.get(order.id);
      return taken === undefined
        ? order
        : { ...order, quantity: order.quantity - taken };
    })
    .filter((order) => order.quantity > 0);
};

/* ------------------------------------------------------- display helpers */

/**
 * Order-book imbalance: bid share of total resting size, 0 to 1.
 * Above 0.5 means more buyers than sellers are showing. It is one of the
 * oldest short-horizon signals in microstructure, and one of the weakest.
 */
export const imbalance = (snapshot: {
  bidQuantity: number;
  askQuantity: number;
}): number | null => {
  const total = snapshot.bidQuantity + snapshot.askQuantity;
  if (total === 0) return null;
  return snapshot.bidQuantity / total;
};

/** Widest level on either side, for scaling the depth bars. */
export const peakLevelQuantity = (snapshot: {
  bids: EngineLevel[];
  asks: EngineLevel[];
}): number =>
  Math.max(
    1,
    ...snapshot.bids.map((l) => l.quantity),
    ...snapshot.asks.map((l) => l.quantity),
  );

/** Ticks to a display price. The book works in integer ticks of 1 cent. */
export const formatTicks = (ticks: number): string =>
  (ticks / 100).toFixed(2);
