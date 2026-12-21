import { describe, expect, it } from "vitest";
import {
  buildCandleSeries,
  candleColor,
  candleCount,
  candleDirection,
  candleGeometry,
} from "./candle-series";

const c = (open: number, high: number, low: number, close: number, ts = 0) => ({
  ts,
  open,
  high,
  low,
  close,
});

describe("candle direction", () => {
  it("is up when close is at or above open, down otherwise", () => {
    expect(candleDirection(c(10, 12, 9, 11))).toBe("up");
    expect(candleDirection(c(10, 12, 9, 10))).toBe("up");
    expect(candleDirection(c(10, 12, 9, 9.5))).toBe("down");
    expect(candleColor(c(10, 12, 9, 11))).toBe("var(--up)");
    expect(candleColor(c(10, 12, 9, 9.5))).toBe("var(--down)");
  });
});

describe("candleCount", () => {
  it("targets 28 on phone and 48 on desktop", () => {
    expect(candleCount(false)).toBe(28);
    expect(candleCount(true)).toBe(48);
  });
});

describe("buildCandleSeries", () => {
  const many = Array.from({ length: 100 }, (_, i) => c(i, i + 1, i - 1, i, i));

  it("keeps the last N candles", () => {
    const out = buildCandleSeries(many, undefined, 28);
    expect(out).toHaveLength(28);
    expect(out[0]?.ts).toBe(72);
    expect(out.at(-1)?.ts).toBe(99);
    expect(out[0]?.range).toEqual([71, 73]);
  });

  it("returns everything when there are fewer than N", () => {
    expect(buildCandleSeries([c(1, 2, 0, 1)], undefined, 28)).toHaveLength(1);
  });

  it("applies the live price to the last candle's close and extends high/low", () => {
    const base = [c(10, 12, 9, 11, 1), c(11, 13, 10, 12, 2)];
    const up = buildCandleSeries(base, 14, 28).at(-1);
    expect(up).toMatchObject({ close: 14, high: 14, low: 10, range: [10, 14] });
    const down = buildCandleSeries(base, 8, 28).at(-1);
    expect(down).toMatchObject({ close: 8, high: 13, low: 8 });
    const inside = buildCandleSeries(base, 11.5, 28).at(-1);
    expect(inside).toMatchObject({ close: 11.5, high: 13, low: 10 });
    expect(base[1]?.close).toBe(12); // input untouched
  });
});

describe("candleGeometry", () => {
  it("places the body between open and close inside the high-low box", () => {
    const g = candleGeometry({ x: 100, y: 10, width: 10, height: 100 }, c(11, 20, 10, 18));
    expect(g.wickX).toBe(105);
    expect(g.wickTop).toBe(10);
    expect(g.wickBottom).toBe(110);
    expect(g.bodyY).toBeCloseTo(30); // close 18 is 2/10 down from high
    expect(g.bodyHeight).toBeCloseTo(70); // to open 11
  });

  it("keeps a flat candle visible", () => {
    const g = candleGeometry({ x: 0, y: 5, width: 4, height: 0 }, c(10, 10, 10, 10));
    expect(g.bodyHeight).toBe(1);
  });
});
