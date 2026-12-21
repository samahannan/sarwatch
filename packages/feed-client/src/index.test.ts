import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FeedMessage, WebSocketLike } from "./index";
import { createFeedClient } from "./index";

class FakeSocket implements WebSocketLike {
  static all: FakeSocket[] = [];
  readyState = 0;
  sent: Record<string, unknown>[] = [];
  closed = false;
  onopen: ((e: unknown) => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onclose: ((e: unknown) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  constructor() {
    FakeSocket.all.push(this);
  }
  send(data: string) {
    this.sent.push(JSON.parse(data));
  }
  close() {
    this.closed = true;
    this.readyState = 3;
  }
  open() {
    this.readyState = 1;
    this.onopen?.({});
  }
  receive(msg: unknown) {
    this.onmessage?.({ data: typeof msg === "string" ? msg : JSON.stringify(msg) });
  }
  drop() {
    this.readyState = 3;
    this.onclose?.({});
  }
}

const snap = (symbol: string, price = 100) => ({
  type: "snapshot",
  symbol,
  price,
  ts: 1,
  open: 99,
  high: 101,
  low: 98,
  prevClose: 99,
});
const tick = (symbol: string, price: number) => ({ type: "tick", symbol, price, ts: 2 });
const last = () => FakeSocket.all[FakeSocket.all.length - 1] as FakeSocket;

function make(extra = {}) {
  return createFeedClient({
    url: "ws://x",
    createSocket: () => new FakeSocket(),
    random: () => 0.999,
    ...extra,
  });
}

beforeEach(() => {
  FakeSocket.all = [];
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("feed client", () => {
  it("connects lazily and ref-counts subscriptions", () => {
    const c = make();
    expect(FakeSocket.all).toHaveLength(0);
    const a = c.subscribe("AAPL", () => {});
    const b = c.subscribe("AAPL", () => {});
    expect(FakeSocket.all).toHaveLength(1);
    last().open();
    expect(last().sent).toEqual([{ type: "subscribe", symbol: "AAPL" }]);
    a();
    expect(last().sent).toHaveLength(1);
    b();
    b();
    expect(last().sent[1]).toEqual({ type: "unsubscribe", symbol: "AAPL" });
    expect(last().sent).toHaveLength(2);
  });

  it("delivers snapshot first, then coalesced ticks with only the last price", () => {
    const c = make();
    const got: FeedMessage[] = [];
    c.subscribe("AAPL", (m) => got.push(m));
    last().open();
    last().receive(snap("AAPL"));
    expect(got.map((m) => m.type)).toEqual(["snapshot"]);
    last().receive(tick("AAPL", 101));
    last().receive(tick("AAPL", 102));
    last().receive(tick("AAPL", 103));
    expect(got).toHaveLength(1);
    vi.advanceTimersByTime(16);
    expect(got).toHaveLength(2);
    expect(got[1]).toMatchObject({ type: "tick", price: 103 });
    expect(c.getLastTickAt()).not.toBeNull();
  });

  it("gives late subscribers the cached values", () => {
    const c = make();
    c.subscribe("AAPL", () => {});
    last().open();
    last().receive(snap("AAPL"));
    last().receive(tick("AAPL", 105));
    vi.advanceTimersByTime(16);
    const got: FeedMessage[] = [];
    c.subscribe("AAPL", (m) => got.push(m));
    expect(got.map((m) => m.type)).toEqual(["snapshot", "tick"]);
    expect(last().sent.filter((m) => m.type === "subscribe")).toHaveLength(1);
  });

  it("drops invalid messages with one warning per kind", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const c = make();
    const got: FeedMessage[] = [];
    c.subscribe("AAPL", (m) => got.push(m));
    last().open();
    last().receive("not json");
    last().receive("still not json");
    last().receive({ type: "tick", symbol: "AAPL", price: "x" });
    last().receive({ type: "tick", symbol: "AAPL", price: "y" });
    last().receive(snap("AAPL"));
    expect(warn).toHaveBeenCalledTimes(2);
    expect(got).toHaveLength(1);
  });

  it("answers ping with pong", () => {
    const c = make();
    c.subscribe("AAPL", () => {});
    last().open();
    last().receive({ type: "ping" });
    expect(last().sent).toContainEqual({ type: "pong" });
  });

  it("reconnects when pings go unanswered", () => {
    const c = make({ pongTimeoutMs: 20_000 });
    c.subscribe("AAPL", () => {});
    last().open();
    last().receive({ type: "ping" });
    vi.advanceTimersByTime(19_999);
    expect(c.getStatus()).toBe("live");
    vi.advanceTimersByTime(1);
    expect(c.getStatus()).toBe("reconnecting");
    expect(FakeSocket.all[0]?.closed).toBe(true);
  });

  it("reconnects with backoff, resubscribes and reports status in order", () => {
    const c = make({ random: () => 0.5 });
    const statuses: string[] = [];
    c.onStatusChange((s) => statuses.push(s));
    c.subscribe("AAPL", () => {});
    c.subscribe("MSFT", () => {});
    last().open();
    last().drop();
    expect(c.getStatus()).toBe("reconnecting");
    vi.advanceTimersByTime(249); // 0.5 * 500
    expect(FakeSocket.all).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(FakeSocket.all).toHaveLength(2);
    last().drop(); // never opened: attempt 2 waits 0.5 * 1000
    vi.advanceTimersByTime(499);
    expect(FakeSocket.all).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(FakeSocket.all).toHaveLength(3);
    last().open();
    expect(last().sent).toEqual([
      { type: "subscribe", symbol: "AAPL" },
      { type: "subscribe", symbol: "MSFT" },
    ]);
    expect(statuses).toEqual(["live", "reconnecting", "live"]);
  });

  it("goes offline after maxAttempts", () => {
    const c = make({ maxAttempts: 1, random: () => 0 });
    c.subscribe("AAPL", () => {});
    last().drop();
    vi.advanceTimersByTime(1);
    last().drop();
    expect(c.getStatus()).toBe("offline");
  });

  it("defaults to eight failed reconnect attempts, then only the slow retry remains", () => {
    const c = make({ random: () => 0 });
    c.subscribe("AAPL", () => {});
    for (let i = 0; i < 8; i++) {
      last().drop();
      expect(c.getStatus()).toBe("reconnecting");
      vi.advanceTimersByTime(20_000);
    }
    last().drop();
    expect(c.getStatus()).toBe("offline");
    const sockets = FakeSocket.all.length;
    vi.advanceTimersByTime(59_000);
    expect(FakeSocket.all).toHaveLength(sockets);
    // Only the slow background retry is pending.
    expect(vi.getTimerCount()).toBe(1);
    // A new subscription while offline does not reopen it either.
    c.subscribe("MSFT", () => {});
    expect(FakeSocket.all).toHaveLength(sockets);
  });

  it("keeps trying slowly while offline, once per minute, and recovers when one works", () => {
    const c = make({ maxAttempts: 0 });
    c.subscribe("AAPL", () => {});
    last().drop();
    expect(c.getStatus()).toBe("offline");
    const sockets = FakeSocket.all.length;
    vi.advanceTimersByTime(60_000);
    expect(FakeSocket.all).toHaveLength(sockets + 1);
    expect(c.getStatus()).toBe("offline");
    last().drop(); // the slow attempt failed: another minute
    vi.advanceTimersByTime(59_999);
    expect(FakeSocket.all).toHaveLength(sockets + 1);
    vi.advanceTimersByTime(1);
    expect(FakeSocket.all).toHaveLength(sockets + 2);
    last().open();
    expect(c.getStatus()).toBe("live");
    expect(last().sent).toEqual([{ type: "subscribe", symbol: "AAPL" }]);
    expect(vi.getTimerCount()).toBe(1); // only the watchdog
  });

  it("close() cancels the slow background retry", () => {
    const c = make({ maxAttempts: 0 });
    c.subscribe("AAPL", () => {});
    last().drop();
    c.close();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(120_000);
    expect(FakeSocket.all).toHaveLength(1);
  });

  it("retry() reconnects at once from offline, skipping the backoff, and resubscribes", () => {
    const c = make({ maxAttempts: 0 });
    const statuses: string[] = [];
    c.onStatusChange((s) => statuses.push(s));
    c.subscribe("AAPL", () => {});
    last().drop();
    expect(c.getStatus()).toBe("offline");
    c.retry();
    expect(c.getStatus()).toBe("reconnecting");
    expect(FakeSocket.all).toHaveLength(2);
    last().open();
    expect(c.getStatus()).toBe("live");
    expect(last().sent).toEqual([{ type: "subscribe", symbol: "AAPL" }]);
    expect(statuses).toEqual(["offline", "reconnecting", "live"]);
  });

  it("retry() while waiting out a backoff reconnects now and cancels the timer", () => {
    const c = make();
    c.subscribe("AAPL", () => {});
    last().open();
    last().drop();
    expect(FakeSocket.all).toHaveLength(1);
    c.retry();
    expect(FakeSocket.all).toHaveLength(2);
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(60_000);
    expect(FakeSocket.all).toHaveLength(2);
  });

  it("retry() gives a fresh attempt budget", () => {
    const c = make({ maxAttempts: 1, random: () => 0 });
    c.subscribe("AAPL", () => {});
    last().drop();
    vi.advanceTimersByTime(1);
    last().drop();
    expect(c.getStatus()).toBe("offline");
    c.retry();
    last().drop();
    expect(c.getStatus()).toBe("reconnecting");
  });

  it("retry() does nothing while live, before any subscription, or after close()", () => {
    const c = make();
    c.retry();
    expect(FakeSocket.all).toHaveLength(0);
    c.subscribe("AAPL", () => {});
    last().open();
    c.retry();
    expect(FakeSocket.all).toHaveLength(1);
    expect(last().closed).toBe(false);
    c.close();
    c.retry();
    expect(FakeSocket.all).toHaveLength(1);
  });

  describe("browser events", () => {
    let win = new EventTarget();
    let doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
    beforeEach(() => {
      win = new EventTarget();
      doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
      vi.stubGlobal("addEventListener", win.addEventListener.bind(win));
      vi.stubGlobal("removeEventListener", win.removeEventListener.bind(win));
      vi.stubGlobal("document", doc);
    });
    afterEach(() => vi.unstubAllGlobals());

    function dropped() {
      const c = make();
      c.subscribe("AAPL", () => {});
      last().open();
      last().drop();
      return c;
    }

    it("reconnects at once on the online event", () => {
      const c = dropped();
      expect(FakeSocket.all).toHaveLength(1);
      win.dispatchEvent(new Event("online"));
      expect(FakeSocket.all).toHaveLength(2);
      last().open();
      expect(c.getStatus()).toBe("live");
    });

    it("reconnects when the tab becomes visible, not when it is hidden", () => {
      dropped();
      doc.visibilityState = "hidden";
      doc.dispatchEvent(new Event("visibilitychange"));
      expect(FakeSocket.all).toHaveLength(1);
      doc.visibilityState = "visible";
      doc.dispatchEvent(new Event("visibilitychange"));
      expect(FakeSocket.all).toHaveLength(2);
    });

    it("lets a handshake in progress finish when the tab becomes visible; Retry now replaces it", () => {
      const c = dropped();
      win.dispatchEvent(new Event("online")); // second socket, still opening
      expect(FakeSocket.all).toHaveLength(2);
      doc.dispatchEvent(new Event("visibilitychange"));
      win.dispatchEvent(new Event("online"));
      expect(FakeSocket.all).toHaveLength(2);
      c.retry();
      expect(FakeSocket.all).toHaveLength(3);
      last().open();
      expect(c.getStatus()).toBe("live");
    });

    it("leaves a live connection alone", () => {
      make().subscribe("AAPL", () => {});
      last().open();
      win.dispatchEvent(new Event("online"));
      doc.dispatchEvent(new Event("visibilitychange"));
      expect(FakeSocket.all).toHaveLength(1);
    });

    it("recovers from offline on online", () => {
      const c = make({ maxAttempts: 0 });
      c.subscribe("AAPL", () => {});
      last().drop();
      expect(c.getStatus()).toBe("offline");
      win.dispatchEvent(new Event("online"));
      expect(FakeSocket.all).toHaveLength(2);
    });

    it("stops listening after close()", () => {
      const c = dropped();
      c.close();
      win.dispatchEvent(new Event("online"));
      expect(FakeSocket.all).toHaveLength(1);
    });
  });

  it("close() goes offline and clears timers", () => {
    const c = make();
    c.subscribe("AAPL", () => {});
    last().open();
    last().receive(tick("AAPL", 1));
    c.close();
    expect(c.getStatus()).toBe("offline");
    expect(last().closed).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    c.subscribe("AAPL", () => {});
    expect(FakeSocket.all).toHaveLength(1);
  });

  it("starts in connecting status", () => {
    expect(make().getStatus()).toBe("connecting");
  });

  it("warns about a kind again after a reconnect", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const c = make({ random: () => 0 });
    c.subscribe("AAPL", () => {});
    last().open();
    last().receive("not json");
    last().receive("not json");
    expect(warn).toHaveBeenCalledTimes(1);
    last().drop();
    vi.advanceTimersByTime(1);
    last().open();
    last().receive("not json");
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("does not resubscribe a Symbol that was unsubscribed while reconnecting", () => {
    const c = make({ random: () => 0 });
    const offAapl = c.subscribe("AAPL", () => {});
    c.subscribe("MSFT", () => {});
    last().open();
    last().drop();
    expect(c.getStatus()).toBe("reconnecting");
    offAapl();
    vi.advanceTimersByTime(1);
    last().open();
    expect(last().sent).toEqual([{ type: "subscribe", symbol: "MSFT" }]);
  });

  it("flushes on requestAnimationFrame when it is available", () => {
    const frames: Array<() => void> = [];
    vi.stubGlobal("requestAnimationFrame", (cb: () => void) => frames.push(cb));
    vi.stubGlobal("cancelAnimationFrame", () => {});
    try {
      const c = make();
      const got: FeedMessage[] = [];
      c.subscribe("AAPL", (m) => got.push(m));
      last().open();
      last().receive(snap("AAPL"));
      last().receive(tick("AAPL", 101));
      last().receive(tick("AAPL", 102));
      vi.advanceTimersByTime(100); // the setTimeout fallback must not be used
      expect(got).toHaveLength(1);
      expect(frames).toHaveLength(1);
      frames[0]?.();
      expect(got).toHaveLength(2);
      expect(got[1]).toMatchObject({ type: "tick", price: 102 });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
