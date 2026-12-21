import type { Candle } from "@sarwatch/protocol";
import { describe, expect, it } from "vitest";
import { buildChartSeries, chartLabel } from "./use-chart-series";

const candle = (ts: number, close: number): Candle => ({
  ts,
  open: close,
  high: close,
  low: close,
  close,
});

describe("buildChartSeries", () => {
  const candles = [candle(1000, 100), candle(2000, 104), candle(3000, 102)];

  it("1D: Change is the live price minus Previous Close", () => {
    const { change } = buildChartSeries(candles, "1D", { price: 99, ts: 3500, prevClose: 101 });
    expect(change?.change).toBeCloseTo(-2);
    expect(change?.changePercent).toBeCloseTo((-2 / 101) * 100);
    expect(change?.sign).toBe("down");
  });

  it("other Periods: Change is the live price minus the first Candle close", () => {
    const live = { price: 99, ts: 3500, prevClose: 50 };
    const { change } = buildChartSeries(candles, "1W", live);
    expect(change?.change).toBeCloseTo(-1);
    expect(change?.sign).toBe("down");
    expect(buildChartSeries(candles, "5Y", { ...live, price: 120 }).change?.sign).toBe("up");
  });

  it("a live Tick after the last Candle extends the line", () => {
    const { points } = buildChartSeries(candles, "1D", { price: 105, ts: 3500, prevClose: 100 });
    expect(points).toHaveLength(4);
    expect(points.at(-1)).toEqual({ ts: 3500, price: 105 });
  });

  it("a live Tick not after the last Candle updates its point", () => {
    const { points } = buildChartSeries(candles, "1D", { price: 105, ts: 3000, prevClose: 100 });
    expect(points).toHaveLength(3);
    expect(points.at(-1)).toEqual({ ts: 3000, price: 105 });
  });

  it("without a live price, uses the last Candle close and 1D has no Change", () => {
    expect(buildChartSeries(candles, "1D", undefined).change).toBeNull();
    expect(buildChartSeries(candles, "1M", undefined).change?.change).toBeCloseTo(2);
  });

  it("empty Candles give no points and no Change, except 1D which has Previous Close", () => {
    const live = { price: 110, ts: 5, prevClose: 100 };
    expect(buildChartSeries([], "1W", live)).toEqual({ points: [], change: null });
    const day = buildChartSeries([], "1D", live);
    expect(day.points).toEqual([]);
    expect(day.change?.change).toBeCloseTo(10);
  });

  it("zero Change counts as up", () => {
    expect(buildChartSeries([], "1D", { price: 100, ts: 1, prevClose: 100 }).change?.sign).toBe(
      "up",
    );
  });
});

describe("chartLabel", () => {
  it("names the stock, Period and direction", () => {
    const change = { change: -1.44, changePercent: -0.742, sign: "down" as const };
    expect(chartLabel("Apple Inc.", "1D", change)).toBe(
      "Apple Inc. share price, today: down 0.74%",
    );
    expect(chartLabel("Apple Inc.", "1W", { ...change, sign: "up", changePercent: 1 })).toBe(
      "Apple Inc. share price, past week: up 1.00%",
    );
  });
  it("appends the chart kind in candle mode", () => {
    const change = { change: -1.44, changePercent: -0.742, sign: "down" as const };
    expect(chartLabel("Apple Inc.", "1D", change, "candles")).toBe(
      "Apple Inc. share price, today: down 0.74%, candlestick chart",
    );
    expect(chartLabel("Apple Inc.", "1M", null, "candles")).toBe(
      "Apple Inc. share price, past month, candlestick chart",
    );
  });
  it("omits the direction while the Change is unknown", () => {
    expect(chartLabel("Apple Inc.", "1M", null)).toBe("Apple Inc. share price, past month");
  });
});
