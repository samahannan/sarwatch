import type { FeedClient, FeedListener } from "@sarwatch/feed-client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createFeedSession, RELEASE_DELAY_MS } from "./session";
import { createFeedStore } from "./store";

function fakeClient() {
  const listeners = new Map<string, Set<FeedListener>>();
  let subscribeCalls = 0;
  const client: FeedClient = {
    subscribe(symbol, listener) {
      subscribeCalls += 1;
      const set = listeners.get(symbol) ?? new Set();
      set.add(listener);
      listeners.set(symbol, set);
      return () => set.delete(listener);
    },
    getStatus: () => "connecting",
    onStatusChange: () => () => {},
    getLastTickAt: () => null,
    connect() {},
    retry() {},
    close() {},
  };
  return { client, listeners, calls: () => subscribeCalls };
}

describe("feed session", () => {
  it("ref-counts a Symbol so each Tick is written to the store once", () => {
    const fake = fakeClient();
    const store = createFeedStore();
    let writes = 0;
    store.subscribe(() => {
      writes += 1;
    });
    const session = createFeedSession(
      store,
      () => fake.client,
      () => 1,
    );
    const a = session.subscribe("AAPL");
    const b = session.subscribe("AAPL");
    expect(fake.calls()).toBe(1);
    writes = 0; // ignore the initial status write
    for (const l of fake.listeners.get("AAPL") ?? [])
      l({
        type: "snapshot",
        symbol: "AAPL",
        price: 1,
        ts: 1,
        open: 1,
        high: 1,
        low: 1,
        prevClose: 1,
      });
    expect(writes).toBe(1);
    a();
    expect(fake.listeners.get("AAPL")?.size).toBe(1);
    vi.useFakeTimers();
    b();
    b();
    vi.advanceTimersByTime(RELEASE_DELAY_MS);
    vi.useRealTimers();
    expect(fake.listeners.get("AAPL")?.size).toBe(0);
  });

  describe("releasing", () => {
    const snapshot = {
      type: "snapshot" as const,
      symbol: "AAPL",
      price: 1,
      ts: 1,
      open: 1,
      high: 1,
      low: 1,
      prevClose: 1,
    };
    const setup = () => {
      vi.useFakeTimers();
      const fake = fakeClient();
      const store = createFeedStore();
      const session = createFeedSession(
        store,
        () => fake.client,
        () => 1,
      );
      return { fake, store, session };
    };
    afterEach(() => vi.useRealTimers());

    it("keeps the subscription for 5 s after the last listener leaves, then keeps the quote, stale", () => {
      const { fake, store, session } = setup();
      const a = session.subscribe("AAPL");
      const b = session.subscribe("AAPL");
      for (const l of fake.listeners.get("AAPL") ?? []) l(snapshot);
      a();
      b();
      vi.advanceTimersByTime(RELEASE_DELAY_MS - 1);
      expect(fake.listeners.get("AAPL")?.size).toBe(1);
      expect(store.getState().quotes.AAPL?.stale).toBeUndefined();
      vi.advanceTimersByTime(1);
      expect(fake.listeners.get("AAPL")?.size).toBe(0);
      expect(store.getState().quotes.AAPL).toMatchObject({ price: 1, stale: true });
    });

    it("cancels the release when a listener returns, without resubscribing", () => {
      const { fake, store, session } = setup();
      const a = session.subscribe("AAPL");
      for (const l of fake.listeners.get("AAPL") ?? []) l(snapshot);
      a();
      vi.advanceTimersByTime(RELEASE_DELAY_MS - 1000);
      const b = session.subscribe("AAPL");
      expect(fake.calls()).toBe(1);
      vi.advanceTimersByTime(RELEASE_DELAY_MS * 2);
      expect(fake.listeners.get("AAPL")?.size).toBe(1);
      expect(store.getState().quotes.AAPL?.stale).toBeUndefined();
      b();
    });

    it("resubscribes after the release, and the next snapshot clears the stale flag", () => {
      const { fake, store, session } = setup();
      session.subscribe("AAPL")();
      for (const l of fake.listeners.get("AAPL") ?? []) l(snapshot);
      vi.advanceTimersByTime(RELEASE_DELAY_MS);
      expect(store.getState().quotes.AAPL?.stale).toBe(true);
      const c = session.subscribe("AAPL");
      expect(fake.calls()).toBe(2);
      expect(store.getState().quotes.AAPL?.price).toBe(1); // shown at once, no skeleton
      for (const l of fake.listeners.get("AAPL") ?? []) l({ ...snapshot, price: 2 });
      expect(store.getState().quotes.AAPL).toMatchObject({ price: 2 });
      expect(store.getState().quotes.AAPL?.stale).toBeUndefined();
      c();
    });

    it("close() cancels pending releases", () => {
      const { session } = setup();
      session.subscribe("AAPL")();
      session.close();
      expect(vi.getTimerCount()).toBe(0);
    });

    it("retry() reaches the feed client", () => {
      const { fake, session } = setup();
      const retry = vi.spyOn(fake.client, "retry");
      session.retry(); // before the first subscribe there is no client
      expect(retry).not.toHaveBeenCalled();
      session.subscribe("AAPL");
      session.retry();
      expect(retry).toHaveBeenCalledOnce();
    });
  });
});
