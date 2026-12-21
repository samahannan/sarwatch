import { describe, expect, it } from "vitest";
import {
  parseClientMessage,
  parseServerMessage,
  PeriodSchema,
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
