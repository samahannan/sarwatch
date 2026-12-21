"use client";

import type { Stock } from "@sarwatch/protocol";
import { StockDetail, StockHeader } from "@/features/stock";
import { IndicesRow } from "./indices-row";
import { MoversRow } from "./movers-row";

const TITLE_ID = "pane-stock-title";

/**
 * Split-view right pane (handoff 5.2): the selected Stock in embed mode with a sidebar of Movers and Indices.
 * Indices and Movers belong to the whole Market, so they are hidden on the Watchlist tab
 * (handoff 5.1), where a Mover outside the Watchlist could not be selected anyway.
 */
export function StockPane({
  stock,
  symbols,
  onSelect,
  showMarketExtras = true,
  live,
}: {
  stock: Stock | undefined;
  /** Every Symbol in the Market: the Movers are ranked across all of them. */
  symbols: readonly string[];
  onSelect: (symbol: string) => void;
  /** False on the Watchlist tab: no sidebar of Indices and Movers. */
  showMarketExtras?: boolean;
  /** True on a desktop: mounts the live content. Phones never subscribe or fetch for the pane. */
  live: boolean;
}) {
  return (
    <section
      aria-labelledby={live && stock ? TITLE_ID : undefined}
      aria-label={live && stock ? undefined : "Selected stock"}
      className="@container relative hidden min-w-0 max-w-210 flex-[1_0_300px] pt-4 pb-6 desk:block"
    >
      <div className="flex flex-col gap-8 @min-[560px]:flex-row @min-[560px]:gap-6">
        <div className="min-w-0 flex-1">
          {!live && <PaneSkeleton sidebar={showMarketExtras} />}
          {live && stock && (
            <>
              <StockHeader symbol={stock.symbol} name={stock.name} embed titleId={TITLE_ID} />
              {/* Keyed so Period and chart type reset when the selection changes. */}
              <StockDetail key={stock.symbol} symbol={stock.symbol} name={stock.name} embed />
            </>
          )}
        </div>
        {live && showMarketExtras && (
          // Beside the detail from 560px of pane width; below that, under it, as columns that stack when narrow.
          <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] items-start gap-6 @min-[560px]:flex @min-[560px]:w-44 @min-[560px]:shrink-0 @min-[560px]:flex-col @min-[560px]:gap-8">
            <MoversRow symbols={symbols} onSelect={onSelect} orientation="vertical" compact />
            <IndicesRow stacked />
          </div>
        )}
      </div>
    </section>
  );
}

/** Fixed-size placeholders for the server HTML, so the pane is laid out before it has content. */
function PaneSkeleton({ sidebar }: { sidebar: boolean }) {
  return (
    <div aria-hidden="true" data-testid="pane-skeleton">
      <div className="flex gap-6">
        <div className="min-w-0 flex-1">
          <div className="h-8 w-56 rounded-lg bg-fill" />
          <div className="mt-4 h-12 w-44 rounded-lg bg-fill" />
          <div className="mt-6 h-64 w-full rounded-xl bg-fill" />
        </div>
        {sidebar && (
          <div className="hidden h-64 w-44 shrink-0 rounded-lg bg-fill @min-[560px]:block" />
        )}
      </div>
    </div>
  );
}
