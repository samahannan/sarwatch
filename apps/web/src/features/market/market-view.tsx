"use client";

import type { Stock } from "@sarwatch/protocol";
import { SearchX } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { useThrottledSortedSymbols } from "@/features/feed";
import { IndicesRow } from "./indices-row";
import { MarketList } from "./market-list";
import { MoversRow } from "./movers-row";
import { SearchField } from "./search-field";
import type { SortKey } from "./sort";
import { filterStocks, parseSort, sortBySymbol } from "./sort";
import { SortMenu } from "./sort-menu";

export const SEARCH_DEBOUNCE_MS = 150;

/** The list area of /markets: search, indices, controls and the filtered, sorted list. */
export function MarketView({ stocks }: { stocks: Stock[] }) {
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

  const visible = useMemo(() => filterStocks(sorted, query), [sorted, query]);
  const searching = text.trim() !== "";

  return (
    <>
      <div className="mt-4">
        <SearchField value={text} onChange={setText} onClear={clear} />
      </div>
      {!searching && (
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
        <div className="mt-1">
          <MarketList stocks={visible} />
        </div>
      )}
    </>
  );
}
