import type { FeedStatus } from "@sarwatch/feed-client";
import type { SnapshotMessage, TickMessage } from "@sarwatch/protocol";
import { createStore } from "zustand/vanilla";

/** Everything the UI knows about one Symbol's price. */
export interface Quote {
  price: number;
  ts: number;
  open: number;
  high: number;
  low: number;
  prevClose: number;
  /** Client clock (ms) when this Symbol last received a snapshot or Tick. */
  lastUpdateAt: number;
}

export interface FeedState {
  quotes: Record<string, Quote | undefined>;
  status: FeedStatus;
  /** Client clock (ms) of the last snapshot or Tick on any Symbol; null before the first. */
  lastTickAt: number | null;
  setStatus(status: FeedStatus): void;
  applySnapshot(message: SnapshotMessage, now: number): void;
  applyTick(message: TickMessage, now: number): void;
}

export type FeedStore = ReturnType<typeof createFeedStore>;

export function createFeedStore() {
  return createStore<FeedState>()((set) => ({
    quotes: {},
    status: "connecting",
    lastTickAt: null,
    setStatus: (status) => set({ status }),
    applySnapshot: (m, now) =>
      set((s) => ({
        lastTickAt: now,
        quotes: {
          ...s.quotes,
          [m.symbol]: {
            price: m.price,
            ts: m.ts,
            open: m.open,
            high: m.high,
            low: m.low,
            prevClose: m.prevClose,
            lastUpdateAt: now,
          },
        },
      })),
    applyTick: (m, now) =>
      set((s) => {
        const prev = s.quotes[m.symbol];
        if (!prev) return {}; // a Tick before its snapshot carries no day figures
        return {
          lastTickAt: now,
          quotes: {
            ...s.quotes,
            [m.symbol]: {
              ...prev,
              price: m.price,
              ts: m.ts,
              high: Math.max(prev.high, m.price),
              low: Math.min(prev.low, m.price),
              lastUpdateAt: now,
            },
          },
        };
      }),
  }));
}
