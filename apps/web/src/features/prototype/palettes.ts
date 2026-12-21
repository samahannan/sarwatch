// PROTOTYPE — throwaway. Candidate colour palettes for sarwatch, switchable with `?palette=`.
// Question: which palette suits a trading platform, keeping Sora + Figtree and the 6px shapes?
// Each palette sets every token in both themes. Contrast is not enforced here; the winner gets
// the real treatment (tokens.test.ts) when it is folded into globals.css.

export type Tokens = Record<
  | "bg"
  | "ink"
  | "mute"
  | "faint"
  | "line"
  | "fill"
  | "blue"
  | "on-blue"
  | "star"
  | "accent"
  | "up"
  | "down"
  | "sky"
  | "coral"
  | "sun"
  | "on-panel"
  | "separator"
  | "ring",
  string
>;

export interface Palette {
  key: string;
  name: string;
  note: string;
  /** Undefined = the committed Martistel tokens (baseline). */
  light?: Tokens;
  dark?: Tokens;
}

export const PALETTES: Palette[] = [
  { key: "A", name: "Martistel (current)", note: "Cream, brown, orange accent, yellow button." },
  {
    key: "B",
    name: "Ledger",
    note: "Paper and navy with a teal accent. Calm, bank-grade trust.",
    light: {
      bg: "#FAFAF7",
      ink: "#14213D",
      mute: "#5B6478",
      faint: "#9AA3B2",
      line: "#6B7488",
      fill: "#EEF1F5",
      blue: "#14213D",
      "on-blue": "#FFFFFF",
      star: "#0F766E",
      accent: "#0F766E",
      up: "#15803D",
      down: "#B91C1C",
      sky: "#CFE8F3",
      coral: "#F6E7D8",
      sun: "#E9F3E1",
      "on-panel": "#14213D",
      separator: "#E3E6EB",
      ring: "#0F766E",
    },
    dark: {
      bg: "#0F1626",
      ink: "#ECEFF4",
      mute: "#A6AFBF",
      faint: "#6B7488",
      line: "#7C8699",
      fill: "#1A2234",
      blue: "#2DD4BF",
      "on-blue": "#0F1626",
      star: "#2DD4BF",
      accent: "#5EEAD4",
      up: "#4ADE80",
      down: "#F87171",
      sky: "#1E3A5F",
      coral: "#3B2E2A",
      sun: "#1F3A2E",
      "on-panel": "#ECEFF4",
      separator: "#28324A",
      ring: "#2DD4BF",
    },
  },
  {
    key: "C",
    name: "Signal",
    note: "Cool neutrals with one electric blue. Precise, software-like.",
    light: {
      bg: "#FFFFFF",
      ink: "#0F172A",
      mute: "#64748B",
      faint: "#94A3B8",
      line: "#64748B",
      fill: "#F1F5F9",
      blue: "#2563EB",
      "on-blue": "#FFFFFF",
      star: "#2563EB",
      accent: "#1D4ED8",
      up: "#16A34A",
      down: "#DC2626",
      sky: "#DBEAFE",
      coral: "#FFE4E6",
      sun: "#FEF3C7",
      "on-panel": "#0F172A",
      separator: "#E2E8F0",
      ring: "#2563EB",
    },
    dark: {
      bg: "#0B0F19",
      ink: "#E5E7EB",
      mute: "#9CA3AF",
      faint: "#6B7280",
      line: "#7C8594",
      fill: "#161B2A",
      blue: "#3B82F6",
      "on-blue": "#FFFFFF",
      star: "#60A5FA",
      accent: "#93C5FD",
      up: "#22C55E",
      down: "#F87171",
      sky: "#172554",
      coral: "#3F1D2E",
      sun: "#3A2F10",
      "on-panel": "#E5E7EB",
      separator: "#262D3D",
      ring: "#60A5FA",
    },
  },
  {
    key: "D",
    name: "Terminal",
    note: "Graphite with amber. Dark-first trading desk; light is a soft grey.",
    light: {
      bg: "#F4F5F7",
      ink: "#111418",
      mute: "#5C6470",
      faint: "#9AA1AB",
      line: "#6B737F",
      fill: "#E8EAEE",
      blue: "#111418",
      "on-blue": "#F4F5F7",
      star: "#D97706",
      accent: "#B45309",
      up: "#0E9F6E",
      down: "#E02424",
      sky: "#D9E2EC",
      coral: "#F2E3D5",
      sun: "#F5E6B3",
      "on-panel": "#111418",
      separator: "#D9DDE3",
      ring: "#D97706",
    },
    dark: {
      bg: "#0B0D10",
      ink: "#E6E8EB",
      mute: "#9AA3AD",
      faint: "#5C6470",
      line: "#6E7782",
      fill: "#15181D",
      blue: "#F59E0B",
      "on-blue": "#0B0D10",
      star: "#F59E0B",
      accent: "#FBBF24",
      up: "#22C55E",
      down: "#EF4444",
      sky: "#0F2A3A",
      coral: "#3A1F17",
      sun: "#332A0F",
      "on-panel": "#E6E8EB",
      separator: "#22272E",
      ring: "#F59E0B",
    },
  },
  {
    key: "E",
    name: "Ember",
    note: "Warm charcoal with copper. Premium, still warm like Martistel but grown up.",
    light: {
      bg: "#FBFAF8",
      ink: "#1F1B18",
      mute: "#6B625C",
      faint: "#A39A93",
      line: "#7A716A",
      fill: "#F1ECE6",
      blue: "#1F1B18",
      "on-blue": "#FBFAF8",
      star: "#C2410C",
      accent: "#9A3412",
      up: "#15803D",
      down: "#B91C1C",
      sky: "#E0E7EB",
      coral: "#F7DED1",
      sun: "#F2E6C8",
      "on-panel": "#1F1B18",
      separator: "#E7E1DA",
      ring: "#C2410C",
    },
    dark: {
      bg: "#151210",
      ink: "#F2EDE8",
      mute: "#B0A69E",
      faint: "#6E655E",
      line: "#857B73",
      fill: "#211D1A",
      blue: "#F97316",
      "on-blue": "#151210",
      star: "#FB923C",
      accent: "#FDBA74",
      up: "#4ADE80",
      down: "#F87171",
      sky: "#1E2A33",
      coral: "#3D241A",
      sun: "#3A2F17",
      "on-panel": "#F2EDE8",
      separator: "#302A26",
      ring: "#FB923C",
    },
  },
];

export function paletteCss(p: Palette): string {
  const block = (t: Tokens) =>
    Object.entries(t)
      .map(([k, v]) => `--${k}:${v}`)
      .join(";");
  if (!p.light || !p.dark) return "";
  return `:root{${block(p.light)}}.dark{${block(p.dark)}}`;
}
