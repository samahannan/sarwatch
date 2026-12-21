"use client";

import type { Stock } from "@sarwatch/protocol";
import { DIRECTION_TEXT, directionGlyph } from "@/components/change-figure";
import {
  getChange,
  getChangePercent,
  getDirection,
  useIsLive,
  useLivePrice,
} from "@/features/feed";
import { formatPrice, formatSignedPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

function Chip({ symbol }: { symbol: string }) {
  const quote = useLivePrice(symbol);
  const live = useIsLive();
  const change = quote ? getChange(quote.price, quote.prevClose) : 0;
  const changePercent = quote ? getChangePercent(quote.price, quote.prevClose) : 0;
  return (
    <li
      data-testid={`ticker-${symbol}`}
      className={cn("type-caption flex shrink-0 items-center gap-2 pr-8", !live && "opacity-50")}
    >
      <span className="type-small font-bold">{symbol}</span>
      {quote ? (
        <>
          <span>{formatPrice(quote.price)}</span>
          <span className={DIRECTION_TEXT[getDirection(change)]}>
            {directionGlyph(getDirection(change))} {formatSignedPercent(changePercent)}
          </span>
        </>
      ) : (
        <span className="h-3 w-20 rounded-lg bg-bg" />
      )}
    </li>
  );
}

/**
 * Full-width `fill` band of every Stock's Symbol, price and Change percent (handoff 7 and 9). The
 * track holds the list twice and slides left by half its width over 70 s, so the loop is seamless.
 * Decorative, so hidden from assistive technology; the app's own list is the accessible version.
 */
export function TickerStrip({ stocks }: { stocks: Stock[] }) {
  const copies = [0, 1];
  return (
    <div aria-hidden="true" data-testid="ticker-strip" className="overflow-hidden bg-fill py-4">
      <div data-testid="ticker-track" className="ticker-track flex w-max">
        {copies.map((copyIndex) => (
          <ul key={copyIndex} className="flex shrink-0">
            {stocks.map((stock) => (
              <Chip key={stock.symbol} symbol={stock.symbol} />
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}
