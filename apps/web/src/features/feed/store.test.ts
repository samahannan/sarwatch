import { describe, expect, it, vi } from "vitest";
import { createFeedStore, STALE_CHECK_MS } from "./store";

const D1 = Date.UTC(2026, 5, 15, 23, 59, 59);
const D2 = D1 + 2000;

const snapshot = (ts: number, price: number, prevClose: number) =>
  ({
    type: "snapshot",
    symbol: "AAPL",
    price,
    ts,
    open: prevClose,
    high: Math.max(price, prevClose),
    low: Math.min(price, prevClose),
    prevClose,
  }) as const;

describe("feed store", () => {
  it("extends high and low with Ticks inside the Trading Day", () => {
    const store = createFeedStore();
    store.getState().applySnapshot(snapshot(D1 - 1000, 100, 100), 1);
    store.getState().applyTick({ type: "tick", symbol: "AAPL", price: 105, ts: D1 }, 2);
    store.getState().applyTick({ type: "tick", symbol: "AAPL", price: 95, ts: D1 }, 3);
    expect(store.getState().quotes.AAPL).toMatchObject({ high: 105, low: 95, price: 95 });
  });

  it("does not extend high and low from a Tick on a later Trading Day", () => {
    const store = createFeedStore();
    store.getState().applySnapshot(snapshot(D1, 100, 100), 1);
    store.getState().applyTick({ type: "tick", symbol: "AAPL", price: 120, ts: D2 }, 2);
    expect(store.getState().quotes.AAPL).toMatchObject({ high: 100, low: 100, price: 120 });
  });

  it("resets high, low and Previous Close on a new snapshot", () => {
    const store = createFeedStore();
    store.getState().applySnapshot(snapshot(D1, 100, 90), 1);
    store.getState().applyTick({ type: "tick", symbol: "AAPL", price: 130, ts: D1 }, 2);
    store.getState().applySnapshot(snapshot(D2, 110, 110), 3);
    expect(store.getState().quotes.AAPL).toMatchObject({
      high: 110,
      low: 110,
      prevClose: 110,
      open: 110,
    });
  });

  it("keeps a quote flagged stale, and a Tick or snapshot clears the flag", () => {
    const store = createFeedStore();
    store.getState().applySnapshot(snapshot(D1, 100, 100), 1);
    store.getState().markStale("AAPL");
    store.getState().markStale("MSFT"); // unknown Symbol: nothing to flag
    expect(store.getState().quotes.AAPL).toMatchObject({ price: 100, stale: true });
    expect(store.getState().quotes.MSFT).toBeUndefined();
    store.getState().applyTick({ type: "tick", symbol: "AAPL", price: 101, ts: D1 }, 2);
    expect(store.getState().quotes.AAPL?.stale).toBeUndefined();
    store.getState().markStale("AAPL");
    store.getState().applySnapshot(snapshot(D1, 102, 100), 3);
    expect(store.getState().quotes.AAPL?.stale).toBeUndefined();
  });

  it("runs one shared clock interval while any reader holds it", () => {
    vi.useFakeTimers();
    try {
      const store = createFeedStore();
      const releases = [1, 2, 3, 4, 5].map(() => store.getState().retainClock());
      expect(vi.getTimerCount()).toBe(1);
      const before = store.getState().now;
      vi.advanceTimersByTime(STALE_CHECK_MS);
      expect(store.getState().now).toBe(before + STALE_CHECK_MS);
      for (const release of releases.slice(0, 4)) release();
      expect(vi.getTimerCount()).toBe(1);
      releases[4]?.();
      releases[4]?.(); // releasing twice does not over-release
      expect(vi.getTimerCount()).toBe(0);
      store.getState().retainClock();
      expect(vi.getTimerCount()).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
