"use client";

import { useWindowVirtualizer } from "@tanstack/react-virtual";
import type { Stock } from "@sarwatch/protocol";
import { useEffect, useRef, useState } from "react";
import { MarketRow, ROW_HEIGHT } from "./market-row";

/**
 * Virtualised list using the window scroller: the phone page scrolls as a whole, so the
 * list is a tall container (count x 60px) and only the visible rows are mounted.
 * Rows are keyed by Symbol so focus survives re-renders; a focused row that scrolls out
 * of range and back is re-mounted and loses focus.
 */
export function MarketList({ stocks }: { stocks: Stock[] }) {
  const ref = useRef<HTMLUListElement>(null);
  const [scrollMargin, setScrollMargin] = useState(0);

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

  const virtualizer = useWindowVirtualizer({
    count: stocks.length,
    estimateSize: () => ROW_HEIGHT,
    overscan: 8,
    scrollMargin,
    getItemKey: (index) => stocks[index]?.symbol ?? index,
  });

  return (
    <ul
      ref={ref}
      aria-label="Stocks"
      className="relative w-full list-none p-0"
      style={{ height: virtualizer.getTotalSize() }}
    >
      {virtualizer.getVirtualItems().map((item) => {
        const stock = stocks[item.index];
        if (!stock) return null;
        return (
          <MarketRow
            key={stock.symbol}
            stock={stock}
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
