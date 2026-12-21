"use client";

import type { FeedStatus } from "@sarwatch/feed-client";
import { useEffect } from "react";
import { useStore } from "zustand";
import { useShallow } from "zustand/react/shallow";
import { useFeedContext } from "./feed-provider";
import type { Quote } from "./store";

/**
 * Subscribes to a Symbol while mounted and returns its slice; undefined until the first snapshot.
 * A quote kept from an earlier subscription comes back at once, flagged `stale` until the new
 * snapshot replaces it; use `useQuoteIsStale` to dim it.
 */
export function useLivePrice(symbol: string): Quote | undefined {
  const { store, session } = useFeedContext();
  useEffect(() => session.subscribe(symbol), [session, symbol]);
  return useStore(store, (s) => s.quotes[symbol]);
}

export function useFeedStatus() {
  const { store } = useFeedContext();
  return useStore(
    store,
    useShallow((s) => ({ status: s.status, lastTickAt: s.lastTickAt })),
  );
}

/** Connection status only; unlike `useFeedStatus` it does not re-render on every Tick. */
export function useConnectionStatus(): FeedStatus {
  const { store } = useFeedContext();
  return useStore(store, (s) => s.status);
}

/**
 * Set while the feed has dropped after connecting (`reconnecting`, or `offline` once the retries ran out); null
 * while live or still connecting for the first time. `since` is when prices were last received, or null when the
 * connection dropped before any Tick arrived. Selects null while live so Ticks do not re-render it.
 */
export function useReconnecting(): { since: number | null; offline: boolean } | null {
  const { store } = useFeedContext();
  const dropped = useStore(store, (s) => s.status === "reconnecting" || s.status === "offline");
  const offline = useStore(store, (s) => s.status === "offline");
  const since = useStore(store, (s) =>
    s.status === "reconnecting" || s.status === "offline" ? s.lastTickAt : null,
  );
  return dropped ? { since, offline } : null;
}

/** Cheaper than `useFeedStatus` for rows: does not re-render on every Tick. */
export function useIsLive(): boolean {
  const { store } = useFeedContext();
  return useStore(store, (s) => s.status === "live");
}

export const STALE_AFTER_MS = 30_000;

/**
 * True when a Symbol's last update is older than 30 s. Reads the store's one shared clock (a
 * single interval, whatever the number of rows), and re-renders only when the answer flips.
 */
export function useIsStale(lastUpdateAt: number | undefined): boolean {
  const { store } = useFeedContext();
  useEffect(() => store.getState().retainClock(), [store]);
  return useStore(
    store,
    (s) => lastUpdateAt !== undefined && s.now - lastUpdateAt > STALE_AFTER_MS,
  );
}

/**
 * True when a Symbol's price should read as out of date: no update for 30 s, or kept from an
 * earlier subscription (`quote.stale`) and not refreshed since. Does not subscribe the Symbol.
 */
export function useQuoteIsStale(symbol: string): boolean {
  const { store } = useFeedContext();
  useEffect(() => store.getState().retainClock(), [store]);
  return useStore(store, (s) => {
    const quote = s.quotes[symbol];
    return !!quote && (quote.stale === true || s.now - quote.lastUpdateAt > STALE_AFTER_MS);
  });
}
