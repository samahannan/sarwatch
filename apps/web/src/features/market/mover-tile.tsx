"use client";

import Link from "next/link";
import { ChangeFigure } from "@/components/change-figure";
import {
  getChange,
  getChangePercent,
  getDirection,
  useIsLive,
  useLivePrice,
  useQuoteIsStale,
} from "@/features/feed";
import { formatPercent, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Sparkline } from "./sparkline";

const TILE =
  "relative flex w-32 shrink-0 snap-start flex-col items-start gap-2 rounded-lg p-3 text-left";
/** Tiles cycle coral, sky, fill (Martistel boards); the dark text colour follows the surface. */
const TONES = [
  { surface: "bg-coral", text: "text-on-panel" },
  { surface: "bg-sky", text: "text-on-panel" },
  { surface: "bg-fill", text: "text-ink" },
] as const;
const toneAt = (index: number) => TONES[index % TONES.length] ?? TONES[0];
const ROW =
  "flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left";
const DIM = "opacity-50";

/**
 * A Mover: a link to the Stock's detail, or a button when `onSelect` is given (split view).
 * The accessible name comes from the visible text (symbol, price, change) plus screen-reader-only
 * "up"/"down"/"unchanged" and "today", so it contains the visible label as WCAG 2.5.3 requires (an
 * `aria-label` that rephrased the figures failed axe's label-content-name-mismatch).
 */
export function MoverTile({
  symbol,
  onSelect,
  index = 0,
  layout = "tile",
}: {
  symbol: string;
  onSelect?: () => void;
  /** Position in the row; picks the tile colour. */
  index?: number;
  /** `row`: the split-view pane's compact full-width row (no sparkline); `tile`: the phone tile. */
  layout?: "tile" | "row";
}) {
  const quote = useLivePrice(symbol);
  const connected = useIsLive();
  const stale = useQuoteIsStale(symbol);
  const live = connected && !stale;
  if (!quote) return <MoverTileSkeleton layout={layout} />;
  const tone = toneAt(index);

  const change = getChange(quote.price, quote.prevClose);
  const pct = formatPercent(Math.abs(getChangePercent(quote.price, quote.prevClose)));
  const direction = getDirection(change);
  const price = formatPrice(quote.price);

  const pill = (
    <span className="type-caption rounded-sm bg-bg/90 px-1 font-semibold whitespace-nowrap tabular-nums">
      <ChangeFigure direction={direction}>{pct}</ChangeFigure>{" "}
      <span className="sr-only">today</span>
    </span>
  );

  const content =
    layout === "row" ? (
      <>
        <span className="flex min-w-0 flex-col">
          <span className={cn("type-caption font-display font-bold", tone.text)}>{symbol}</span>{" "}
          <span className={cn("type-micro tabular-nums", tone.text)}>{price}</span>
        </span>{" "}
        {pill}
      </>
    ) : (
      <>
        <span className="flex w-full items-center justify-between gap-1.5">
          <span className={cn("type-small font-display font-bold", tone.text)}>{symbol}</span>{" "}
          <Sparkline symbol={symbol} direction={direction} className={tone.text} />
        </span>{" "}
        <span data-testid={`mover-figures-${symbol}`} className="flex flex-col items-start gap-0.5">
          <span className={cn("type-caption tabular-nums", tone.text)}>{price}</span> {pill}
        </span>
      </>
    );

  const box = layout === "row" ? ROW : TILE;
  return onSelect ? (
    <button type="button" onClick={onSelect} className={cn(box, tone.surface, !live && DIM)}>
      {content}
    </button>
  ) : (
    <Link href={`/markets/${symbol}`} className={cn(box, tone.surface, !live && DIM)}>
      {content}
    </Link>
  );
}

export function MoverTileSkeleton({ layout = "tile" }: { layout?: "tile" | "row" }) {
  if (layout === "row")
    return <div aria-hidden="true" className="h-11 w-full rounded-lg bg-fill" />;
  return (
    <div aria-hidden="true" className={cn(TILE, "bg-fill")}>
      <span className="my-0.5 h-4 w-12 rounded-sm bg-line/40" />
      <span className="h-[18px] w-10 rounded-sm bg-line/40" />
      <span className="my-0.5 h-3 w-16 rounded-sm bg-line/40" />
      <span className="my-0.5 h-3 w-14 rounded-sm bg-line/40" />
    </div>
  );
}
