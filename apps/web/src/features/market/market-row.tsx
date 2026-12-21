"use client";

import type { Stock } from "@sarwatch/protocol";
import Link from "next/link";
import type { CSSProperties } from "react";
import {
  getChange,
  getChangePercent,
  isUp,
  useIsLive,
  useIsStale,
  useLivePrice,
} from "@/features/feed";
import { StarButton } from "@/features/watchlist";
import { formatChange, formatChangeAmount, formatPrice, formatSignedPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

export const ROW_HEIGHT = 60;

interface MarketRowProps {
  stock: Stock;
  /** Zero-based position in the full list (rows are virtualised, so the DOM order is partial). */
  index: number;
  count: number;
  style?: CSSProperties;
  /** Split view: the row selects instead of navigating, and shows three figure columns. */
  desk?: boolean;
  selected?: boolean;
  onSelect?: (symbol: string) => void;
}

/**
 * Desktop figure columns (handoff 5.2). Price keeps the designed 84px: measured in the browser
 * (Geist 15px, tabular figures), "$1,234.56" is 69px and even "$12,345.67" is 78px, so a
 * four-digit price with cents fits without widening (handoff 12).
 */
export const DESK_COLUMNS = {
  price: "w-[84px] @max-[460px]:w-auto",
  change: "w-[76px] @max-[460px]:w-auto",
  percent: "w-[72px] @max-[460px]:w-auto",
} as const;

export function MarketRow({
  stock,
  index,
  count,
  style,
  desk = false,
  selected = false,
  onSelect,
}: MarketRowProps) {
  const { symbol, name } = stock;
  const quote = useLivePrice(symbol);
  const live = useIsLive();
  const stale = useIsStale(quote?.lastUpdateAt);

  const change = quote ? getChange(quote.price, quote.prevClose) : 0;
  const changePercent = quote ? getChangePercent(quote.price, quote.prevClose) : 0;

  const identity = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "type-small flex size-10 shrink-0 items-center justify-center rounded-full",
          desk && selected ? "bg-bg" : "bg-fill",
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
  const sign = isUp(change) ? "text-up" : "text-down";
  const figures = desk ? (
    <span
      data-testid={`figures-${symbol}`}
      className={cn(
        "flex shrink-0 items-center gap-3 @max-[460px]:flex-col @max-[460px]:items-end @max-[460px]:gap-0",
        dim,
      )}
    >
      {quote ? (
        <>
          <span className={cn("type-body text-right text-ink tabular-nums", DESK_COLUMNS.price)}>
            {formatPrice(quote.price)}
          </span>
          <span className="flex items-center gap-3 @max-[460px]:gap-1">
            <span
              className={cn(
                "type-caption whitespace-nowrap text-right tabular-nums",
                DESK_COLUMNS.change,
                sign,
              )}
            >
              {formatChangeAmount(change)}
            </span>
            <span
              className={cn(
                "type-caption whitespace-nowrap text-right tabular-nums @max-[460px]:before:content-['('] @max-[460px]:after:content-[')']",
                DESK_COLUMNS.percent,
                sign,
              )}
            >
              {formatSignedPercent(changePercent)}
            </span>
          </span>
        </>
      ) : (
        <>
          <span
            aria-hidden="true"
            className="my-0.5 h-4 w-[84px] rounded-lg bg-fill @max-[460px]:w-16"
          />
          <span
            aria-hidden="true"
            className="my-0.5 h-3 w-[148px] rounded-lg bg-fill @max-[460px]:w-24"
          />
        </>
      )}
    </span>
  ) : (
    <span data-testid={`figures-${symbol}`} className={cn("flex shrink-0 flex-col items-end", dim)}>
      {quote ? (
        <>
          <span className="type-body text-ink tabular-nums">{formatPrice(quote.price)}</span>
          <span className={cn("type-caption tabular-nums", sign)}>
            {formatChange(change, changePercent)}
          </span>
        </>
      ) : (
        <>
          <span aria-hidden="true" className="my-0.5 h-4 w-16 rounded-lg bg-fill" />
          <span aria-hidden="true" className="my-0.5 h-3 w-24 rounded-lg bg-fill" />
        </>
      )}
    </span>
  );

  return (
    <li
      style={style}
      className={cn("flex items-center", desk && "rounded-xl px-3", desk && selected && "bg-fill")}
      data-index={index}
      aria-posinset={index + 1}
      aria-setsize={count}
    >
      {desk ? (
        <button
          type="button"
          aria-pressed={selected}
          onClick={() => onSelect?.(symbol)}
          className="flex h-full min-w-0 flex-1 items-center gap-3 rounded-lg text-left"
        >
          {identity}
          {figures}
        </button>
      ) : (
        <Link
          href={`/markets/${symbol}`}
          className="flex h-full min-w-0 flex-1 items-center gap-3 rounded-lg"
        >
          {identity}
          {figures}
        </Link>
      )}
      <StarButton symbol={symbol} />
    </li>
  );
}
