"use client";

import { useEffect, useState } from "react";
import { getChangePercent } from "./derive";
import { useFeedContext } from "./feed-provider";

/** `abs` ranks by the size of the move, largest first, ignoring its sign (top movers). */
export type SortDirection = "desc" | "asc" | "abs";

export const SORT_THROTTLE_MS = 3_000;
/** While quotes are still arriving, re-rank soon so the first order appears fast. */
const FAST_RANK_DELAY_MS = 250;

/**
 * Symbols ordered by today's Change percent from the live store, recomputed at most once per
 * `throttleMs` instead of on every Tick, so rows do not jump under the cursor. Subscribes every
 * given Symbol while enabled (a `direction` other than null). Symbols without a quote yet sort
 * last. Returns null while disabled.
 *
 * Two effects: one owns the subscriptions (keyed on enabled and the Symbol list), one owns the
 * ranking (keyed on direction), so switching direction re-ranks at once and unsubscribes nothing.
 * Until every Symbol has a quote (or the quote count stops growing) ranking runs on the fast path.
 */
export function useThrottledSortedSymbols(
  symbols: readonly string[],
  direction: SortDirection | null,
  throttleMs: number = SORT_THROTTLE_MS,
): string[] | null {
  const { store, session } = useFeedContext();
  const [order, setOrder] = useState<string[] | null>(null);
  const key = symbols.join(",");
  const enabled = direction !== null;

  useEffect(() => {
    if (!enabled) return;
    const list = key === "" ? [] : key.split(",");
    const unsubscribes = list.map((symbol) => session.subscribe(symbol));
    return () => {
      for (const unsubscribe of unsubscribes) unsubscribe();
    };
  }, [session, enabled, key]);

  useEffect(() => {
    if (direction === null) {
      setOrder(null);
      return;
    }
    const list = key === "" ? [] : key.split(",");
    const sign = direction === "asc" ? 1 : -1;
    const measure = (pctValue: number) => (direction === "abs" ? Math.abs(pctValue) : pctValue);
    let lastRankAt = 0;
    let quoteCount = -1;
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const rank = () => {
      const { quotes } = store.getState();
      const pct = new Map<string, number>();
      for (const symbol of list) {
        const q = quotes[symbol];
        if (q) pct.set(symbol, measure(getChangePercent(q.price, q.prevClose)));
      }
      settled = pct.size === list.length || (quoteCount > 0 && pct.size === quoteCount);
      quoteCount = pct.size;
      lastRankAt = Date.now();
      setOrder(
        [...list].sort((a, b) => {
          const pa = pct.get(a);
          const pb = pct.get(b);
          if (pa === undefined && pb === undefined) return a.localeCompare(b);
          if (pa === undefined) return 1;
          if (pb === undefined) return -1;
          return sign * (pa - pb) || a.localeCompare(b);
        }),
      );
    };

    rank();
    // Only quote changes re-rank; the store's staleness clock and status writes do not.
    let seenQuotes = store.getState().quotes;
    const stop = store.subscribe((state) => {
      if (state.quotes === seenQuotes) return;
      seenQuotes = state.quotes;
      if (timer) return;
      const wait = settled ? Math.max(0, lastRankAt + throttleMs - Date.now()) : FAST_RANK_DELAY_MS;
      if (wait === 0) {
        rank();
        return;
      }
      timer = setTimeout(() => {
        timer = null;
        rank();
      }, wait);
    });

    return () => {
      stop();
      if (timer) clearTimeout(timer);
    };
  }, [store, key, direction, throttleMs]);

  return order;
}
