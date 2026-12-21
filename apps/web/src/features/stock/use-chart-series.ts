import type { Candle, Period } from "@sarwatch/protocol";
import { PERIOD_CONFIG } from "@sarwatch/protocol";
import { useMemo } from "react";
import { type Direction, getChangePercent, getDirection, type Quote } from "@/features/feed";

export interface SeriesPoint {
  /** Unix ms: the instant of the price (a Candle's close sits at the end of its bucket, or now). */
  ts: number;
  price: number;
}

export interface PeriodChange {
  change: number;
  changePercent: number;
  sign: Direction;
}

export interface ChartSeries {
  /** Line chart points: one per Candle close, led by the first Candle's open. */
  points: SeriesPoint[];
  /** Candles with the live price applied (and a new bucket once the clock passes the last one). */
  candles: Candle[];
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
 * Merges Candles (request/response state) with the live Tick (stream state), ADR-0004: the one
 * place where they meet.
 *
 * The live price updates the last bucket (close, and high or low when it breaks them); once its
 * time reaches the end of that bucket, a new bucket opens at the last close. Line points sit at the
 * instant of their price: a bucket's close at `min(bucket end, now)`, preceded by the first
 * Candle's open at its start (on 1D, the Previous Close at 00:00).
 * Change: 1D is price minus Previous Close; other Periods are price minus the first Candle's close.
 */
export function buildChartSeries(
  candles: readonly Candle[],
  period: Period,
  live: Pick<Quote, "price" | "ts" | "prevClose"> | undefined,
  now: number = live?.ts ?? Date.now(),
): ChartSeries {
  const bucketMs = PERIOD_CONFIG[period].resolution * 60_000;
  const merged = candles.map((c) => ({ ...c }));
  const last = merged.at(-1);
  if (live && last) {
    if (live.ts >= last.ts + bucketMs) {
      merged.push({
        ts: Math.floor(live.ts / bucketMs) * bucketMs,
        open: last.close,
        high: live.price,
        low: live.price,
        close: live.price,
      });
    } else {
      last.close = live.price;
      last.high = Math.max(last.high, live.price);
      last.low = Math.min(last.low, live.price);
    }
  }

  const first = merged[0];
  const points: SeriesPoint[] = first ? [{ ts: first.ts, price: first.open }] : [];
  for (const c of merged) {
    points.push({ ts: Math.max(c.ts, Math.min(c.ts + bucketMs, now)), price: c.close });
  }

  const price = live?.price ?? last?.close;
  const baseline = period === "1D" ? live?.prevClose : candles[0]?.close;
  let change: PeriodChange | null = null;
  if (price !== undefined && baseline !== undefined) {
    const diff = price - baseline;
    change = {
      change: diff,
      changePercent: getChangePercent(price, baseline),
      sign: getDirection(diff),
    };
  }
  return { points, candles: merged, change };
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
  const word = change.sign === "flat" ? "unchanged" : change.sign;
  return `${base}: ${word}${change.sign === "flat" ? "" : ` ${pct}%`}${suffix}`;
}
