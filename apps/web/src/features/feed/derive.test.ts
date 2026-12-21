import { describe, expect, it } from "vitest";
import { getChange, getChangePercent, getDirection } from "./derive";

describe("derived change", () => {
  it("computes change and percent against the Previous Close", () => {
    expect(getChange(102, 100)).toBe(2);
    expect(getChangePercent(102, 100)).toBeCloseTo(2);
    expect(getChangePercent(98, 100)).toBeCloseTo(-2);
  });
  it("guards a zero Previous Close", () => {
    expect(getChangePercent(5, 0)).toBe(0);
  });
  it("treats zero as flat, neither up nor down", () => {
    expect(getDirection(0)).toBe("flat");
    expect(getDirection(0.01)).toBe("up");
    expect(getDirection(-0.01)).toBe("down");
  });
});
