import { MARKET_STOCKS } from "@sarwatch/protocol";
import { describe, expect, it } from "vitest";
import { MARKET, PRICED_SYMBOLS } from "./market-data.js";

describe("market data", () => {
  it("prices exactly the Symbols of the shared Market list", () => {
    expect([...PRICED_SYMBOLS].sort()).toEqual(MARKET_STOCKS.map((s) => s.symbol).sort());
  });

  it("keeps the shared names and order", () => {
    expect(MARKET.map(({ symbol, name }) => ({ symbol, name }))).toEqual(MARKET_STOCKS);
  });
});
