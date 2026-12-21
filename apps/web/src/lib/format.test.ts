import { describe, expect, it } from "vitest";
import {
  formatAmount,
  formatChange,
  formatChangeAmount,
  formatClock,
  formatDate,
  formatPercent,
  formatPrice,
  formatSignedPercent,
  formatTime,
} from "./format";

describe("formatPrice", () => {
  it("uses USD with two decimals", () => {
    expect(formatPrice(185.2)).toBe("$185.20");
  });
  it("groups a four-digit price", () => {
    expect(formatPrice(1234.5)).toBe("$1,234.50");
  });
});

describe("formatPercent", () => {
  it("formats a percent value with two decimals", () => {
    expect(formatPercent(1.159)).toBe("1.16%");
  });
});

describe("formatChange", () => {
  it("formats an up change as unsigned figures, without a glyph", () => {
    expect(formatChange(2.15, 1.16)).toBe("2.15 (1.16%)");
  });
  it("formats a down change as the same unsigned figures", () => {
    expect(formatChange(-2.15, -1.16)).toBe("2.15 (1.16%)");
  });
  it("formats zero change as zero figures", () => {
    expect(formatChange(0, 0)).toBe("0.00 (0.00%)");
  });
  it("handles a four-digit price change", () => {
    expect(formatChange(12.5, 1.01)).toBe("12.50 (1.01%)");
  });
});

describe("formatTime", () => {
  it("formats hours and minutes in the given locale and zone", () => {
    const ts = Date.UTC(2026, 0, 5, 12, 54, 30);
    expect(formatTime(ts, { locale: "en-US", timeZone: "UTC" })).toMatch(/^12:54\sPM$/);
    expect(formatTime(ts, { locale: "en-GB", timeZone: "UTC" })).toBe("12:54");
  });
});

describe("chart time formats", () => {
  const ts = Date.UTC(2026, 2, 12, 11, 5);
  it("formats in UTC by default", () => {
    expect(formatClock(ts)).toMatch(/^11:05\sAM$/);
    expect(formatDate(ts)).toBe("Mar 12, 2026");
    expect(formatClock(ts, "Asia/Tokyo")).toMatch(/^8:05\sPM$/);
    expect(formatClock(Date.UTC(2026, 2, 12, 0, 0))).toMatch(/^12:00\sAM$/);
    expect(formatAmount(195)).toBe("195.00");
  });
});

describe("formatChangeAmount", () => {
  it("is the unsigned value alone", () => {
    expect(formatChangeAmount(2.15)).toBe("2.15");
    expect(formatChangeAmount(-1234.5)).toBe("1,234.50");
    expect(formatChangeAmount(0)).toBe("0.00");
  });
});

describe("formatSignedPercent", () => {
  it("signs the percent, and leaves zero unsigned", () => {
    expect(formatSignedPercent(1.159)).toBe("+1.16%");
    expect(formatSignedPercent(-0.74)).toBe("-0.74%");
    expect(formatSignedPercent(0)).toBe("0.00%");
  });
});
