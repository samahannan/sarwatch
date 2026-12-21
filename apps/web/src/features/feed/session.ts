import type { FeedClient } from "@sarwatch/feed-client";
import { createFeedClient } from "@sarwatch/feed-client";
import { getWebSocketUrl } from "@/lib/api";
import type { FeedStore } from "./store";

/** How long a Symbol stays subscribed after its last component leaves. */
export const RELEASE_DELAY_MS = 5_000;

export interface FeedSession {
  /** Subscribe a Symbol; the feed client is created on the first call. Returns the unsubscribe. */
  subscribe(symbol: string): () => void;
  /** Reconnect the feed now (the banner's "Retry now"); a no-op before the first subscribe. */
  retry(): void;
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
  /**
   * One feed-client listener per Symbol, however many components show it. A Symbol with no
   * components left keeps its subscription for `RELEASE_DELAY_MS`, so a row that scrolls out of the
   * virtualised list and straight back does not unsubscribe, resubscribe and flash a skeleton.
   */
  const shared = new Map<
    string,
    { count: number; stop: () => void; release: ReturnType<typeof setTimeout> | null }
  >();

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
        entry = { count: 0, stop, release: null };
        shared.set(symbol, entry);
      }
      if (entry.release) {
        clearTimeout(entry.release);
        entry.release = null;
      }
      entry.count += 1;
      const mine = entry;
      let active = true;
      return () => {
        if (!active) return;
        active = false;
        mine.count -= 1;
        if (mine.count > 0 || mine.release) return;
        mine.release = setTimeout(() => {
          mine.release = null;
          if (mine.count > 0 || shared.get(symbol) !== mine) return;
          shared.delete(symbol);
          mine.stop();
          // Nothing maintains the quote now. Keep it, flagged stale, so a row that scrolls back
          // shows the last price dimmed instead of a skeleton; the next snapshot replaces it.
          store.getState().markStale(symbol);
        }, RELEASE_DELAY_MS);
      };
    },
    retry() {
      client?.retry();
    },
    close() {
      for (const entry of shared.values()) {
        if (entry.release) clearTimeout(entry.release);
        entry.stop();
      }
      shared.clear();
      stopStatus?.();
      stopStatus = null;
      client?.close();
      client = null;
    },
  };
}
