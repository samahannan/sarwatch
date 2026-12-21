import type { Candle, Period } from "@sarwatch/protocol";
import { PERIOD_CONFIG } from "@sarwatch/protocol";

const MINUTE_MS = 60_000;

/** A Candle prepared for the chart: `range` is [low, high], the span the Bar occupies. */
export interface CandlePoint extends Candle {
  range: [number, number];
  /** x position (unix ms): the centre of the Candle's time span. */
  mid: number;
}

export type ChartType = "line" | "candles";

/** Candles visible across the chart (handoff 6.2): about 28 on phone, 48 on desktop. */
export const CANDLE_COUNT = { phone: 28, desktop: 48 } as const;

export function candleCount(desktop: boolean): number {
  return desktop ? CANDLE_COUNT.desktop : CANDLE_COUNT.phone;
}

/** "up" when the Candle closed at or above its open (ties are up). */
export function candleDirection(c: Pick<Candle, "open" | "close">): "up" | "down" {
  return c.close >= c.open ? "up" : "down";
}

/** CSS colour for a Candle: the `up` or `down` token. */
export function candleColor(c: Pick<Candle, "open" | "close">): string {
  return `var(--${candleDirection(c)})`;
}

/**
 * Group size for a Period, so the whole Period yields about `candleCount` Candles. 1D is sized
 * for a full Trading Day (the chart's x-domain is the whole day, with empty space after now):
 * 30 minutes on desktop, 60 on phone. Other Periods group `k = ceil(n / target)` buckets, with
 * `n` the Period's full bucket count, so the grid does not change as Candles arrive.
 */
export function candleGroupMs(period: Period, desktop: boolean): number {
  const { resolution, spanMs } = PERIOD_CONFIG[period];
  const resolutionMs = resolution * MINUTE_MS;
  if (period === "1D") return (desktop ? 30 : 60) * MINUTE_MS;
  const k = Math.ceil(spanMs / resolutionMs / candleCount(desktop));
  return Math.max(1, k) * resolutionMs;
}

/**
 * Merges Candles onto a fixed grid: the group of a Candle is `floor(ts / groupMs)`. Per group,
 * `ts` is the group start, `open` the first open, `close` the last close, `high` the maximum and
 * `low` the minimum. Candles must be in time order. Appending a Candle never changes earlier
 * groups, only the group it falls in (or adds a new one).
 */
export function aggregateCandles(
  candles: readonly Candle[],
  { resolutionMs, groupMs }: { resolutionMs: number; groupMs: number },
): Candle[] {
  if (groupMs <= resolutionMs) return candles.map((c) => ({ ...c }));
  const out: Candle[] = [];
  let key = Number.NaN;
  for (const c of candles) {
    const k = Math.floor(c.ts / groupMs);
    const current = out.at(-1);
    if (current && k === key) {
      current.high = Math.max(current.high, c.high);
      current.low = Math.min(current.low, c.low);
      current.close = c.close;
    } else {
      key = k;
      out.push({ ts: k * groupMs, open: c.open, high: c.high, low: c.low, close: c.close });
    }
  }
  return out;
}

/** Candles prepared for the chart. `mid` is the x position: the middle of the group's span. */
export function toCandlePoints(candles: readonly Candle[], groupMs: number): CandlePoint[] {
  return candles.map((c) => ({ ...c, range: [c.low, c.high], mid: c.ts + groupMs / 2 }));
}

export interface CandleGeometry {
  wickX: number;
  wickTop: number;
  wickBottom: number;
  bodyX: number;
  bodyY: number;
  bodyWidth: number;
  bodyHeight: number;
}

/**
 * Pixel geometry for one Candle. `box` is the Bar's rectangle for [low, high]: its top is the
 * high and its bottom the low. The body is the open-close span inside it, at least 1px tall so a
 * flat Candle stays visible.
 */
export function candleGeometry(
  box: { x: number; y: number; width: number; height: number },
  c: Pick<Candle, "open" | "high" | "low" | "close">,
): CandleGeometry {
  const top = Math.min(box.y, box.y + box.height);
  const height = Math.abs(box.height);
  const span = c.high - c.low;
  const at = (v: number) => (span > 0 ? top + ((c.high - v) / span) * height : top);
  const bodyTop = at(Math.max(c.open, c.close));
  const bodyBottom = at(Math.min(c.open, c.close));
  const bodyWidth = Math.max(1, box.width * 0.7);
  const wickX = box.x + box.width / 2;
  return {
    wickX,
    wickTop: top,
    wickBottom: top + height,
    bodyX: wickX - bodyWidth / 2,
    bodyY: bodyTop,
    bodyWidth,
    bodyHeight: Math.max(1, bodyBottom - bodyTop),
  };
}
