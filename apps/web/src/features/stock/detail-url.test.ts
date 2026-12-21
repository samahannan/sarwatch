import { describe, expect, it } from "vitest";
import { detailQuery, parseChartType, parsePeriod } from "./detail-url";

describe("detail URL state", () => {
  it("parses a Period, falling back to 1D for anything invalid", () => {
    expect(parsePeriod("1W")).toBe("1W");
    expect(parsePeriod("5Y")).toBe("5Y");
    for (const bad of [null, undefined, "", "2D", "1w", "line"])
      expect(parsePeriod(bad)).toBe("1D");
  });

  it("parses a chart type, falling back to line for anything invalid", () => {
    expect(parseChartType("candles")).toBe("candles");
    for (const bad of [null, undefined, "", "bars", "Candles"]) {
      expect(parseChartType(bad)).toBe("line");
    }
  });

  it("omits defaults from the query and keeps other params", () => {
    expect(detailQuery("", { period: "1D", chartType: "line" })).toBe("");
    expect(detailQuery("", { period: "1W", chartType: "line" })).toBe("period=1W");
    expect(detailQuery("", { period: "1D", chartType: "candles" })).toBe("type=candles");
    expect(detailQuery("", { period: "1M", chartType: "candles" })).toBe("period=1M&type=candles");
    expect(detailQuery("period=1W&type=candles&x=1", { period: "1D", chartType: "line" })).toBe(
      "x=1",
    );
  });
});
