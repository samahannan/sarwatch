import type { FeedClient, FeedListener } from "@sarwatch/feed-client";
import { describe, expect, it } from "vitest";
import { createFeedSession } from "./session";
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
    b();
    b();
    expect(fake.listeners.get("AAPL")?.size).toBe(0);
  });

  it("drops a Symbol's quote when its last subscriber leaves, until a new snapshot arrives", () => {
    const fake = fakeClient();
    const store = createFeedStore();
    const session = createFeedSession(
      store,
      () => fake.client,
      () => 1,
    );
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
    const a = session.subscribe("AAPL");
    const b = session.subscribe("AAPL");
    for (const l of fake.listeners.get("AAPL") ?? []) l(snapshot);
    a();
    expect(store.getState().quotes.AAPL).toBeDefined(); // still shown by another consumer
    b();
    expect(store.getState().quotes.AAPL).toBeUndefined();
    const c = session.subscribe("AAPL");
    expect(store.getState().quotes.AAPL).toBeUndefined();
    for (const l of fake.listeners.get("AAPL") ?? []) l(snapshot);
    expect(store.getState().quotes.AAPL?.price).toBe(1);
    c();
  });
});
