import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(__dirname, "globals.css"), "utf8");

/** Token values declared in the first `selector { ... }` block of globals.css. */
function tokens(selector: string): Record<string, string> {
  const block = css.match(new RegExp(`${selector.replace(".", "\\.")}\\s*\\{([^}]*)\\}`))?.[1];
  if (!block) throw new Error(`no ${selector} block in globals.css`);
  const out: Record<string, string> = {};
  for (const [, name, value] of block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    if (name && value) out[name] = value;
  }
  return out;
}

/** WCAG 2.x relative luminance of a `#rrggbb` colour. */
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const channel = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

const themes = { light: tokens(":root"), dark: tokens(".dark") };

describe("colour contrast (handoff 3.1)", () => {
  it("computes known WCAG ratios", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 1);
  });

  for (const [theme, values] of Object.entries(themes)) {
    for (const text of ["ink", "mute"]) {
      for (const surface of ["bg", "fill"]) {
        it(`${theme}: ${text} on ${surface} is at least 4.5:1`, () => {
          const fg = values[text];
          const bg = values[surface];
          if (!fg || !bg) throw new Error(`missing token ${text} or ${surface} in ${theme}`);
          expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
        });
      }
    }
  }

  // Direction colours carry the Change figures, so they must read on both surfaces; `on-blue` is
  // the label on the blue primary action.
  for (const [theme, values] of Object.entries(themes)) {
    for (const text of ["up", "down"]) {
      for (const surface of ["bg", "fill"]) {
        it(`${theme}: ${text} on ${surface} is at least 4.5:1`, () => {
          const fg = values[text];
          const bg = values[surface];
          if (!fg || !bg) throw new Error(`missing token ${text} or ${surface} in ${theme}`);
          expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
        });
      }
    }
    it(`${theme}: on-blue on blue is at least 4.5:1`, () => {
      const fg = values["on-blue"];
      const bg = values.blue;
      if (!fg || !bg) throw new Error(`missing token on-blue or blue in ${theme}`);
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
    });
  }

  // `faint` is exempt: it is reserved for disabled text and "coming soon" values, which WCAG
  // does not require to meet contrast. Handoff 5.4 also accepts the 50% dimming of figures while
  // the feed is offline or stale as a temporary state.
  it("keeps faint out of the passing set on purpose", () => {
    expect(contrast(themes.light.faint ?? "", themes.light.bg ?? "")).toBeLessThan(4.5);
  });
});
