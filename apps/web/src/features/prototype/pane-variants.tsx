"use client";
// PROTOTYPE — throwaway. Layout variants for the desktop split view's right pane on /markets,
// switchable with `?variant=`. Question: how to keep the top movers in view without horizontal
// scrolling, and whether the stock detail should align with the list rows.
// A = current StockPane. B = movers first, detail aligned with the rows. C = movers as a sidebar.
// D = compact header with the movers strip directly under it.

import type { Stock } from "@sarwatch/protocol";
import { useMemo } from "react";
import {
  getChange,
  getChangePercent,
  isUp,
  useFeedContext,
  useIsLive,
  useLivePrice,
  useThrottledSortedSymbols,
} from "@/features/feed";
import { IndicesRow } from "@/features/market/indices-row";
import { selectMovers } from "@/features/market/select-movers";
import { StockDetail, StockHeader } from "@/features/stock";
import { formatChange, formatPrice, formatSignedPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface PaneProps {
  stock: Stock | undefined;
  symbols: readonly string[];
  onSelect: (symbol: string) => void;
  showMarketExtras?: boolean;
  live: boolean;
}

const PANE =
  "@container relative hidden min-h-0 min-w-0 max-w-210 flex-[1_0_300px] overflow-y-auto pb-6 desk:block";
const TITLE_ID = "pane-stock-title";

function useMovers(symbols: readonly string[], limit: number) {
  const { store } = useFeedContext();
  const ranked = useThrottledSortedSymbols(symbols, "abs");
  return useMemo(
    () => (ranked ? selectMovers(ranked, store.getState().quotes, limit) : []),
    [ranked, store, limit],
  );
}

const TONES = ["bg-coral text-on-panel", "bg-sky text-on-panel", "bg-fill text-ink"];

/** A compact mover: symbol + change% (and price when `showPrice`). Fits a grid cell, no scroll. */
function MoverChip({
  symbol,
  index,
  onSelect,
  layout,
}: {
  symbol: string;
  index: number;
  onSelect: () => void;
  layout: "tile" | "row";
}) {
  const quote = useLivePrice(symbol);
  const live = useIsLive();
  const tone = TONES[index % TONES.length];
  if (!quote) return <div className={cn("h-14 rounded-lg bg-fill", layout === "row" && "h-11")} />;
  const change = getChange(quote.price, quote.prevClose);
  const pct = getChangePercent(quote.price, quote.prevClose);
  const up = isUp(change);
  if (layout === "row") {
    return (
      <button
        type="button"
        onClick={onSelect}
        className={cn(
          "flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left",
          tone,
          !live && "opacity-50",
        )}
      >
        <span className="flex min-w-0 flex-col">
          <span className="font-display text-[13px] leading-4 font-bold">{symbol}</span>
          <span className="type-micro opacity-80">{formatPrice(quote.price)}</span>
        </span>
        <span
          className={cn(
            "type-micro rounded-sm bg-bg/90 px-1 py-0.5 font-semibold",
            up ? "text-up" : "text-down",
          )}
        >
          {up ? "▲" : "▼"} {formatSignedPercent(pct)}
        </span>
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex min-h-14 min-w-0 flex-col items-start justify-between gap-1 rounded-lg px-3 py-2 text-left",
        tone,
        !live && "opacity-50",
      )}
    >
      <span className="flex w-full items-baseline justify-between gap-2">
        <span className="font-display truncate text-[13px] leading-4 font-bold">{symbol}</span>
        <span className="type-micro opacity-80">{formatPrice(quote.price)}</span>
      </span>
      <span
        className={cn(
          "type-micro rounded-sm bg-bg/90 px-1 py-0.5 font-semibold",
          up ? "text-up" : "text-down",
        )}
      >
        {up ? "▲" : "▼"} {formatSignedPercent(pct)}
      </span>
    </button>
  );
}

function MoversGrid({
  symbols,
  onSelect,
  count = 5,
}: {
  symbols: readonly string[];
  onSelect: (s: string) => void;
  count?: number;
}) {
  const movers = useMovers(symbols, count);
  return (
    <section aria-labelledby="proto-movers">
      <h2 id="proto-movers" className="type-section-title">
        Top movers today
      </h2>
      <div
        className="mt-2 grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
      >
        {(movers.length ? movers : Array.from({ length: count }, (_, i) => `__${i}`)).map((s, i) =>
          s.startsWith("__") ? (
            <div key={s} className="h-14 rounded-lg bg-fill" />
          ) : (
            <MoverChip key={s} symbol={s} index={i} onSelect={() => onSelect(s)} layout="tile" />
          ),
        )}
      </div>
    </section>
  );
}

