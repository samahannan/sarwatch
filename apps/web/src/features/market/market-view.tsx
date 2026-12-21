"use client";

import type { Stock } from "@sarwatch/protocol";
import { useAuth, useClerk } from "@clerk/nextjs";
import { SearchX, Star, TriangleAlert } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { useThrottledSortedSymbols } from "@/features/feed";
import { useWatchlist } from "@/features/watchlist";
import { useIsDesktop } from "@/lib/use-is-desktop";
import { IndicesRow } from "./indices-row";
import { MarketList } from "./market-list";
import type { MarketTab } from "./market-tabs";
import { MarketTabs } from "./market-tabs";
import { MoversRow } from "./movers-row";
import { SearchField } from "./search-field";
import type { SortKey } from "./sort";
import { filterStocks, parseSort, sortBySymbol } from "./sort";
import { SortMenu } from "./sort-menu";
import { StockPane } from "./stock-pane";
import { WatchlistSkeleton } from "./watchlist-skeleton";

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
  const tab: MarketTab = searchParams.get("tab") === "watchlist" ? "watchlist" : "all";
  const { isSignedIn } = useAuth();
  const { openSignIn } = useClerk();
  const watchlist = useWatchlist();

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

  const chooseTab = (next: MarketTab) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "all") params.delete("tab");
    else params.set("tab", next);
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

  // Starred Symbols that are not in the Market are dropped from the list and the count.
  const starred = useMemo(() => new Set(watchlist.data ?? []), [watchlist.data]);
  const inTab = useMemo(
    () => (tab === "watchlist" ? sorted.filter((s) => starred.has(s.symbol)) : sorted),
    [tab, sorted, starred],
  );
  const watchlistCount = useMemo(
    () => bySymbol.filter((s) => starred.has(s.symbol)).length,
    [bySymbol, starred],
  );
  const showCount = !!isSignedIn && !!watchlist.data && !watchlist.isError;

  const visible = useMemo(() => filterStocks(inTab, query), [inTab, query]);
  const searching = text.trim() !== "";

  // On the Watchlist tab the pane only shows starred Stocks.
  const selected =
    inTab.find((s) => s.symbol === symbolParam?.toUpperCase()) ?? visible[0] ?? undefined;

  const watchlistState =
    tab !== "watchlist"
      ? null
      : isSignedIn === false
        ? "signed-out"
        : !isSignedIn || (watchlist.isPending && !watchlist.isError)
          ? "loading"
          : !watchlist.data
            ? "error"
            : inTab.length === 0
              ? "empty"
              : null;

  return (
    <div className="desk:mx-auto desk:flex desk:min-h-0 desk:w-full desk:max-w-352 desk:flex-1 desk:gap-12">
      <div className="desk:flex desk:min-h-0 desk:w-130 desk:shrink-0 desk:flex-col">
        {header}
        <div className="mt-4">
          <SearchField value={text} onChange={setText} onClear={clear} />
        </div>
        {!searching && !desk && tab === "all" && (
          <>
            <IndicesRow />
            <MoversRow symbols={symbols} />
          </>
        )}
        <div className="mt-4 flex items-center justify-between">
          <MarketTabs
            value={tab}
            onChange={chooseTab}
            watchlistCount={showCount ? watchlistCount : undefined}
          />
          <SortMenu value={sort} onChange={chooseSort} />
        </div>
        {watchlistState === "signed-out" ? (
          <EmptyState
            icon={Star}
            title="Sign in to see your watchlist"
            body="Star stocks to keep them here."
            action={{ label: "Sign in", onClick: () => openSignIn() }}
            variant="primary"
            titleAs="h2"
          />
        ) : watchlistState === "loading" ? (
          <WatchlistSkeleton />
        ) : watchlistState === "error" ? (
          <EmptyState
            icon={TriangleAlert}
            title="Couldn't load your watchlist"
            body="Check your connection and try again."
            action={{ label: "Try again", onClick: () => void watchlist.refetch() }}
            titleAs="h2"
          />
        ) : watchlistState === "empty" ? (
          <EmptyState
            icon={Star}
            title="Nothing starred yet"
            body="Tap the star on any stock to add it here."
            action={{ label: "Browse all stocks", onClick: () => chooseTab("all") }}
            titleAs="h2"
          />
        ) : visible.length === 0 ? (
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
