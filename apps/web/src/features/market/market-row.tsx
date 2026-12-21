"use client";

import type { Stock } from "@sarwatch/protocol";
import Link from "next/link";
import type { CSSProperties } from "react";
import { ChangeFigure, DIRECTION_TEXT } from "@/components/change-figure";
import {
  getChange,
  getChangePercent,
  getDirection,
  useIsLive,
  useIsStale,
  useLivePrice,
} from "@/features/feed";
import { StarButton } from "@/features/watchlist";
import { formatChangeAmount, formatPrice, formatSignedPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

export const ROW_HEIGHT = 60;

/**
 * Stacked rows (phone, narrow pane) read "▲ 2.15 (+1.16%)" (handoff 5.1); the column layout shows
 * the signed percent "+1.16%" without the brackets. Real characters, hidden by CSS from the column
 * breakpoint.
 */
const BRACKET = "desk:@min-[461px]:hidden";

interface MarketRowProps {
  stock: Stock;
  /** Zero-based position in the full list (rows are virtualised, so the DOM order is partial). */
  index: number;
  count: number;
  style?: CSSProperties;
  /**
   * Split view after hydration on a desktop: the row body is an `aria-pressed` button that
   * selects. Otherwise (the server HTML, phones) it is a link to the Stock page. The two share
   * every class, so the swap does not move anything.
   */
  selectable?: boolean;
  selected?: boolean;
  onSelect?: (symbol: string) => void;
}

/**
 * Desktop figure columns (handoff 5.2), applied only when the viewport is at least `desk` and the
 * left pane (a container) is wider than 460px; otherwise the figures stack as on the phone. Price keeps the designed 84px: measured in the browser
 * (Figtree 15px/500, tabular figures), "$1,234.56" is 72px and even "$12,345.67" is 81px, so a
 * four-digit price with cents fits without widening (handoff 12).
 */
export const DESK_COLUMNS = {
  price: "desk:@min-[461px]:w-[84px]",
  change: "desk:@min-[461px]:w-[76px]",
  percent: "desk:@min-[461px]:w-[72px]",
} as const;

export function MarketRow({
  stock,
  index,
  count,
  style,
  selectable = false,
  selected = false,
  onSelect,
}: MarketRowProps) {
  const { symbol, name } = stock;
  const quote = useLivePrice(symbol);
  const live = useIsLive();
  // Stale: no update for 30 s, or released (scrolled away) and not subscribed since.
  const stale = useIsStale(quote?.lastUpdateAt) || quote?.stale === true;

  const change = quote ? getChange(quote.price, quote.prevClose) : 0;
  const changePercent = quote ? getChangePercent(quote.price, quote.prevClose) : 0;

  const identity = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-full bg-fill text-[13px] leading-4 font-semibold tracking-[0.02em] text-ink",
          selected && "desk:bg-bg",
        )}
      >
        {symbol.slice(0, 2).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="type-body block truncate font-medium">{name}</span>
        <span className="type-caption block text-mute">{symbol}</span>
      </span>
    </>
  );

  const dim = (!live || stale) && "opacity-50";
  const direction = getDirection(change);
  // One markup for every layout: stacked by default (phone, narrow pane), three columns from
  // `desk` when the left pane is wider than 460px. Only CSS decides, so nothing swaps on hydration.
  const figures = (
    <span
      data-testid={`figures-${symbol}`}
      className={cn(
        "flex shrink-0 flex-col items-end desk:@min-[461px]:flex-row desk:@min-[461px]:items-center desk:@min-[461px]:gap-3",
        dim,
      )}
    >
      {quote ? (
        <>
          <span className={cn("type-body text-right text-ink tabular-nums", DESK_COLUMNS.price)}>
            {formatPrice(quote.price)}
          </span>
          <span className="flex items-center gap-1 desk:@min-[461px]:gap-3">
            <ChangeFigure
              direction={direction}
              className={cn("type-caption whitespace-nowrap text-right", DESK_COLUMNS.change)}
            >
              {formatChangeAmount(change)}
            </ChangeFigure>
            <span
              className={cn(
                "type-caption whitespace-nowrap text-right tabular-nums",
                DESK_COLUMNS.percent,
                DIRECTION_TEXT[direction],
              )}
            >
              <span className={BRACKET}>(</span>
              {formatSignedPercent(changePercent)}
              <span className={BRACKET}>)</span>
            </span>
          </span>
        </>
      ) : (
        <>
          <span
            aria-hidden="true"
            className="my-0.5 h-4 w-16 rounded-lg bg-fill desk:@min-[461px]:w-[84px]"
          />
          <span
            aria-hidden="true"
            className="my-0.5 h-3 w-24 rounded-lg bg-fill desk:@min-[461px]:w-[148px]"
          />
        </>
      )}
    </span>
  );

  const bodyClass = "flex h-full min-w-0 flex-1 items-center gap-3 rounded-lg text-left";
  return (
    <li
      style={style}
      className={cn("flex items-center desk:rounded-xl desk:px-3", selected && "desk:bg-fill")}
      data-index={index}
      aria-posinset={index + 1}
      aria-setsize={count}
    >
      {selectable ? (
        <button
          type="button"
          aria-pressed={selected}
          onClick={() => onSelect?.(symbol)}
          className={bodyClass}
        >
          {identity}
          {figures}
        </button>
      ) : (
        <Link href={`/markets/${symbol}`} className={bodyClass}>
          {identity}
          {figures}
        </Link>
      )}
      <StarButton symbol={symbol} />
    </li>
  );
}
