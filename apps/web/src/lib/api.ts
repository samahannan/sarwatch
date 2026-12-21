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
  const { from, to, resolution } = periodRange(period, nowMs);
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
