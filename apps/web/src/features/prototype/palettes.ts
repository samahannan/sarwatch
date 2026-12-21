// PROTOTYPE — throwaway. Candidate replacements for the light yellow (`sun`, also the primary
// button `blue`), switchable with `?palette=`. Question: which yellow holds its own against the
// cream `fill` (#FFF4E2) and paper `bg` (#F9F9F9) in the marketing band and the app pills/buttons?

export type Tokens = Record<string, string>;
export interface Palette {
  key: string;
  name: string;
  note: string;
  light?: Tokens;
  dark?: Tokens;
}

const yellow = (key: string, name: string, hex: string, note: string): Palette => ({
  key,
  name,
  note,
  light: { sun: hex, blue: hex },
  dark: { sun: hex, blue: hex },
});

const fill = (key: string, name: string, hex: string): Palette => ({
  key,
  name,
  note: "fill only; dark theme unchanged",
  light: { fill: hex },
  dark: {},
});

export const PALETTES: Palette[] = [
  {
    key: "A",
    name: "Current fill #FFF4E2",
    note: "Pale cream; barely separates from paper and yellow.",
  },
  fill("B", "Sand #F7EBD6", "#F7EBD6"),
  fill("C", "Oat #F1E2C7", "#F1E2C7"),
  fill("D", "Wheat #E9D9BC", "#E9D9BC"),
  fill("E", "Your #DFD1B9", "#DFD1B9"),
];

export function paletteCss(p: Palette): string {
  const block = (t: Tokens) =>
    Object.entries(t)
      .map(([k, v]) => `--${k}:${v}`)
      .join(";");
  if (!p.light) return "";
  return `:root{${block(p.light)}}`;
}
