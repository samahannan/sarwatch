import type { Candle } from "@sarwatch/protocol";

/** A Candle prepared for the chart: `range` is [low, high], the span the Bar occupies. */
export interface CandlePoint extends Candle {
  range: [number, number];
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
 * Candles for the chart: the live price becomes the last Candle's close and extends its high or
 * low. The window keeps only the last `count` Candles.
 */
export function buildCandleSeries(
  candles: readonly Candle[],
  livePrice: number | undefined,
  count: number,
): CandlePoint[] {
  const windowed = candles.slice(-count).map((c) => ({ ...c }));
  const last = windowed.at(-1);
  if (last && livePrice !== undefined) {
    last.close = livePrice;
    last.high = Math.max(last.high, livePrice);
    last.low = Math.min(last.low, livePrice);
  }
  return windowed.map((c) => ({ ...c, range: [c.low, c.high] }));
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
