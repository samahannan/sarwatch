import type { Candle } from "@sarwatch/protocol";
import { render, screen } from "@testing-library/react";
import { cloneElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stubChartSize } from "@/test/chart-env";
import { PriceChart } from "./price-chart";
import { buildChartSeries } from "./use-chart-series";

const DAY_START = Date.UTC(2026, 5, 15);
const MIN = 60_000;

/** `n` rising-then-falling 5-minute Candles from the start of the day. */
function dayCandles(n: number): Candle[] {
  const out: Candle[] = [];
  let price = 195;
  for (let i = 0; i < n; i++) {
    const open = price;
    price = 195 + Math.sin(i / 7) * 3;
    out.push({
      ts: DAY_START + i * 5 * MIN,
      open,
      high: Math.max(open, price) + 0.2,
      low: Math.min(open, price) - 0.2,
      close: price,
    });
  }
  return out;
}

function renderChart(
  chartType: "line" | "candles",
  livePrice = 196,
  candleCount = 288,
  period: "1D" | "1W" = "1D",
) {
  const candles = dayCandles(candleCount);
  const now = DAY_START + candleCount * 5 * MIN - 1_000;
  const {
    points,
    candles: merged,
    change,
  } = buildChartSeries(candles, period, {
    price: livePrice,
    ts: now,
    prevClose: 195,
  });
  const ui = (
    <PriceChart
      series={points}
      candles={merged}
      previousClose={195}
      period={period}
      changeSign={change?.sign ?? "up"}
      chartType={chartType}
      ariaLabel="Apple Inc. share price, today"
    />
  );
  return { ...render(ui), ui };
}

beforeEach(() => {
  stubChartSize();
  vi.spyOn(console, "warn");
  vi.spyOn(console, "error");
});
afterEach(() => {
  // The 0x0 chart-size warning must stay silenced by the stubs.
  expect(console.warn).not.toHaveBeenCalled();
  expect(console.error).not.toHaveBeenCalled();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("PriceChart", () => {
  it("labels the Previous Close line and discloses UTC outside the image", () => {
    renderChart("line");
    expect(screen.getByText("Prev close 195.00")).toBeInTheDocument();
    const caption = screen.getByText("Times in UTC");
    expect(caption).toBeVisible();
    expect(screen.getByRole("img").contains(caption)).toBe(false);
  });

  it("moves the latest-point marker with the live price", () => {
    const { rerender, ui } = renderChart("line", 196);
    expect(screen.getByTestId("latest-point")).toHaveAttribute("data-latest-price", "196");
    const candles = dayCandles(288);
    const now = DAY_START + 288 * 5 * MIN - 500;
    const next = buildChartSeries(candles, "1D", { price: 197.5, ts: now, prevClose: 195 });
    rerender(cloneElement(ui, { series: next.points, candles: next.candles }));
    expect(screen.getByTestId("latest-point")).toHaveAttribute("data-latest-price", "197.5");
  });

  it("draws the Period's Candles aggregated, each with its direction", () => {
    renderChart("candles", 190);
    const candles = screen.getAllByTestId("candle");
    // matchMedia is false in jsdom, so the phone size: 60-minute groups, 24 over a full day.
    expect(candles).toHaveLength(24);
    for (const c of candles) expect(["up", "down"]).toContain(c.getAttribute("data-direction"));
    // The last group is closed below its open by the live price of 190.
    expect(candles.at(-1)).toHaveAttribute("data-direction", "down");
  });

  it("draws 48 Candles for a full day on desktop", () => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query) =>
        ({ matches: true, media: query, addEventListener() {}, removeEventListener() {} }) as never,
    );
    renderChart("candles");
    expect(screen.getAllByTestId("candle")).toHaveLength(48);
  });

  it("draws only the part of the day that has passed on 1D, keeping the full-day axis", () => {
    renderChart("candles", 196, 72); // 06:00 so far
    expect(screen.getAllByTestId("candle")).toHaveLength(6);
  });
});
