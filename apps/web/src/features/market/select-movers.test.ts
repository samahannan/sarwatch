import { describe, expect, it } from "vitest";
import { selectMovers } from "./select-movers";

const q = { price: 1, prevClose: 1, open: 1, high: 1, low: 1, lastUpdateAt: 0 } as never;

describe("selectMovers", () => {
  it("takes the first five ranked Symbols that have a quote", () => {
    const ranked = ["A", "B", "C", "D", "E", "F", "G"];
    const quotes = Object.fromEntries(ranked.map((s) => [s, q]));
    expect(selectMovers(ranked, quotes)).toEqual(["A", "B", "C", "D", "E"]);
  });
  it("skips Symbols without a quote and shows what exists when under five", () => {
    expect(selectMovers(["A", "B", "C"], { A: q, C: q })).toEqual(["A", "C"]);
  });
  it("is empty when nothing has a quote", () => {
    expect(selectMovers(["A", "B"], {})).toEqual([]);
    expect(selectMovers([], {})).toEqual([]);
  });
});
