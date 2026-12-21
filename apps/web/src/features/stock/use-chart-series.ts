import type { Candle, Period } from "@sarwatch/protocol";
import { useMemo } from "react";
import { getChangePercent } from "@/features/feed/derive";
import type { Quote } from "@/features/feed/store";

export interface SeriesPoint {
  /** Unix ms. A Candle's point sits at its bucket start. */
  ts: number;
  price: number;
}

export interface PeriodChange {
  change: number;
  changePercent: number;
  sign: "up" | "down";
}

export interface ChartSeries {
  points: SeriesPoint[];
  /** Change over the Period; null while it cannot be known (no live price or no Candles). */
  change: PeriodChange | null;
}

export const PERIOD_LABELS: Record<Period, string> = {
  "1D": "Today",
  "1W": "Past week",
  "1M": "Past month",
  "1Y": "Past year",
  "5Y": "Past 5 years",
};

/**
 * Merges Candles (request/response state) with the live Tick (stream state), ADR-0004.
 * Each Candle contributes its close at its bucket start; the live price then updates the last
 * point (when its time is not after it) or extends the line to now.
 * Change: 1D is price minus Previous Close; other Periods are price minus the first Candle's close.
 */
export function buildChartSeries(
  candles: readonly Candle[],
  period: Period,
  live: Pick<Quote, "price" | "ts" | "prevClose"> | undefined,
): ChartSeries {
  const points: SeriesPoint[] = candles.map((c) => ({ ts: c.ts, price: c.close }));
  const last = points.at(-1);
  if (live && last) {
    if (live.ts > last.ts) points.push({ ts: live.ts, price: live.price });
    else points[points.length - 1] = { ts: last.ts, price: live.price };
  }

  const price = live?.price ?? last?.price;
  const baseline = period === "1D" ? live?.prevClose : candles[0]?.close;
  let change: PeriodChange | null = null;
  if (price !== undefined && baseline !== undefined) {
    const diff = price - baseline;
    change = {
      change: diff,
      changePercent: getChangePercent(price, baseline),
      sign: diff >= 0 ? "up" : "down",
    };
  }
  return { points, change };
}

export function useChartSeries(
  candles: readonly Candle[] | undefined,
  period: Period,
  live: Quote | undefined,
): ChartSeries {
  const price = live?.price;
  const ts = live?.ts;
  const prevClose = live?.prevClose;
  return useMemo(
    () =>
      buildChartSeries(
        candles ?? [],
        period,
        price === undefined || ts === undefined || prevClose === undefined
          ? undefined
          : { price, ts, prevClose },
      ),
    [candles, period, price, ts, prevClose],
  );
}

/** "Apple Inc. share price, today: down 0.74%" */
export function chartLabel(
  name: string,
  period: Period,
  change: PeriodChange | null,
  chartType: "line" | "candles" = "line",
): string {
  const base = `${name} share price, ${PERIOD_LABELS[period].toLowerCase()}`;
  const suffix = chartType === "candles" ? ", candlestick chart" : "";
  if (!change) return base + suffix;
  const pct = Math.abs(change.changePercent).toFixed(2);
  return `${base}: ${change.sign === "up" ? "up" : "down"} ${pct}%${suffix}`;
}
