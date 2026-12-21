import { createFeedClient } from "@sarwatch/feed-client";
import type { FeedClient } from "@sarwatch/feed-client";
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
      return ensureClient().subscribe(symbol, (message) => {
        const state = store.getState();
        if (message.type === "snapshot") state.applySnapshot(message, now());
        else state.applyTick(message, now());
      });
    },
    close() {
      stopStatus?.();
      stopStatus = null;
      client?.close();
      client = null;
    },
  };
}
