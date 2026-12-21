import type { Candle } from "@sarwatch/protocol";
import { describe, expect, it } from "vitest";
import { buildChartSeries, chartLabel } from "./use-chart-series";

const HOUR = 3_600_000;
const DAY = 86_400_000;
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

  it("a live Tick inside the last bucket updates its close, high and low", () => {
    const day = [candle(0, 100), { ts: HOUR, open: 100, high: 101, low: 99, close: 100 }];
    const { candles: merged } = buildChartSeries(day, "1W", {
      price: 103,
      ts: HOUR + 5_000,
      prevClose: 100,
    });
    expect(merged).toHaveLength(2);
    expect(merged.at(-1)).toEqual({ ts: HOUR, open: 100, high: 103, low: 99, close: 103 });
    expect(day[1]?.close).toBe(100); // input untouched
  });

  it("a live Tick two buckets later opens a new bucket at the last close", () => {
    const hourly = [candle(0, 100), candle(HOUR, 104)];
    const ts = 3 * HOUR + 20 * 60_000;
    const { candles: merged } = buildChartSeries(hourly, "1W", { price: 99, ts, prevClose: 100 });
    expect(merged).toHaveLength(3);
    expect(merged.at(-1)).toEqual({ ts: 3 * HOUR, open: 104, high: 99, low: 99, close: 99 });
  });

  it("a Tick exactly at the bucket end opens the next bucket", () => {
    const { candles: merged } = buildChartSeries([candle(0, 100)], "1W", {
      price: 101,
      ts: HOUR,
      prevClose: 100,
    });
    expect(merged.at(-1)).toMatchObject({ ts: HOUR, open: 100, close: 101 });
  });

  it("plots each point at its price's instant: bucket end, or now for the open bucket", () => {
    const hourly = [candle(0, 100), candle(HOUR, 104), candle(2 * HOUR, 102)];
    const now = 2 * HOUR + 10 * 60_000;
    const { points } = buildChartSeries(hourly, "1W", { price: 105, ts: now, prevClose: 100 });
    expect(points.map((p) => p.ts)).toEqual([0, HOUR, 2 * HOUR, now]);
    expect(points.at(-1)).toEqual({ ts: now, price: 105 });
    expect(points[2]).toEqual({ ts: 2 * HOUR, price: 104 }); // closes at the end of bucket 1
  });

  it("1D starts at the Previous Close at the start of the day", () => {
    const dayStart = 5 * DAY;
    const first = { ts: dayStart, open: 195, high: 196, low: 194, close: 195.5 };
    const second = candle(dayStart + 5 * 60_000, 196);
    const { points } = buildChartSeries([first, second], "1D", {
      price: 197,
      ts: dayStart + 7 * 60_000,
      prevClose: 195,
    });
    expect(points[0]).toEqual({ ts: dayStart, price: 195 });
    expect(points.map((p) => p.ts)).toEqual([
      dayStart,
      dayStart + 5 * 60_000,
      dayStart + 7 * 60_000,
    ]);
  });

  it("without a live price, uses the last Candle close and 1D has no Change", () => {
    expect(buildChartSeries(candles, "1D", undefined).change).toBeNull();
    expect(buildChartSeries(candles, "1M", undefined).change?.change).toBeCloseTo(2);
  });

  it("empty Candles give no points and no Change, except 1D which has Previous Close", () => {
    const live = { price: 110, ts: 5, prevClose: 100 };
    expect(buildChartSeries([], "1W", live)).toEqual({ points: [], candles: [], change: null });
    const day = buildChartSeries([], "1D", live);
    expect(day.points).toEqual([]);
    expect(day.change?.change).toBeCloseTo(10);
  });

  it("zero Change is flat, neither up nor down", () => {
    expect(buildChartSeries([], "1D", { price: 100, ts: 1, prevClose: 100 }).change?.sign).toBe(
      "flat",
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
  it("says unchanged for a flat Change", () => {
    const change = { change: 0, changePercent: 0, sign: "flat" as const };
    expect(chartLabel("Apple Inc.", "1D", change)).toBe(
      "Apple Inc. share price, today: unchanged",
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
