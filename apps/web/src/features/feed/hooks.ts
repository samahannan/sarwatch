"use client";

import type { FeedStatus } from "@sarwatch/feed-client";
import { useEffect, useSyncExternalStore } from "react";
import { useStore } from "zustand";
import { useShallow } from "zustand/react/shallow";
import { useFeedContext } from "./feed-provider";
import type { Quote } from "./store";

/** Subscribes to a Symbol while mounted and returns its slice; undefined until the snapshot. */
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

/** When prices were last received, but only while the feed is not live; null otherwise. */
export function useOfflineSince(): number | null {
  const { store } = useFeedContext();
  return useStore(store, (s) => (s.status === "live" ? null : s.lastTickAt));
}

/** Cheaper than `useFeedStatus` for rows: does not re-render on every Tick. */
export function useIsLive(): boolean {
  const { store } = useFeedContext();
  return useStore(store, (s) => s.status === "live");
}

export const STALE_AFTER_MS = 30_000;
const STALE_CHECK_MS = 5_000;

/** True when a Symbol's last update is older than 30 s; re-checked every 5 s. */
export function useIsStale(lastUpdateAt: number | undefined): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const id = setInterval(onChange, STALE_CHECK_MS);
      return () => clearInterval(id);
    },
    () => lastUpdateAt !== undefined && Date.now() - lastUpdateAt > STALE_AFTER_MS,
    () => false,
  );
}
