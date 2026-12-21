import type { Stock } from "@sarwatch/protocol";

export const SORT_OPTIONS = [
  { value: "symbol", label: "Symbol" },
  { value: "gainers", label: "Top gainers" },
  { value: "losers", label: "Top losers" },
] as const;

export type SortKey = (typeof SORT_OPTIONS)[number]["value"];

export const DEFAULT_SORT: SortKey = "symbol";

export function parseSort(value: string | null | undefined): SortKey {
  return SORT_OPTIONS.find((o) => o.value === value)?.value ?? DEFAULT_SORT;
}

export function sortLabel(sort: SortKey): string {
  return SORT_OPTIONS.find((o) => o.value === sort)?.label ?? "Symbol";
}

/** Symbol A to Z. */
export function sortBySymbol(stocks: readonly Stock[]): Stock[] {
  return [...stocks].sort((a, b) => a.symbol.localeCompare(b.symbol));
}

/** Case-insensitive match on Symbol or name; an empty query keeps everything. */
export function filterStocks(stocks: readonly Stock[], query: string): Stock[] {
  const q = query.trim().toLowerCase();
  if (q === "") return [...stocks];
  return stocks.filter(
    (s) => s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q),
  );
}
