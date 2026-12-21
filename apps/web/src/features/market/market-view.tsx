"use client";

import type { Stock } from "@sarwatch/protocol";
import { SearchX } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { useThrottledSortedSymbols } from "@/features/feed";
import { useIsDesktop } from "@/lib/use-is-desktop";
import { IndicesRow } from "./indices-row";
import { MarketList } from "./market-list";
import { MoversRow } from "./movers-row";
import { SearchField } from "./search-field";
import type { SortKey } from "./sort";
import { filterStocks, parseSort, sortBySymbol } from "./sort";
import { SortMenu } from "./sort-menu";
import { StockPane } from "./stock-pane";

export const SEARCH_DEBOUNCE_MS = 150;

/**
 * The /markets body. Phone: search, indices, movers, controls and the list in one column. From
 * 720px: a split view fixed to the viewport, the list on the left and the selected Stock on the
 * right (handoff 5.2). `header` is the server-rendered title row and banner, shown above the search.
 */
export function MarketView({ stocks, header }: { stocks: Stock[]; header?: ReactNode }) {
  const desk = useIsDesktop();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  // The URL is the source of truth, so back/forward and later navigations apply.
  const sort = parseSort(searchParams.get("sort"));

  // The input is instant; the list follows after a short pause in typing.
  useEffect(() => {
    const id = setTimeout(() => setQuery(text), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [text]);

  const clear = () => {
    setText("");
    setQuery("");
  };

  const chooseSort = (next: SortKey) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "symbol") params.delete("sort");
    else params.set("sort", next);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const bySymbol = useMemo(() => sortBySymbol(stocks), [stocks]);
  const symbols = useMemo(() => bySymbol.map((s) => s.symbol), [bySymbol]);
  const ranked = useThrottledSortedSymbols(
    symbols,
    sort === "gainers" ? "desc" : sort === "losers" ? "asc" : null,
  );

  const sorted = useMemo(() => {
    if (!ranked) return bySymbol;
    const bySym = new Map(bySymbol.map((s) => [s.symbol, s]));
    return ranked.flatMap((symbol) => bySym.get(symbol) ?? []);
  }, [bySymbol, ranked]);

  // The selection lives in the URL so it survives reload and back/forward. A Symbol that is not in
  // the Market falls back to the first row of the current order. A real Stock that the search
  // filtered out stays selected, so typing does not swap the pane under the user.
  const symbolParam = searchParams.get("symbol");

  const select = (symbol: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("symbol", symbol);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const visible = useMemo(() => filterStocks(sorted, query), [sorted, query]);
  const searching = text.trim() !== "";

  const selected =
    bySymbol.find((s) => s.symbol === symbolParam?.toUpperCase()) ?? visible[0] ?? undefined;

  return (
    <div className="desk:mx-auto desk:flex desk:min-h-0 desk:w-full desk:max-w-352 desk:flex-1 desk:gap-12">
      <div className="desk:flex desk:min-h-0 desk:w-130 desk:shrink-0 desk:flex-col">
        {header}
        <div className="mt-4">
          <SearchField value={text} onChange={setText} onClear={clear} />
        </div>
        {!searching && !desk && (
          <>
            <IndicesRow />
            {/* The Watchlist tab (ticket #17) hides this row too. */}
            <MoversRow symbols={symbols} />
          </>
        )}
        <div className="mt-4 flex items-center justify-between">
          <div role="tablist" aria-label="Stocks" className="flex">
            <button
              type="button"
              role="tab"
              aria-selected="true"
              className="flex min-h-11 items-center"
            >
              <span className="type-small inline-flex h-9 items-center rounded-full bg-fill px-4 text-ink">
                All
              </span>
            </button>
          </div>
          <SortMenu value={sort} onChange={chooseSort} />
        </div>
        {visible.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title={`No match for “${query.trim()}”`}
            body="Try a different symbol or company name."
            action={{ label: "Clear search", onClick: clear }}
            titleAs="h2"
          />
        ) : (
          <div className="mt-1 desk:flex desk:min-h-0 desk:flex-1 desk:flex-col">
            <MarketList stocks={visible} selectedSymbol={selected?.symbol} onSelect={select} />
          </div>
        )}
      </div>
      {desk && <StockPane stock={selected} symbols={symbols} onSelect={select} />}
    </div>
  );
}
