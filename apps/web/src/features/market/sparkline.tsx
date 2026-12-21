"use client";

import { useCandles } from "@/features/stock";
import { cn } from "@/lib/utils";
import { downsample, toPolylinePoints } from "./sparkline-points";

const WIDTH = 40;
const HEIGHT = 18;

/** Today's 1D Candles (shared cache with the detail page) as a tiny line; decorative. */
export function Sparkline({
  symbol,
  up,
  className,
}: {
  symbol: string;
  up: boolean;
  /** Overrides the up/down stroke colour (the coloured Mover tiles use a dark stroke). */
  className?: string;
}) {
  const { data, isPending } = useCandles(symbol, "1D");
  const slot = "h-[18px] w-10 shrink-0";

  if (isPending) return <span aria-hidden="true" className={cn(slot, "rounded-sm bg-line/40")} />;
  const points = data
    ? toPolylinePoints(downsample(data.candles.map((c) => c.close)), WIDTH, HEIGHT)
    : "";
  // On error (or too little data) the slot stays so the tile does not change size.
  if (!points) return <span aria-hidden="true" className={slot} />;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={WIDTH}
      height={HEIGHT}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className={cn(slot, className ?? (up ? "text-up" : "text-down"))}
    >
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
