import type { FeedClient, FeedListener } from "@sarwatch/feed-client";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FeedProvider } from "./feed-provider";
import { RELEASE_DELAY_MS } from "./session";
import { SORT_THROTTLE_MS, useThrottledSortedSymbols } from "./use-throttled-sorted-symbols";

const SYMBOLS = ["AAPL", "MSFT", "NVDA", "TSLA"];

function createFakeFeed() {
  const listeners = new Map<string, Set<FeedListener>>();
  const calls = { subscribe: 0, unsubscribe: 0 };
  const client: FeedClient = {
    subscribe(symbol, listener) {
      calls.subscribe += 1;
      const set = listeners.get(symbol) ?? new Set();
      set.add(listener);
      listeners.set(symbol, set);
      return () => {
        calls.unsubscribe += 1;
        set.delete(listener);
      };
    },
    getStatus: () => "live",
    onStatusChange: () => () => {},
    getLastTickAt: () => null,
    connect() {},
    retry() {},
    close() {},
  };
  return {
    client,
    calls,
    snapshot(symbol: string, price: number, prevClose = 100) {
      act(() => {
        for (const l of listeners.get(symbol) ?? [])
          l({
            type: "snapshot",
            symbol,
            price,
            ts: Date.now(),
            open: prevClose,
            high: price,
            low: price,
            prevClose,
          });
      });
    },
    tick(symbol: string, price: number) {
      act(() => {
        for (const l of listeners.get(symbol) ?? [])
          l({ type: "tick", symbol, price, ts: Date.now() });
      });
    },
  };
}

function setup(initial: "desc" | "asc" | null) {
  const feed = createFakeFeed();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <FeedProvider createClient={() => feed.client}>{children}</FeedProvider>
  );
  const hook = renderHook(({ direction }) => useThrottledSortedSymbols(SYMBOLS, direction), {
    wrapper,
    initialProps: { direction: initial },
  });
  const advance = (ms: number) =>
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  return { feed, hook, advance };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("useThrottledSortedSymbols", () => {
  it("is null and subscribes nothing while disabled", () => {
    const { feed, hook } = setup(null);
    expect(hook.result.current).toBeNull();
    expect(feed.calls.subscribe).toBe(0);
  });

  it("switching direction re-ranks at once and sends no unsubscribes", () => {
    const { feed, hook, advance } = setup("desc");
    feed.snapshot("AAPL", 101);
    feed.snapshot("MSFT", 105);
    feed.snapshot("NVDA", 98);
    feed.snapshot("TSLA", 110);
    advance(250);
    expect(hook.result.current).toEqual(["TSLA", "MSFT", "AAPL", "NVDA"]);
    expect(feed.calls.subscribe).toBe(4);

    // Well inside the throttle window of the last ranking.
    advance(500);
    hook.rerender({ direction: "asc" });
    expect(hook.result.current).toEqual(["NVDA", "AAPL", "MSFT", "TSLA"]);
    expect(feed.calls.unsubscribe).toBe(0);
    expect(feed.calls.subscribe).toBe(4);

    hook.rerender({ direction: "desc" });
    expect(hook.result.current).toEqual(["TSLA", "MSFT", "AAPL", "NVDA"]);
    expect(feed.calls.unsubscribe).toBe(0);
  });

  it("unsubscribes when disabled and on unmount", () => {
    const { feed, hook, advance } = setup("desc");
    hook.rerender({ direction: null });
    expect(hook.result.current).toBeNull();
    expect(feed.calls.unsubscribe).toBe(0); // released after a grace period
    advance(RELEASE_DELAY_MS);
    expect(feed.calls.unsubscribe).toBe(4);
  });

  it("ranks on the fast path until every Symbol has a quote, then throttles", () => {
    const { feed, hook, advance } = setup("desc");
    feed.snapshot("AAPL", 101);
    advance(250);
    expect(hook.result.current).toEqual(["AAPL", "MSFT", "NVDA", "TSLA"]);

    // Not every Symbol has a quote yet, so the next arrivals still rank after 250 ms.
    feed.snapshot("MSFT", 105);
    advance(250);
    expect(hook.result.current).toEqual(["MSFT", "AAPL", "NVDA", "TSLA"]);

    feed.snapshot("NVDA", 99);
    feed.snapshot("TSLA", 103);
    advance(250);
    expect(hook.result.current).toEqual(["MSFT", "TSLA", "AAPL", "NVDA"]);

    // All four have quotes: later changes wait for the throttle window.
    feed.tick("NVDA", 150);
    advance(250);
    expect(hook.result.current).toEqual(["MSFT", "TSLA", "AAPL", "NVDA"]);
    advance(SORT_THROTTLE_MS);
    expect(hook.result.current).toEqual(["NVDA", "MSFT", "TSLA", "AAPL"]);
  });

  it("stops using the fast path once the quote count stops growing", () => {
    const { feed, hook, advance } = setup("desc");
    feed.snapshot("AAPL", 101);
    advance(250);
    feed.tick("AAPL", 102); // no new quote: the count has not grown
    advance(250);
    feed.tick("AAPL", 103);
    advance(250);
    feed.snapshot("MSFT", 120);
    advance(250);
    // Settled at one quote: the order still holds until the throttle window passes.
    expect(hook.result.current?.[0]).toBe("AAPL");
    advance(SORT_THROTTLE_MS);
    expect(hook.result.current?.[0]).toBe("MSFT");
  });
});