function MoversList({
  symbols,
  onSelect,
}: {
  symbols: readonly string[];
  onSelect: (s: string) => void;
}) {
  const movers = useMovers(symbols, 5);
  return (
    <section aria-labelledby="proto-movers-list">
      <h2 id="proto-movers-list" className="type-section-title">
        Top movers today
      </h2>
      <div className="mt-2 flex flex-col gap-1.5">
        {(movers.length ? movers : ["__0", "__1", "__2", "__3", "__4"]).map((s, i) =>
          s.startsWith("__") ? (
            <div key={s} className="h-11 rounded-lg bg-fill" />
          ) : (
            <MoverChip key={s} symbol={s} index={i} onSelect={() => onSelect(s)} layout="row" />
          ),
        )}
      </div>
    </section>
  );
}

/** Three indices on one line, no stacking: fits under the detail without height. */
function IndicesLine() {
  return (
    <div className="[&_h2]:type-section-title [&_ul]:mt-2 [&_ul]:flex [&_ul]:gap-6">
      <IndicesRow />
    </div>
  );
}

/** B: movers first (in a block as tall as the list's title/search/tabs), detail aligned with rows. */
export function PaneVariantB({
  stock,
  symbols,
  onSelect,
  showMarketExtras = true,
  live,
}: PaneProps) {
  return (
    <section aria-label="Selected stock" className={PANE}>
      {live && showMarketExtras && (
        <div className="flex min-h-[188px] flex-col justify-start">
          <MoversGrid symbols={symbols} onSelect={onSelect} />
        </div>
      )}
      {live && stock && (
        <div className={cn(showMarketExtras && "border-separator border-t pt-4")}>
          <StockHeader symbol={stock.symbol} name={stock.name} embed titleId={TITLE_ID} />
          <StockDetail key={stock.symbol} symbol={stock.symbol} name={stock.name} embed />
          {showMarketExtras && (
            <div className="mt-8">
              <IndicesLine />
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** C: detail on the left of the pane, movers as a vertical sidebar on the right. */
export function PaneVariantC({
  stock,
  symbols,
  onSelect,
  showMarketExtras = true,
  live,
}: PaneProps) {
  return (
    <section aria-label="Selected stock" className={PANE}>
      {live && (
        <div className="flex gap-6">
          <div className="min-w-0 flex-1">
            {stock && (
              <>
                <StockHeader symbol={stock.symbol} name={stock.name} embed titleId={TITLE_ID} />
                <StockDetail key={stock.symbol} symbol={stock.symbol} name={stock.name} embed />
              </>
            )}
          </div>
          {showMarketExtras && (
            <aside className="flex w-44 shrink-0 flex-col gap-8">
              <MoversList symbols={symbols} onSelect={onSelect} />
              <IndicesRow stacked />
            </aside>
          )}
        </div>
      )}
    </section>
  );
}

/** D: one-line header with the live price, movers strip right under it, then the chart. */
export function PaneVariantD({
  stock,
  symbols,
  onSelect,
  showMarketExtras = true,
  live,
}: PaneProps) {
  return (
    <section aria-label="Selected stock" className={PANE}>
      {live && stock && (
        <>
          <CompactHeader stock={stock} />
          {showMarketExtras && (
            <div className="mt-4">
              <MoversGrid symbols={symbols} onSelect={onSelect} />
            </div>
          )}
          {/* Hide the detail's own price/change block: the compact header shows them. */}
          <div className="mt-2 [&_[data-testid=change-line]]:hidden [&_[data-testid=price]]:hidden [&_[data-testid=price]+*]:hidden">
            <StockDetail key={stock.symbol} symbol={stock.symbol} name={stock.name} embed />
          </div>
          {showMarketExtras && (
            <div className="mt-8">
              <IndicesLine />
            </div>
          )}
        </>
      )}
    </section>
  );
}

function CompactHeader({ stock }: { stock: Stock }) {
  const quote = useLivePrice(stock.symbol);
  const change = quote ? getChange(quote.price, quote.prevClose) : 0;
  const pct = quote ? getChangePercent(quote.price, quote.prevClose) : 0;
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <StockHeader symbol={stock.symbol} name={stock.name} embed titleId={TITLE_ID} />
      </div>
      <div className="flex shrink-0 flex-col items-end">
        {quote ? (
          <>
            <span className="type-price text-[28px] leading-8 text-ink">
              {formatPrice(quote.price)}
            </span>
            <span
              className={cn("type-caption font-semibold", isUp(change) ? "text-up" : "text-down")}
            >
              {formatChange(change, pct)} <span className="text-mute">Today</span>
            </span>
          </>
        ) : (
          <span className="h-8 w-28 rounded-lg bg-fill" />
        )}
      </div>
    </div>
  );
}
