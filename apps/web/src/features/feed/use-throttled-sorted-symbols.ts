"use client";

import { useEffect, useState } from "react";
import { getChangePercent } from "./derive";
import { useFeedContext } from "./feed-provider";

export const SORT_THROTTLE_MS = 3_000;
/** While nothing has been ranked yet (no snapshots), re-rank soon so the first order appears fast. */
const FIRST_RANK_DELAY_MS = 250;

/**
 * Symbols ordered by today's Change percent from the live store, recomputed at most once per
 * `throttleMs` instead of on every Tick, so rows do not jump under the cursor. Subscribes every
 * given Symbol while enabled. Symbols without a snapshot yet sort last. Returns null while disabled.
 */
export function useThrottledSortedSymbols(
  symbols: readonly string[],
  direction: "desc" | "asc" | null,
  throttleMs: number = SORT_THROTTLE_MS,
): string[] | null {
  const { store, session } = useFeedContext();
  const [order, setOrder] = useState<string[] | null>(null);
  const key = symbols.join(",");

  useEffect(() => {
    if (direction === null) {
      setOrder(null);
      return;
    }
    const list = key === "" ? [] : key.split(",");
    const unsubscribes = list.map((symbol) => session.subscribe(symbol));
    let lastRankAt = 0;
    let rankedAny = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const rank = () => {
      const { quotes } = store.getState();
      const pct = new Map<string, number>();
      for (const symbol of list) {
        const q = quotes[symbol];
        if (q) pct.set(symbol, getChangePercent(q.price, q.prevClose));
      }
      const sign = direction === "desc" ? -1 : 1;
      rankedAny = pct.size > 0;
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
    const stop = store.subscribe(() => {
      if (timer) return;
      const wait = rankedAny
        ? Math.max(0, lastRankAt + throttleMs - Date.now())
        : FIRST_RANK_DELAY_MS;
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
      for (const unsubscribe of unsubscribes) unsubscribe();
    };
  }, [store, session, key, direction, throttleMs]);

  return order;
}
