"use client";

import Link from "next/link";
import { getChange, getChangePercent, isUp, useIsLive, useLivePrice } from "@/features/feed";
import { formatPercent, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Sparkline } from "./sparkline";

const TILE =
  "relative flex w-32 shrink-0 snap-start flex-col items-start gap-1 rounded-xl bg-fill p-3 text-left";
const DIM = "opacity-50";

/**
 * A Mover: a link to the Stock's detail, or a button when `onSelect` is given (split view).
 * The accessible name comes from the visible text (symbol, price, change) plus screen-reader-only
 * "up"/"down" and "today", so it contains the visible label as WCAG 2.5.3 requires (an
 * `aria-label` that rephrased the figures failed axe's label-content-name-mismatch).
 */
export function MoverTile({ symbol, onSelect }: { symbol: string; onSelect?: () => void }) {
  const quote = useLivePrice(symbol);
  const live = useIsLive();
  if (!quote) return <MoverTileSkeleton />;

  const change = getChange(quote.price, quote.prevClose);
  const pct = formatPercent(Math.abs(getChangePercent(quote.price, quote.prevClose)));
  const up = isUp(change);
  const price = formatPrice(quote.price);

  const content = (
    <>
      <span className="type-small font-medium text-ink">{symbol}</span>{" "}
      <Sparkline symbol={symbol} up={up} />
      <span data-testid={`mover-figures-${symbol}`} className="flex flex-col">
        <span className="type-caption text-mute tabular-nums">{price}</span>{" "}
        <span className={cn("type-caption tabular-nums", up ? "text-up" : "text-down")}>
          <span aria-hidden="true">{up ? "▲" : "▼"}</span>{" "}
          <span className="sr-only">{up ? "up" : "down"}</span> {pct}{" "}
          <span className="sr-only">today</span>
        </span>
      </span>
    </>
  );

  return onSelect ? (
    <button type="button" onClick={onSelect} className={cn(TILE, !live && DIM)}>
      {content}
    </button>
  ) : (
    <Link href={`/markets/${symbol}`} className={cn(TILE, !live && DIM)}>
      {content}
    </Link>
  );
}

export function MoverTileSkeleton() {
  return (
    <div aria-hidden="true" className={TILE}>
      <span className="my-0.5 h-4 w-12 rounded-lg bg-line/40" />
      <span className="h-[18px] w-10 rounded-sm bg-line/40" />
      <span className="my-0.5 h-3 w-16 rounded-lg bg-line/40" />
      <span className="my-0.5 h-3 w-14 rounded-lg bg-line/40" />
    </div>
  );
}
