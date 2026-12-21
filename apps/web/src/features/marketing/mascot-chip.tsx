"use client";

import { getChange, getChangePercent, getDirection, useLivePrice } from "@/features/feed";
import { DIRECTION_TEXT, directionGlyph } from "@/components/change-figure";
import { formatPrice, formatSignedPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * One of the mascot's two price chips: the live price and Change percent of a Symbol, formatted
 * like the ticker strip's chips (ADR-0005: no invented prices). The strip already subscribes to
 * these Symbols, so this adds no socket traffic. Until the first snapshot it shows a fixed-width
 * placeholder, so the chip does not change size when the price arrives. Decorative: the mascot
 * is `aria-hidden`.
 */
export function MascotChip({ symbol, className }: { symbol: string; className?: string }) {
  const quote = useLivePrice(symbol);
  const change = quote ? getChange(quote.price, quote.prevClose) : 0;
  const changePercent = quote ? getChangePercent(quote.price, quote.prevClose) : 0;
  return (
    <span
      data-testid={`mascot-chip-${symbol}`}
      className={cn(
        "type-caption inline-flex items-center gap-2 rounded-sm bg-bg px-3 py-1.5 text-ink tabular-nums",
        className,
      )}
    >
      <span className="type-small">{symbol}</span>
      {quote ? (
        <>
          <span>{formatPrice(quote.price)}</span>
          <span className={DIRECTION_TEXT[getDirection(change)]}>
            {directionGlyph(getDirection(change))} {formatSignedPercent(changePercent)}
          </span>
        </>
      ) : (
        <span className="h-3 w-28 rounded-lg bg-fill" />
      )}
    </span>
  );
}
