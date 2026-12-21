import { describe, expect, it } from "vitest";
import { downsample, toPolylinePoints } from "./sparkline-points";

describe("downsample", () => {
  it("picks 12 evenly spaced points, keeping first and last", () => {
    const out = downsample(Array.from({ length: 78 }, (_, i) => i));
    expect(out).toHaveLength(12);
    expect(out[0]).toBe(0);
    expect(out[11]).toBe(77);
    expect([...out].sort((a, b) => a - b)).toEqual(out);
  });
  it("returns a short series unchanged", () => {
    expect(downsample([3, 1, 2])).toEqual([3, 1, 2]);
    expect(downsample([])).toEqual([]);
  });
});

describe("toPolylinePoints", () => {
  it("maps the minimum to the bottom and the maximum to the top", () => {
    expect(toPolylinePoints([1, 3], 40, 18, 1)).toBe("1.0,17.0 39.0,1.0");
  });
  it("draws a flat series in the middle and needs two points", () => {
    expect(toPolylinePoints([2, 2], 40, 18)).toBe("1.0,9.0 39.0,9.0");
    expect(toPolylinePoints([2], 40, 18)).toBe("");
  });
});
