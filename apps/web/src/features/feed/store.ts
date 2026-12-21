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
  /**
   * Set when nobody is subscribed to the Symbol any more, so the price is no longer being
   * maintained. It stays on screen (dimmed) until the next snapshot or Tick clears the flag.
   */
  stale?: boolean;
}

export interface FeedState {
  quotes: Record<string, Quote | undefined>;
  status: FeedStatus;
  /** Client clock (ms) of the last snapshot or Tick on any Symbol; null before the first. */
  lastTickAt: number | null;
  setStatus(status: FeedStatus): void;
  applySnapshot(message: SnapshotMessage, now: number): void;
  applyTick(message: TickMessage, now: number): void;
  /** Keep a Symbol's last quote but flag it stale: it is no longer subscribed. */
  markStale(symbol: string): void;
  /** Shared staleness clock (ms): ticks every `STALE_CHECK_MS` while at least one reader holds it. */
  now: number;
  /** Start the clock if it is not running; returns the release. One interval however many readers. */
  retainClock(): () => void;
}

export const STALE_CHECK_MS = 5_000;

const DAY_MS = 24 * 60 * 60 * 1000;
/** Trading Day (00:00 UTC) containing an instant; see ADR-0007. */
const tradingDay = (ts: number) => Math.floor(ts / DAY_MS);

export type FeedStore = ReturnType<typeof createFeedStore>;

export function createFeedStore(clock: () => number = Date.now) {
  return createStore<FeedState>()((set) => {
    let readers = 0;
    let interval: ReturnType<typeof setInterval> | null = null;
    return {
      quotes: {},
      status: "connecting",
      lastTickAt: null,
      now: clock(),
      setStatus: (status) => set({ status }),
      retainClock: () => {
        readers += 1;
        if (readers === 1) {
          set({ now: clock() });
          interval = setInterval(() => set({ now: clock() }), STALE_CHECK_MS);
        }
        let held = true;
        return () => {
          if (!held) return;
          held = false;
          readers -= 1;
          if (readers === 0 && interval) {
            clearInterval(interval);
            interval = null;
          }
        };
      },
      markStale: (symbol) =>
        set((s) => {
          const quote = s.quotes[symbol];
          if (!quote || quote.stale) return {};
          return { quotes: { ...s.quotes, [symbol]: { ...quote, stale: true } } };
        }),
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
          // High and low only extend within the Trading Day of the snapshot; a Tick from a later
          // day leaves them alone until that day's snapshot arrives and resets them.
          const sameDay = tradingDay(m.ts) === tradingDay(prev.ts);
          const { stale: _stale, ...live } = prev; // a Tick means it is maintained again
          return {
            lastTickAt: now,
            quotes: {
              ...s.quotes,
              [m.symbol]: {
                ...live,
                price: m.price,
                ts: m.ts,
                high: sameDay ? Math.max(prev.high, m.price) : prev.high,
                low: sameDay ? Math.min(prev.low, m.price) : prev.low,
                lastUpdateAt: now,
              },
            },
          };
        }),
    };
  });
}
