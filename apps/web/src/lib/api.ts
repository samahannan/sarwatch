import type { CandlesResponse, Period, Stock } from "@sarwatch/protocol";
import { CandlesResponseSchema, periodRange, StocksResponseSchema } from "@sarwatch/protocol";

const DEFAULT_API_URL = "http://localhost:4000";

/** Feed server base URL for server components (`API_URL`). */
export function getServerApiUrl(): string {
  return process.env.API_URL || DEFAULT_API_URL;
}

/** Feed server base URL for the browser (`NEXT_PUBLIC_API_URL`). */
export function getPublicApiUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL;
}

/** WebSocket URL of the Price Feed: the public API URL with `http` swapped for `ws`. */
export function getWebSocketUrl(): string {
  return getPublicApiUrl().replace(/^http/, "ws");
}

/** The Market, fetched on the server. It is static, so the response is cached for an hour. */
export async function fetchStocks(): Promise<Stock[]> {
  const res = await fetch(`${getServerApiUrl()}/stocks`, { next: { revalidate: 3600 } });
  if (!res.ok) throw new Error(`GET /stocks failed with ${res.status}`);
  return StocksResponseSchema.parse(await res.json()).stocks;
}

/** Candles for one Symbol and Period, fetched in the browser (TanStack Query owns the cache). */
export async function fetchCandles(
  symbol: string,
  period: Period,
  signal?: AbortSignal,
  nowMs: number = Date.now(),
): Promise<CandlesResponse> {
  const range = periodRange(period, nowMs);
  const { resolution } = range;
  // Snap to a grid so repeated requests share a URL and the feed's Cache-Control applies. `from`
  // rounds down to the resolution grid. 1D `to` rounds down to 15 s (the feed's cache lifetime for
  // 5-minute Candles). Other Periods round `to` up to the next bucket edge instead: rounding down
  // would drop the current partial bucket, and the feed clamps `to` to its own clock anyway.
  const bucketMs = resolution * 60_000;
  const from = Math.floor(range.from / bucketMs) * bucketMs;
  const to =
    period === "1D"
      ? Math.max(from, Math.floor(range.to / 15_000) * 15_000)
      : Math.ceil(range.to / bucketMs) * bucketMs;
  const query = new URLSearchParams({
    symbol,
    resolution: String(resolution),
    from: String(from),
    to: String(to),
  });
  const res = await fetch(`${getPublicApiUrl()}/candles?${query}`, { signal });
  if (!res.ok) throw new Error(`GET /candles failed with ${res.status}`);
  return CandlesResponseSchema.parse(await res.json());
}
