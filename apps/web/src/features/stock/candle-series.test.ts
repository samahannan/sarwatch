import { describe, expect, it } from "vitest";
import {
  aggregateCandles,
  candleColor,
  candleCount,
  candleDirection,
  candleGroupMs,
  candleGeometry,
  toCandlePoints,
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

const MIN = 60_000;
const DAY = 86_400_000;

/** A synthetic walk: `n` Candles on a `resolutionMs` grid from `start`, each opening at the last close. */
function series(n: number, resolutionMs: number, start = 0) {
  const out = [];
  let price = 100;
  for (let i = 0; i < n; i++) {
    const open = price;
    price += Math.sin(i * 1.7) * 2;
    out.push({
      ts: start + i * resolutionMs,
      open,
      high: Math.max(open, price) + 0.5,
      low: Math.min(open, price) - 0.5,
      close: price,
    });
  }
  return out;
}

describe("candleGroupMs", () => {
  it("sizes 1D for a whole Trading Day: 30 min on desktop, 60 on phone", () => {
    expect(candleGroupMs("1D", true)).toBe(30 * MIN);
    expect(candleGroupMs("1D", false)).toBe(60 * MIN);
  });
  it("groups k buckets so the whole Period gives about the target count", () => {
    // 1W: 168 hourly buckets / 48 -> 4; / 28 -> 6.
    expect(candleGroupMs("1W", true)).toBe(4 * 60 * MIN);
    expect(candleGroupMs("1W", false)).toBe(6 * 60 * MIN);
    // 5Y: 260 weekly buckets / 48 -> 6; / 28 -> 10.
    expect(candleGroupMs("5Y", true)).toBe(6 * 7 * DAY);
    expect(candleGroupMs("5Y", false)).toBe(10 * 7 * DAY);
  });
});

describe("aggregateCandles", () => {
  const five = 5 * MIN;

  it("turns a full Trading Day of 5-minute Candles into 48 (desktop) or 24 (phone)", () => {
    const day = series(288, five, 3 * DAY);
    expect(
      aggregateCandles(day, { resolutionMs: five, groupMs: candleGroupMs("1D", true) }),
    ).toHaveLength(48);
    expect(
      aggregateCandles(day, { resolutionMs: five, groupMs: candleGroupMs("1D", false) }),
    ).toHaveLength(24);
  });

  it("takes first open, last close, max high and min low, at the group start", () => {
    const day = series(288, five, 3 * DAY);
    const [g0, g1] = aggregateCandles(day, { resolutionMs: five, groupMs: 30 * MIN });
    const first = day.slice(0, 6);
    expect(g0).toEqual({
      ts: 3 * DAY,
      open: first[0]?.open,
      close: first[5]?.close,
      high: Math.max(...first.map((c) => c.high)),
      low: Math.min(...first.map((c) => c.low)),
    });
    expect(g1?.ts).toBe(3 * DAY + 30 * MIN);
    expect(g1?.open).toBe(day[6]?.open);
  });

  it("keeps OHLC invariants and chains open to the previous close", () => {
    const out = aggregateCandles(series(260, 7 * DAY), {
      resolutionMs: 7 * DAY,
      groupMs: candleGroupMs("5Y", true),
    });
    out.forEach((c, i) => {
      expect(c.high).toBeGreaterThanOrEqual(Math.max(c.open, c.close));
      expect(c.low).toBeLessThanOrEqual(Math.min(c.open, c.close));
      const prev = out[i - 1];
      if (prev) expect(c.open).toBe(prev.close);
    });
  });

  it("a 5Y series still spans first to last timestamp", () => {
    const start = 100 * 7 * DAY + 4 * DAY; // a Monday
    const weeks = series(261, 7 * DAY, start);
    const groupMs = candleGroupMs("5Y", true);
    const out = aggregateCandles(weeks, { resolutionMs: 7 * DAY, groupMs });
    expect(out.length).toBeGreaterThanOrEqual(43);
    expect(out.length).toBeLessThanOrEqual(46);
    expect(out[0]?.ts).toBeLessThanOrEqual(start);
    expect(out[0]?.ts).toBeGreaterThan(start - groupMs);
    const lastTs = weeks.at(-1)?.ts ?? 0;
    expect(out.at(-1)?.ts).toBeLessThanOrEqual(lastTs);
    expect((out.at(-1)?.ts ?? 0) + groupMs).toBeGreaterThan(lastTs);
  });

  it("leaves earlier groups unchanged when one more Candle is appended", () => {
    const all = series(289, five, 3 * DAY);
    const opts = { resolutionMs: five, groupMs: 30 * MIN };
    const before = aggregateCandles(all.slice(0, 100), opts);
    const after = aggregateCandles(all.slice(0, 101), opts);
    expect(after.slice(0, -1)).toEqual(before.slice(0, -1));
    expect(after).toHaveLength(before.length); // index 100 joins the group of 96..101
    // Index 102 starts a new group; the groups before it keep their values.
    const grown = aggregateCandles(all.slice(0, 103), opts);
    expect(grown).toHaveLength(before.length + 1);
    expect(grown.slice(0, -2)).toEqual(before.slice(0, -1));
  });

  it("does not mutate its input and passes through when the group is no larger than a bucket", () => {
    const input = series(3, five);
    const copy = structuredClone(input);
    expect(aggregateCandles(input, { resolutionMs: five, groupMs: five })).toEqual(copy);
    aggregateCandles(input, { resolutionMs: five, groupMs: 30 * MIN });
    expect(input).toEqual(copy);
  });
});

describe("toCandlePoints", () => {
  it("adds the [low, high] range and the x position at the centre of the span", () => {
    const [p] = toCandlePoints([c(11, 13, 10, 12, 1000)], 600);
    expect(p).toMatchObject({ range: [10, 13], mid: 1300, ts: 1000 });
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
