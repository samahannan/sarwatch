import { describe, expect, it } from "vitest";
import { MARKET } from "./market-data.js";
import {
  bucketStart,
  CandleCache,
  candlesBetween,
  DAY_MS,
  dayStats,
  prevClose,
  priceAt,
  tradingDayStart,
} from "./simulation.js";

const T = Date.UTC(2026, 5, 15, 13, 37, 12, 345);

describe("priceAt", () => {
  it("is deterministic for the same inputs", () => {
    expect(priceAt("s", "AAPL", T)).toBe(priceAt("s", "AAPL", T));
  });

  it("differs between seeds and between symbols", () => {
    expect(priceAt("a", "AAPL", T)).not.toBe(priceAt("b", "AAPL", T));
    expect(priceAt("a", "AAPL", T)).not.toBe(priceAt("a", "MSFT", T));
  });

  it("returns positive prices rounded to the cent, near the base price", () => {
    for (const { symbol, basePrice } of MARKET) {
      const p = priceAt("s", symbol, T);
      expect(p).toBeGreaterThan(basePrice * 0.3);
      expect(p).toBeLessThan(basePrice * 3);
      expect(Math.round(p * 100)).toBeCloseTo(p * 100, 6);
    }
  });

  it("moves smoothly second to second", () => {
    const a = priceAt("s", "AAPL", T);
    const b = priceAt("s", "AAPL", T + 1000);
    expect(Math.abs(b - a) / a).toBeLessThan(0.01);
  });

  it("throws for a Symbol outside the Market", () => {
    expect(() => priceAt("s", "ZZZZZ", T)).toThrow();
  });
});

describe("Trading Day", () => {
  it("starts at 00:00 UTC", () => {
    expect(tradingDayStart(T)).toBe(Date.UTC(2026, 5, 15));
    expect(tradingDayStart(Date.UTC(2026, 5, 15))).toBe(Date.UTC(2026, 5, 15));
    expect(tradingDayStart(Date.UTC(2026, 5, 15) - 1)).toBe(Date.UTC(2026, 5, 14));
    expect(tradingDayStart(Date.UTC(2026, 5, 15) + DAY_MS - 1)).toBe(Date.UTC(2026, 5, 15));
  });

  it("prevClose is the price at the day boundary and constant through the day", () => {
    const start = Date.UTC(2026, 5, 15);
    expect(prevClose("s", "AAPL", T)).toBe(priceAt("s", "AAPL", start));
    expect(prevClose("s", "AAPL", start + DAY_MS - 1)).toBe(prevClose("s", "AAPL", start));
    expect(prevClose("s", "AAPL", start + DAY_MS)).toBe(priceAt("s", "AAPL", start + DAY_MS));
  });
});

describe("dayStats", () => {
  it("has open equal to prevClose and high/low bracketing open and price", () => {
    const s = dayStats("s", "NVDA", T);
    expect(s.open).toBe(prevClose("s", "NVDA", T));
    expect(s.prevClose).toBe(s.open);
    expect(s.price).toBe(priceAt("s", "NVDA", T));
    expect(s.high).toBeGreaterThanOrEqual(Math.max(s.open, s.price));
    expect(s.low).toBeLessThanOrEqual(Math.min(s.open, s.price));
  });

  it("at the boundary collapses to the open", () => {
    const start = Date.UTC(2026, 5, 15);
    const s = dayStats("s", "AAPL", start);
    expect([s.high, s.low, s.price]).toEqual([s.open, s.open, s.open]);
  });

  it("gives the same answer for a time whether or not later times were computed first", () => {
    const early = dayStats("memo", "AAPL", T);
    dayStats("memo", "AAPL", T + 3 * 3600_000);
    expect(dayStats("memo", "AAPL", T)).toEqual(early);
  });

  it("computes stats for the whole Market just before midnight within a generous budget", () => {
    const t0 = performance.now();
    for (const { symbol } of MARKET) dayStats("budget", symbol, Date.UTC(2026, 5, 15, 23, 59));
    expect(performance.now() - t0).toBeLessThan(5000);
  });
});

describe("candle memoisation", () => {
  const NOW = Date.UTC(2026, 5, 15, 12, 0, 0);
  const range = [NOW - 3 * 3_600_000, NOW] as const;

  it("computes closed buckets once and returns identical Candles", () => {
    const cache = new CandleCache();
    const first = candlesBetween("m", "AAPL", ...range, 5, NOW, cache);
    expect(cache.misses).toBe(first.length);
    expect(cache.hits).toBe(0);
    const second = candlesBetween("m", "AAPL", ...range, 5, NOW, cache);
    expect(second).toEqual(first);
    expect(cache.hits).toBe(first.length);
    expect(cache.misses).toBe(first.length);
    expect(candlesBetween("m", "AAPL", ...range, 5, NOW)).toEqual(first);
  });

  it("never caches the open bucket", () => {
    const cache = new CandleCache();
    const now = NOW + 90_000; // 1.5 minutes into a 5-minute bucket
    const open = candlesBetween("m", "AAPL", NOW, now, 5, now, cache);
    expect(open).toHaveLength(1);
    expect(cache.size).toBe(0);
    const later = NOW + 4 * 60_000;
    expect(candlesBetween("m", "AAPL", NOW, later, 5, later, cache)[0]?.close).toBe(
      priceAt("m", "AAPL", later),
    );
  });

  it("keys on seed, Symbol and resolution", () => {
    const cache = new CandleCache();
    const a = candlesBetween("m", "AAPL", ...range, 5, NOW, cache);
    expect(candlesBetween("n", "AAPL", ...range, 5, NOW, cache)).not.toEqual(a);
    expect(candlesBetween("m", "MSFT", ...range, 5, NOW, cache)).not.toEqual(a);
    expect(cache.hits).toBe(0);
  });

  it("does not collide across resolutions at the same bucket ts", () => {
    const cache = new CandleCache();
    const ts = Date.UTC(2026, 5, 15, 10, 0, 0); // a bucket start for both 5 and 60 minutes
    const five = candlesBetween("m", "AAPL", ts, ts + 3_600_000, 5, NOW, cache);
    const sixty = candlesBetween("m", "AAPL", ts, ts + 3_600_000, 60, NOW, cache);
    expect(five).toHaveLength(12);
    expect(sixty).toHaveLength(1);
    expect(sixty[0]).toEqual(candlesBetween("m", "AAPL", ts, ts + 3_600_000, 60, NOW)[0]);
    expect(five[0]).toEqual(candlesBetween("m", "AAPL", ts, ts + 3_600_000, 5, NOW)[0]);
  });

  it("bucketStart puts weekly buckets on Monday", () => {
    expect(new Date(bucketStart(NOW, 10_080)).getUTCDay()).toBe(1);
    expect(bucketStart(NOW, 5) % 300_000).toBe(0);
  });

  it("is bounded and evicts the least recently used entry", () => {
    const cache = new CandleCache(3);
    const candle = { ts: 0, open: 1, high: 1, low: 1, close: 1 };
    for (const key of ["a", "b", "c"]) cache.set(key, candle);
    cache.get("a"); // a is now most recent; b is the oldest
    cache.set("d", candle);
    expect(cache.size).toBe(3);
    expect(cache.get("b")).toBeUndefined();
    expect(cache.get("a")).toBeDefined();
    expect(cache.get("c")).toBeDefined();
    expect(cache.get("d")).toBeDefined();
  });
});
