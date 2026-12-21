"use client";

import { useMemo } from "react";
import { useFeedContext, useThrottledSortedSymbols } from "@/features/feed";
import { MoverTile, MoverTileSkeleton } from "./mover-tile";
import { MOVER_COUNT, selectMovers } from "./select-movers";

/**
 * Handoff 5.1 item 5. Membership follows the sort throttle, so tiles do not churn between ranks;
 * the figures inside each tile stay live. Subscribes every Symbol while mounted.
 */
export function MoversRow({
  symbols,
  onSelect,
}: {
  symbols: readonly string[];
  /** Renders tiles as buttons instead of links (the split view). */
  onSelect?: (symbol: string) => void;
}) {
  const { store } = useFeedContext();
  const ranked = useThrottledSortedSymbols(symbols, "abs");
  // Read the quotes only when the ranking changes, never per Tick.
  const movers = useMemo(
    () => (ranked ? selectMovers(ranked, store.getState().quotes) : []),
    [ranked, store],
  );

  return (
    <section aria-labelledby="movers-title" className="mt-6">
      <h2 id="movers-title" className="type-section-title">
        Top movers today
      </h2>
      <ul
        aria-labelledby="movers-title"
        className="list-none -mx-5 mt-3 flex snap-x gap-3 overflow-x-auto px-5 scroll-pl-5 desk:-mx-8 desk:px-8 desk:scroll-pl-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {movers.length === 0
          ? Array.from({ length: MOVER_COUNT }, (_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
              <li key={i} className="shrink-0">
                <MoverTileSkeleton />
              </li>
            ))
          : movers.map((symbol) => (
              <li key={symbol} className="shrink-0">
                <MoverTile symbol={symbol} onSelect={onSelect && (() => onSelect(symbol))} />
              </li>
            ))}
      </ul>
    </section>
  );
}
