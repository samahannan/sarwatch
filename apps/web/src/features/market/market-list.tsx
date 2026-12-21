"use client";

import type { Stock } from "@sarwatch/protocol";
import type { Range } from "@tanstack/react-virtual";
import { defaultRangeExtractor, useWindowVirtualizer } from "@tanstack/react-virtual";
import type { FocusEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { MarketRow, ROW_HEIGHT } from "./market-row";

/** Server render and first client render assume a viewport of about 15 rows (ADR-0005). */
const INITIAL_RECT = { width: 0, height: ROW_HEIGHT * 15 };

/**
 * Virtualised list using the window scroller: the phone page scrolls as a whole, so the
 * list is a tall container (count x 60px) and only the visible rows are mounted.
 * The focused row is always kept in the rendered range, so scrolling it out of view
 * does not unmount it and drop keyboard focus.
 */
export function MarketList({ stocks }: { stocks: Stock[] }) {
  const ref = useRef<HTMLUListElement>(null);
  const [scrollMargin, setScrollMargin] = useState(0);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);

  // Content above the list (banner, later search and movers) moves it down the page.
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

  const virtualizer = useWindowVirtualizer({
    count: stocks.length,
    estimateSize: () => ROW_HEIGHT,
    overscan: 8,
    scrollMargin,
    initialRect: INITIAL_RECT,
    rangeExtractor,
    getItemKey: (index) => stocks[index]?.symbol ?? index,
  });

  const onFocus = (event: FocusEvent<HTMLUListElement>) => {
    const row = (event.target as HTMLElement).closest("li");
    const index = row?.dataset.index;
    if (index !== undefined) setFocusedIndex(Number(index));
  };

  return (
    <ul
      ref={ref}
      aria-label="Stocks"
      className="relative w-full list-none p-0"
      style={{ height: virtualizer.getTotalSize() }}
      onFocus={onFocus}
      onBlur={() => setFocusedIndex(null)}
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
  );
}
