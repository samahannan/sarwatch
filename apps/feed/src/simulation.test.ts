import { describe, expect, it } from "vitest";
import { MARKET } from "./market-data.js";
import { DAY_MS, dayStats, prevClose, priceAt, tradingDayStart } from "./simulation.js";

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
