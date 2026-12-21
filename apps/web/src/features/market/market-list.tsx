"use client";

import type { Stock } from "@sarwatch/protocol";
import type { Range } from "@tanstack/react-virtual";
import {
  defaultRangeExtractor,
  useVirtualizer,
  useWindowVirtualizer,
} from "@tanstack/react-virtual";
import type { FocusEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useIsDesktop } from "@/lib/use-is-desktop";
import { DESK_COLUMNS, MarketRow, ROW_HEIGHT } from "./market-row";

/** Server render and first client render assume a viewport of about 15 rows (ADR-0005). */
const INITIAL_RECT = { width: 0, height: ROW_HEIGHT * 15 };

interface MarketListProps {
  stocks: Stock[];
  /** Desktop only: the selected Symbol and the selection handler. */
  selectedSymbol?: string;
  onSelect?: (symbol: string) => void;
}

/**
 * The focused row is always kept in the rendered range, so scrolling it out of view does not
 * unmount it and drop keyboard focus.
 */
function useFocusRetention() {
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const rangeExtractor = useCallback(
    (range: Range) => {
      const indexes = defaultRangeExtractor(range);
      if (focusedIndex === null || focusedIndex >= range.count || indexes.includes(focusedIndex)) {
        return indexes;
      }
      return [...indexes, focusedIndex].sort((a, b) => a - b);
    },
    [focusedIndex],
  );
  const handlers = {
    onFocus: (event: FocusEvent<HTMLUListElement>) => {
      const index = (event.target as HTMLElement).closest("li")?.dataset.index;
      if (index !== undefined) setFocusedIndex(Number(index));
    },
    onBlur: () => setFocusedIndex(null),
  };
  return { rangeExtractor, handlers };
}

/**
 * The same shell for both flavours, laid out by CSS: from `desk` the column header sits above a
 * scroll container inside the pinned left section: the rows scroll there while the page scrolls on its own. The server and the
 * hydrating render use the window virtualiser (first rows in the HTML); after hydration on a
 * desktop the list switches to the scroll-container virtualiser. JS chooses only that flavour.
 */
export function MarketList(props: MarketListProps) {
  const desk = useIsDesktop();
  return (
    <div className="desk:flex desk:min-h-0 desk:flex-1 desk:flex-col">
      <div
        aria-hidden="true"
        className="type-micro -mx-3 mt-2 hidden items-center gap-3 overflow-hidden px-3 py-1 text-mute [scrollbar-gutter:stable] desk:@min-[461px]:flex"
      >
        <span className="min-w-0 flex-1">Stock</span>
        <span className="flex shrink-0 items-center gap-3">
          <span className={`${DESK_COLUMNS.price} text-right`}>Price</span>
          <span className={`${DESK_COLUMNS.change} text-right`}>Change</span>
          <span className={`${DESK_COLUMNS.percent} text-right`}>Change %</span>
        </span>
        <span className="size-11 shrink-0" />
      </div>
      {desk ? <DeskList {...props} /> : <PhoneList stocks={props.stocks} />}
    </div>
  );
}

/** Both lists share this scroll container: inert on the phone, the scroller from `desk`. */
const SCROLLER =
  "desk:-mx-3 desk:min-h-0 desk:flex-1 desk:overflow-y-auto desk:[scrollbar-gutter:stable]";

/** Window-scrolled list: a tall container (count x 60px) with the visible rows positioned in it. */
function PhoneList({ stocks }: { stocks: Stock[] }) {
  const ref = useRef<HTMLUListElement>(null);
  const [scrollMargin, setScrollMargin] = useState(0);
  const { rangeExtractor, handlers } = useFocusRetention();

  // Content above the list (banner, search, movers) moves it down the page.
  useEffect(() => {
    const measure = () => {
      if (ref.current) setScrollMargin(ref.current.getBoundingClientRect().top + window.scrollY);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    return () => observer.disconnect();
  }, []);

  const virtualizer = useWindowVirtualizer({
    count: stocks.length,
    estimateSize: () => ROW_HEIGHT,
    overscan: 8,
    scrollMargin,
    initialRect: INITIAL_RECT,
    rangeExtractor,
    getItemKey: (index) => stocks[index]?.symbol ?? index,
  });

  return (
    <div className={SCROLLER}>
      <ul
        ref={ref}
        aria-label="Stocks"
        className="relative w-full list-none p-0"
        style={{ height: virtualizer.getTotalSize() }}
        {...handlers}
      >
        {virtualizer.getVirtualItems().map((item) => {
          const stock = stocks[item.index];
          if (!stock) return null;
          return (
            <MarketRow
              key={stock.symbol}
              stock={stock}
              index={item.index}
              count={stocks.length}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                height: ROW_HEIGHT,
                transform: `translateY(${item.start - virtualizer.options.scrollMargin}px)`,
              }}
            />
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Split-view list: the scroll element is the container itself (the header above it stays put).
 * Header and container are 24px wider than the pane (12px each side) so the selected row's fill
 * can extend 12px past the text; both reserve the same scrollbar gutter.
 */
function DeskList({ stocks, selectedSymbol, onSelect }: MarketListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const { rangeExtractor, handlers } = useFocusRetention();

  const virtualizer = useVirtualizer({
    count: stocks.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 8,
    initialRect: INITIAL_RECT,
    rangeExtractor,
    getItemKey: (index) => stocks[index]?.symbol ?? index,
  });

  return (
    <div ref={scrollRef} className={SCROLLER}>
      <ul
        aria-label="Stocks"
        className="relative w-full list-none p-0"
        style={{ height: virtualizer.getTotalSize() }}
        {...handlers}
      >
        {virtualizer.getVirtualItems().map((item) => {
          const stock = stocks[item.index];
          if (!stock) return null;
          return (
            <MarketRow
              key={stock.symbol}
              stock={stock}
              index={item.index}
              count={stocks.length}
              selectable
              selected={stock.symbol === selectedSymbol}
              onSelect={onSelect}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                height: ROW_HEIGHT,
                transform: `translateY(${item.start}px)`,
              }}
            />
          );
        })}
      </ul>
    </div>
  );
}
