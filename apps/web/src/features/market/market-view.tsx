"use client";

import type { Stock } from "@sarwatch/protocol";
import { SearchX, Star, TriangleAlert } from "lucide-react";
import { type ReadonlyURLSearchParams, usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { useAppAuth } from "@/features/auth";
import { useThrottledSortedSymbols } from "@/features/feed";
import { useWatchlist } from "@/features/watchlist";
import { useIsDesktop } from "@/lib/use-is-desktop";
import { MarketList } from "./market-list";
import type { MarketTab } from "./market-tabs";
import { MarketTabs, TABPANEL_ID, tabId } from "./market-tabs";
import { MoversRow } from "./movers-row";
import { SearchField } from "./search-field";
import type { SortKey } from "./sort";
import { filterStocks, parseSort, sortBySymbol } from "./sort";
import { SortMenu } from "./sort-menu";
import { StockPane } from "./stock-pane";
import { WatchlistSkeleton } from "./watchlist-skeleton";

export const SEARCH_DEBOUNCE_MS = 150;

/**
 * The /markets body. Phone: search, movers, controls and the list in one column. From
 * 720px: a split view, the list pinned on the left and the selected Stock on the right while the
 * page scrolls (handoff 5.2). Both shells are in the server HTML and CSS picks one at `desk`; JS
 * (`useIsDesktop`) only decides the list's virtualiser and whether the pane's live content mounts.
 * `header` is the server-rendered title row and banner, shown above the search.
 */
export function MarketView(props: MarketViewProps) {
  // Reading the URL's query makes a static page bail out to the client at the nearest Suspense
  // boundary. The fallback is the same view for an empty query (the default: All tab, A to Z), so
  // the static HTML is the full Market list and the first client render replaces it in place.
  return (
    <Suspense fallback={<MarketViewBody {...props} searchParams={NO_PARAMS} />}>
      <MarketViewWithUrl {...props} />
    </Suspense>
  );
}

const NO_PARAMS = new URLSearchParams();

interface MarketViewProps {
  stocks: Stock[];
  header?: ReactNode;
}

function MarketViewWithUrl(props: MarketViewProps) {
  return <MarketViewBody {...props} searchParams={useSearchParams()} />;
}

function MarketViewBody({
  stocks,
  header,
  searchParams,
}: MarketViewProps & { searchParams: ReadonlyURLSearchParams | URLSearchParams }) {
  const desk = useIsDesktop();
  const pathname = usePathname();

  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  // The URL is the source of truth, so back/forward and later navigations apply.
  const sort = parseSort(searchParams.get("sort"));
  const tab: MarketTab = searchParams.get("tab") === "watchlist" ? "watchlist" : "all";
  const { isSignedIn, openSignIn } = useAppAuth();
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

  // URL changes go through the History API: Next syncs both calls into `useSearchParams`, and no
  // RSC request is made for a page that only changes its query.
  const writeUrl = (params: URLSearchParams, mode: "push" | "replace") => {
    const qs = params.toString();
    const url = qs ? `${pathname}?${qs}` : pathname;
    if (mode === "push") window.history.pushState(null, "", url);
    else window.history.replaceState(null, "", url);
  };

  const chooseSort = (next: SortKey) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "symbol") params.delete("sort");
    else params.set("sort", next);
    writeUrl(params, "replace");
  };

  const chooseTab = (next: MarketTab) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "all") params.delete("tab");
    else params.set("tab", next);
    writeUrl(params, "replace");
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

  // A row or tile pick is a history entry, so Back returns to the previous Stock.
  const select = (symbol: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("symbol", symbol);
    writeUrl(params, "push");
  };

  // Starred Symbols that are not in the Market are dropped from the list and the count.
  // Never filter by a list while signed out, whatever the cache still holds.
  const watchlistData = isSignedIn ? watchlist.data : undefined;
  const starred = useMemo(() => new Set(watchlistData ?? []), [watchlistData]);
  const inTab = useMemo(
    () => (tab === "watchlist" ? sorted.filter((s) => starred.has(s.symbol)) : sorted),
    [tab, sorted, starred],
  );
  const watchlistCount = useMemo(
    () => bySymbol.filter((s) => starred.has(s.symbol)).length,
    [bySymbol, starred],
  );
  const showCount = !!isSignedIn && !!watchlistData && !watchlist.isError;

  const visible = useMemo(() => filterStocks(inTab, query), [inTab, query]);
  const searching = text.trim() !== "";

  // On the Watchlist tab the pane only shows starred Stocks.
  const fromParam = inTab.find((s) => s.symbol === symbolParam?.toUpperCase());

  // Without a valid ?symbol the first row is the selection, but under a live gainers/losers sort
  // the first row changes every few seconds. So wait for the order to exist, then write that
  // Symbol to the URL once (replace); from then on the URL holds the selection. The ref allows one
  // write per (tab, sort); it is cleared whenever a valid Symbol is in the URL.
  const orderReady = sort === "gainers" || sort === "losers" ? ranked !== null : true;
  const implicit = desk && !fromParam && orderReady ? visible[0] : undefined;
  const selected = fromParam ?? implicit;
  const wroteFor = useRef<string | null>(null);
  const implicitSymbol = implicit?.symbol;
  const hasValidParam = !!fromParam;
  useEffect(() => {
    if (hasValidParam) {
      wroteFor.current = null;
      return;
    }
    const scope = `${tab}|${sort}`;
    if (!implicitSymbol || wroteFor.current === scope) return;
    wroteFor.current = scope;
    const params = new URLSearchParams(searchParams.toString());
    params.set("symbol", implicitSymbol);
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
  }, [hasValidParam, implicitSymbol, tab, sort, pathname, searchParams]);

  const watchlistState =
    tab !== "watchlist"
      ? null
      : isSignedIn === false
        ? "signed-out"
        : !isSignedIn || (watchlist.isPending && !watchlist.isError)
          ? "loading"
          : !watchlistData
            ? "error"
            : inTab.length === 0
              ? "empty"
              : null;

  return (
    <div className="desk:mx-auto desk:flex desk:w-full desk:max-w-352 desk:flex-1 desk:items-start desk:gap-12">
      {/* The left pane is a CSS container: its rows adapt to the pane's width, not the viewport's.
          Pinned below the app bar at the viewport's remaining height while the page scrolls; its
          row list is the scroller. */}
      <div className="@container desk:sticky desk:top-(--app-bar-h) desk:flex desk:h-[calc(100dvh-var(--app-bar-h)-var(--footer-h))] desk:min-h-0 desk:min-w-0 desk:flex-[0_1_520px] desk:flex-col desk:pt-4">
        {header}
        <div className="mt-4">
          <SearchField value={text} onChange={setText} onClear={clear} />
        </div>
        {/* The pane carries these from `desk`; here CSS hides them and JS does not mount the live
            movers a second time. */}
        {!searching && !desk && tab === "all" && (
          <div className="desk:hidden">
            <MoversRow symbols={symbols} />
          </div>
        )}
        <div className="mt-4 flex items-center justify-between">
          <MarketTabs
            value={tab}
            onChange={chooseTab}
            watchlistCount={showCount ? watchlistCount : undefined}
          />
          <SortMenu value={sort} onChange={chooseSort} />
        </div>
        <div
          role="tabpanel"
          id={TABPANEL_ID}
          aria-labelledby={tabId(tab)}
          className="desk:flex desk:min-h-0 desk:flex-1 desk:flex-col"
        >
          {watchlistState === "signed-out" ? (
            <EmptyState
              icon={Star}
              title="Sign in to see your watchlist"
              body="Your starred stocks are saved to your account."
              action={{ label: "Sign in", onClick: openSignIn }}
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
              body="Star any stock in the list to add it here."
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
      </div>
      <StockPane
        stock={selected}
        symbols={symbols}
        onSelect={select}
        showMarketExtras={tab === "all"}
        live={desk}
      />
    </div>
  );
}
