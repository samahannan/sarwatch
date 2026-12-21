import { describe, expect, expectTypeOf, it } from "vitest";
import {
  type CandlesQuery,
  CandlesQuerySchema,
  PERIOD_CONFIG,
  PERIODS,
  PeriodSchema,
  parseClientMessage,
  parseServerMessage,
  periodRange,
  type Resolution,
  StocksResponseSchema,
  SymbolSchema,
} from "./index";

describe("SymbolSchema", () => {
  it("accepts 1-5 uppercase letters only", () => {
    for (const ok of ["A", "AAPL", "GOOGL"]) expect(SymbolSchema.safeParse(ok).success).toBe(true);
    for (const bad of ["", "aapl", "TOOLONG", "BRK.B", "A1"]) {
      expect(SymbolSchema.safeParse(bad).success).toBe(false);
    }
  });
});

describe("parseClientMessage", () => {
  it("accepts subscribe and unsubscribe", () => {
    expect(parseClientMessage({ type: "subscribe", symbol: "AAPL" }).success).toBe(true);
    expect(parseClientMessage({ type: "unsubscribe", symbol: "MSFT" }).success).toBe(true);
    expect(parseClientMessage({ type: "pong" }).success).toBe(true);
  });

  it("rejects bad symbols, unknown types and non-objects", () => {
    expect(parseClientMessage({ type: "subscribe", symbol: "aapl" }).success).toBe(false);
    expect(parseClientMessage({ type: "subscribe" }).success).toBe(false);
    expect(parseClientMessage({ type: "nope", symbol: "AAPL" }).success).toBe(false);
    expect(parseClientMessage("subscribe").success).toBe(false);
    expect(parseClientMessage(null).success).toBe(false);
  });
});

describe("parseServerMessage", () => {
  it("accepts every server message", () => {
    const messages = [
      { type: "snapshot", symbol: "AAPL", price: 1, ts: 2, open: 1, high: 2, low: 1, prevClose: 1 },
      { type: "tick", symbol: "AAPL", price: 1.5, ts: 3 },
      { type: "error", code: "unknown_symbol", message: "no", symbol: "ZZZZ" },
      { type: "error", code: "invalid_message", message: "bad" },
      { type: "ping" },
      { type: "pong" },
    ];
    for (const m of messages) expect(parseServerMessage(m).success).toBe(true);
  });

  it("rejects malformed messages", () => {
    expect(parseServerMessage({ type: "tick", symbol: "AAPL", price: "1", ts: 3 }).success).toBe(
      false,
    );
    expect(parseServerMessage({ type: "snapshot", symbol: "AAPL", price: 1, ts: 2 }).success).toBe(
      false,
    );
    expect(parseServerMessage({ type: "bogus" }).success).toBe(false);
  });
});

describe("StocksResponseSchema and PeriodSchema", () => {
  it("validate their shapes", () => {
    expect(
      StocksResponseSchema.safeParse({ stocks: [{ symbol: "AAPL", name: "Apple Inc." }] }).success,
    ).toBe(true);
    expect(StocksResponseSchema.safeParse({ stocks: [{ symbol: "AAPL" }] }).success).toBe(false);
    expect(PeriodSchema.safeParse("5Y").success).toBe(true);
    expect(PeriodSchema.safeParse("2Y").success).toBe(false);
  });
});

describe("periodRange", () => {
  const now = Date.UTC(2026, 5, 15, 12, 34, 56);
  it("1D starts at the Trading Day start with 5-minute Candles", () => {
    expect(periodRange("1D", now)).toEqual({
      from: Date.UTC(2026, 5, 15),
      to: now,
      resolution: 5,
    });
  });
  it("other Periods reach back by their span at their resolution", () => {
    const day = 86_400_000;
    const spans = { "1W": 7, "1M": 30, "1Y": 365, "5Y": 1825 } as const;
    const res = { "1W": 60, "1M": 240, "1Y": 1440, "5Y": 10080 } as const;
    for (const p of ["1W", "1M", "1Y", "5Y"] as const) {
      expect(periodRange(p, now)).toEqual({
        from: now - spans[p] * day,
        to: now,
        resolution: res[p],
      });
    }
    expect(PERIODS.map((p) => PERIOD_CONFIG[p].resolution)).toEqual([5, 60, 240, 1440, 10080]);
  });
});

describe("CandlesQuerySchema", () => {
  it("types the parsed resolution as the Resolution union, with no cast", () => {
    expectTypeOf<CandlesQuery["resolution"]>().toEqualTypeOf<Resolution>();
  });

  const base = { symbol: "AAPL", from: "0", to: "1000" };
  it("accepts minutes and Finnhub letter codes", () => {
    expect(CandlesQuerySchema.parse({ ...base, resolution: "60" }).resolution).toBe(60);
    expect(CandlesQuerySchema.parse({ ...base, resolution: "D" }).resolution).toBe(1440);
    expect(CandlesQuerySchema.parse({ ...base, resolution: "W" }).resolution).toBe(10080);
  });
  it("rejects bad resolution, missing params and from after to", () => {
    expect(CandlesQuerySchema.safeParse({ ...base, resolution: "7" }).success).toBe(false);
    expect(CandlesQuerySchema.safeParse({ symbol: "AAPL", resolution: "5" }).success).toBe(false);
    expect(CandlesQuerySchema.safeParse({ ...base, resolution: "5", from: "2000" }).success).toBe(
      false,
    );
  });
});

describe("Market list", () => {
  it("has 100 unique, well-formed Symbols", async () => {
    const { MARKET_STOCKS, findMarketStock, SymbolSchema } = await import("./index");
    expect(MARKET_STOCKS).toHaveLength(100);
    expect(new Set(MARKET_STOCKS.map((s) => s.symbol)).size).toBe(100);
    for (const s of MARKET_STOCKS) expect(SymbolSchema.safeParse(s.symbol).success).toBe(true);
    expect(findMarketStock("AAPL")?.name).toBe("Apple Inc.");
    expect(findMarketStock("ZZZZ")).toBeUndefined();
  });
});
