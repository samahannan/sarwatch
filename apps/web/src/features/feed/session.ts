import type { FeedClient } from "@sarwatch/feed-client";
import { createFeedClient } from "@sarwatch/feed-client";
import { getWebSocketUrl } from "@/lib/api";
import type { FeedStore } from "./store";

export interface FeedSession {
  /** Subscribe a Symbol; the feed client is created on the first call. Returns the unsubscribe. */
  subscribe(symbol: string): () => void;
  close(): void;
}

/**
 * Bridges one feed client to the store. The client is created lazily on the first
 * subscribe, so it never exists on the server (subscribes only happen in effects).
 */
export function createFeedSession(
  store: FeedStore,
  createClient: () => FeedClient = () => createFeedClient({ url: getWebSocketUrl() }),
  now: () => number = Date.now,
): FeedSession {
  let client: FeedClient | null = null;
  let stopStatus: (() => void) | null = null;
  /** One feed-client listener per Symbol, however many components show it. */
  const shared = new Map<string, { count: number; stop: () => void }>();

  function ensureClient(): FeedClient {
    if (client) return client;
    const c = createClient();
    client = c;
    store.getState().setStatus(c.getStatus());
    stopStatus = c.onStatusChange((status) => store.getState().setStatus(status));
    return c;
  }

  return {
    subscribe(symbol) {
      let entry = shared.get(symbol);
      if (!entry) {
        const stop = ensureClient().subscribe(symbol, (message) => {
          const state = store.getState();
          if (message.type === "snapshot") state.applySnapshot(message, now());
          else state.applyTick(message, now());
        });
        entry = { count: 0, stop };
        shared.set(symbol, entry);
      }
      entry.count += 1;
      const mine = entry;
      let active = true;
      return () => {
        if (!active) return;
        active = false;
        mine.count -= 1;
        if (mine.count === 0 && shared.get(symbol) === mine) {
          shared.delete(symbol);
          mine.stop();
          // The quote stops being maintained once nobody listens, so a later mount must not
          // show it; it reads as absent (skeleton) until the new subscription's snapshot.
          store.getState().dropQuote(symbol);
        }
      };
    },
    close() {
      for (const entry of shared.values()) entry.stop();
      shared.clear();
      stopStatus?.();
      stopStatus = null;
      client?.close();
      client = null;
    },
  };
}
