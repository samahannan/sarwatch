"use client";

import type { Stock } from "@sarwatch/protocol";
import { StockDetail, StockHeader } from "@/features/stock";
import { IndicesRow } from "./indices-row";
import { MoversRow } from "./movers-row";

const TITLE_ID = "pane-stock-title";

/**
 * Split-view right pane (handoff 5.2): the selected Stock in embed mode, then Indices and Movers.
 * Indices and Movers belong to the whole Market, so they are hidden on the Watchlist tab
 * (handoff 5.1), where a Mover outside the Watchlist could not be selected anyway.
 */
export function StockPane({
  stock,
  symbols,
  onSelect,
  showMarketExtras = true,
}: {
  stock: Stock | undefined;
  /** Every Symbol in the Market: the Movers are ranked across all of them. */
  symbols: readonly string[];
  onSelect: (symbol: string) => void;
  /** False on the Watchlist tab: no Indices or Movers below the detail. */
  showMarketExtras?: boolean;
}) {
  return (
    <section
      aria-labelledby={stock ? TITLE_ID : undefined}
      aria-label={stock ? undefined : "Selected stock"}
      className="@container min-h-0 min-w-0 max-w-210 flex-[1_0_300px] overflow-y-auto pb-6"
    >
      {stock && (
        <>
          <StockHeader symbol={stock.symbol} name={stock.name} embed titleId={TITLE_ID} />
          {/* Keyed so Period and chart type reset when the selection changes. */}
          <StockDetail key={stock.symbol} symbol={stock.symbol} name={stock.name} embed />
        </>
      )}
      {showMarketExtras && (
        <div className="mt-8 flex flex-wrap gap-x-6 gap-y-6">
          <div className="w-66 shrink-0">
            <IndicesRow stacked />
          </div>
          <div className="min-w-0 flex-1">
            <MoversRow symbols={symbols} onSelect={onSelect} limit={3} compact />
          </div>
        </div>
      )}
    </section>
  );
}
