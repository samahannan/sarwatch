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
  // `--a: var(--b);` aliases resolve to the value of `--b` in the same block.
  for (const [, name, ref] of block.matchAll(/--([\w-]+):\s*var\(--([\w-]+)\)\s*;/g)) {
    const value = ref ? out[ref] : undefined;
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

  // Text pairs: [foreground, background, minimum ratio]. `up`/`down` carry the Change figures,
  // `on-blue` labels the primary button, `on-panel` the coloured marketing panels, `accent` the
  // display headings and the logo. The focus ring (`--ring`, resolved from the theme block) is a non-text indicator (3:1).
  const pairs: [string, string, number][] = [];
  for (const text of ["ink", "mute", "up", "down"]) {
    for (const surface of ["bg", "fill"]) pairs.push([text, surface, 4.5]);
  }
  // `accent` is only used on display headings of 28px bold or more (WCAG large text: 3:1), never on small text.
  for (const surface of ["bg", "fill"]) pairs.push(["accent", surface, 3]);
  pairs.push(["on-blue", "blue", 4.5]);
  // Feature band (docs/design/PALETTE.md): card text on its card, the H2 (`ink`) on the band.
  pairs.push(["ink", "band", 4.5]);
  pairs.push(["on-panel-deep", "panel-deep", 4.5]);
  pairs.push(["on-panel-deep-muted", "panel-deep", 4.5]);
  pairs.push(["on-panel-green", "panel-green", 4.5]);
  pairs.push(["on-panel-pale", "panel-pale", 4.5]);
  pairs.push(["mascot-ink", "mascot-body", 4.5]);
  for (const panel of ["sky", "coral", "sun"]) pairs.push(["on-panel", panel, 4.5]);
  // Distinct-surface check (non-text, 1.3:1): the Price list card must read as a card against the
  // band in both themes, so `panel-deep` is not allowed to sit too close to `band`.
  const surfacePairs: [string, string, number][] = [["panel-deep", "band", 1.3]];
  // Focus ring on the coloured panels switches to `on-panel` (`.focus-on-panel`), tested above.
  const ringPairs: [string, string, number][] = [
    ["ring", "bg", 3],
    ["ring", "fill", 3],
  ];

  // The starred star is a non-text indicator (3:1). In light it is the green surface shade (about
  // 2.3:1 on paper), an explicit exemption chosen by the maintainer: the star's state is also
  // conveyed by `aria-pressed` and its label, so colour is not the only signal. Dark must pass.
  const starPairs: [string, string, number][] = [
    ["star", "bg", 3],
    ["star", "fill", 3],
  ];

  for (const [theme, values] of Object.entries(themes)) {
    const themePairs = [
      ...pairs,
      ...ringPairs,
      ...surfacePairs,
      ...(theme === "dark" ? starPairs : []),
    ];
    for (const [text, surface, min] of themePairs) {
      it(`${theme}: ${text} on ${surface} is at least ${min}:1`, () => {
        const fg = values[text];
        const bg = values[surface];
        if (!fg || !bg) throw new Error(`missing token ${text} or ${surface} in ${theme}`);
        expect(contrast(fg, bg)).toBeGreaterThanOrEqual(min);
      });
    }
  }

  // `faint` is exempt: it is reserved for disabled text and "coming soon" values, which WCAG
  // does not require to meet contrast. Handoff 5.4 also accepts the 50% dimming of figures while
  // the feed is offline or stale as a temporary state.
  it("keeps faint out of the passing set on purpose", () => {
    expect(contrast(themes.light.faint ?? "", themes.light.bg ?? "")).toBeLessThan(4.5);
  });
});
