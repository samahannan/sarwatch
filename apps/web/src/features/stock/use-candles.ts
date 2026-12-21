"use client";

import type { CandlesResponse, Period } from "@sarwatch/protocol";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchCandles } from "@/lib/api";

const MINUTE = 60_000;

/** How long Candles for a Period count as fresh; switching back within it does not refetch. */
export const CANDLES_STALE_TIME: Record<Period, number> = {
  "1D": 5 * MINUTE,
  "1W": 15 * MINUTE,
  "1M": 30 * MINUTE,
  "1Y": 60 * MINUTE,
  "5Y": 120 * MINUTE,
};

export type CandlesData = CandlesResponse & { period: Period };

/**
 * Candles for a Symbol and Period. While a new Period loads, the previous Period's data stays
 * (`isPlaceholderData`); `data.period` says which Period the data is for.
 */
export function useCandles(symbol: string, period: Period) {
  return useQuery<CandlesData>({
    queryKey: ["candles", symbol, period],
    queryFn: async ({ signal }) => ({ ...(await fetchCandles(symbol, period, signal)), period }),
    staleTime: CANDLES_STALE_TIME[period],
    gcTime: CANDLES_STALE_TIME[period] * 2,
    placeholderData: keepPreviousData,
  });
}
