import { describe, expect, it } from "vitest";
import { formatTimeTick, niceTicks, timeScale, valueScale } from "./chart-scale";

describe("niceTicks", () => {
  it.each([
    [193.2, 197.9],
    [0, 1],
    [95.13, 140.8],
    [1203, 1260],
    [0.0231, 0.0299],
    [10, 500],
  ])("gives 4 to 6 round ticks inside %f..%f", (min, max) => {
    const ticks = niceTicks(min, max);
    expect(ticks.length).toBeGreaterThanOrEqual(4);
    expect(ticks.length).toBeLessThanOrEqual(6);
    for (const t of ticks) {
      expect(t).toBeGreaterThanOrEqual(min);
      expect(t).toBeLessThanOrEqual(max);
    }
    const step = (ticks[1] ?? 0) - (ticks[0] ?? 0);
    const mantissa = step / 10 ** Math.floor(Math.log10(step) + 1e-9);
    expect([1, 2, 5]).toContain(Math.round(mantissa * 1e6) / 1e6);
  });

  it("handles a flat range", () => {
    expect(niceTicks(5, 5)).toEqual([5]);
  });
});

describe("valueScale", () => {
  it("pads the domain and keeps ticks inside it", () => {
    const { domain, ticks } = valueScale([100, 110]);
    expect(domain[0]).toBeLessThan(100);
    expect(domain[1]).toBeGreaterThan(110);
    expect(ticks.every((t) => t >= domain[0] && t <= domain[1])).toBe(true);
  });
  it("copes with a flat series", () => {
    const { domain } = valueScale([50, 50]);
    expect(domain[1]).toBeGreaterThan(domain[0]);
  });
});

describe("timeScale", () => {
  const noon = Date.UTC(2026, 2, 12, 12, 30);
  const dayStart = Date.UTC(2026, 2, 12);

  it("1D spans the whole Trading Day in UTC", () => {
    const { domain, ticks } = timeScale("1D", noon, 0, 0);
    expect(domain).toEqual([dayStart, dayStart + 24 * 3_600_000]);
    expect(ticks.map((t) => formatTimeTick(t, "1D", domain[1]))).toEqual([
      "00:00",
      "06:00",
      "12:00",
      "18:00",
      "24:00",
    ]);
  });

  it("other Periods span the data", () => {
    const { domain, ticks } = timeScale("1W", 0, 1000, 2000);
    expect(domain).toEqual([1000, 2000]);
    expect(ticks).toHaveLength(5);
  });
});

describe("formatTimeTick", () => {
  const ts = Date.UTC(2026, 2, 12, 15);
  it("labels per Period", () => {
    expect(formatTimeTick(ts, "1W")).toBe("Thu");
    expect(formatTimeTick(ts, "1M")).toBe("12 Mar");
    expect(formatTimeTick(ts, "1Y")).toBe("Mar 26");
  });
});
