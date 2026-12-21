import { WatchlistSchema } from "@sarwatch/protocol";

/** The signed-in user's starred Symbols (same-origin Route Handler). */
export async function fetchWatchlist(signal?: AbortSignal): Promise<string[]> {
  const res = await fetch("/api/watchlist", { signal });
  if (!res.ok) throw new Error(`GET /api/watchlist failed with ${res.status}`);
  return WatchlistSchema.parse(await res.json()).symbols;
}

/** Star (`PUT`) or unstar (`DELETE`) a Symbol; both are idempotent on the server. */
export async function setStarred(symbol: string, starred: boolean): Promise<void> {
  const res = await fetch(`/api/watchlist/${encodeURIComponent(symbol)}`, {
    method: starred ? "PUT" : "DELETE",
  });
  if (!res.ok)
    throw new Error(`${starred ? "PUT" : "DELETE"} /api/watchlist failed with ${res.status}`);
}
