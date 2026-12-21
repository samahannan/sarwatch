import { describe, expect, it } from "vitest";
import { getChange, getChangePercent, isUp } from "./derive";

describe("derived change", () => {
  it("computes change and percent against the Previous Close", () => {
    expect(getChange(102, 100)).toBe(2);
    expect(getChangePercent(102, 100)).toBeCloseTo(2);
    expect(getChangePercent(98, 100)).toBeCloseTo(-2);
  });
  it("guards a zero Previous Close", () => {
    expect(getChangePercent(5, 0)).toBe(0);
  });
  it("treats zero as up", () => {
    expect(isUp(0)).toBe(true);
    expect(isUp(-0.01)).toBe(false);
  });
});
