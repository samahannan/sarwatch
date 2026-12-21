import type { Quote } from "@/features/feed";

export const MOVER_COUNT = 5;

/**
 * The Movers from a ranking by absolute Change percent (largest first, ties by Symbol, as
 * `useThrottledSortedSymbols(..., "abs")` returns it): the first `count` Symbols that have a quote.
 */
export function selectMovers(
  ranked: readonly string[],
  quotes: Readonly<Record<string, Quote | undefined>>,
  count: number = MOVER_COUNT,
): string[] {
  return ranked.filter((symbol) => quotes[symbol] !== undefined).slice(0, count);
}
