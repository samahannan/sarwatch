"use client";

import { useMemo } from "react";
import { useFeedContext, useThrottledSortedSymbols } from "@/features/feed";
import { cn } from "@/lib/utils";
import { MoverTile, MoverTileSkeleton } from "./mover-tile";
import { MOVER_COUNT, selectMovers } from "./select-movers";

/**
 * Handoff 5.1 item 5. Membership follows the sort throttle, so tiles do not churn between ranks;
 * the figures inside each tile stay live. Subscribes every Symbol while mounted.
 */
export function MoversRow({
  symbols,
  onSelect,
  limit = MOVER_COUNT,
  compact = false,
}: {
  symbols: readonly string[];
  /** Renders tiles as buttons instead of links (the split view). */
  onSelect?: (symbol: string) => void;
  /** How many tiles: five on the phone, three in the split-view pane. */
  limit?: number;
  /** Split-view pane: no bleed to the screen edges and no top margin. */
  compact?: boolean;
}) {
  const { store } = useFeedContext();
  const ranked = useThrottledSortedSymbols(symbols, "abs");
  // Read the quotes only when the ranking changes, never per Tick.
  const movers = useMemo(
    () => (ranked ? selectMovers(ranked, store.getState().quotes, limit) : []),
    [ranked, store, limit],
  );

  return (
    <section aria-labelledby="movers-title" className={cn(!compact && "mt-6")}>
      <h2 id="movers-title" className="type-section-title">
        Top movers today
      </h2>
      <ul
        aria-labelledby="movers-title"
        className={cn(
          "mt-2 flex list-none snap-x gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          !compact && "-mx-5 scroll-pl-5 px-5 desk:-mx-8 desk:scroll-pl-8 desk:px-8",
        )}
      >
        {movers.length === 0
          ? Array.from({ length: limit }, (_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
              <li key={i} className="shrink-0">
                <MoverTileSkeleton />
              </li>
            ))
          : movers.map((symbol, index) => (
              <li key={symbol} className="shrink-0">
                <MoverTile
                  symbol={symbol}
                  index={index}
                  onSelect={onSelect && (() => onSelect(symbol))}
                />
              </li>
            ))}
      </ul>
    </section>
  );
}
