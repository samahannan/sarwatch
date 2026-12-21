import type { SnapshotMessage, TickMessage } from "@sarwatch/protocol";
import { parseServerMessage } from "@sarwatch/protocol";

export type FeedStatus = "connecting" | "live" | "reconnecting" | "offline";
export type FeedMessage = SnapshotMessage | TickMessage;
export type FeedListener = (message: FeedMessage) => void;

/** The subset of the WebSocket interface the client uses, so a fake can be injected. */
export interface WebSocketLike {
  readonly readyState: number;
  send(data: string): void;
  close(): void;
  onopen: ((event: unknown) => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: ((event: unknown) => void) | null;
  onerror: ((event: unknown) => void) | null;
}

export interface BackoffOptions {
  initialMs?: number;
  factor?: number;
  maxMs?: number;
}

export interface FeedClientOptions {
  url: string;
  createSocket?: (url: string) => WebSocketLike;
  backoff?: BackoffOptions;
  /** Silence longer than this (two missed 10 s server pings plus slack) counts as a dead connection. */
  pongTimeoutMs?: number;
  /**
   * Failed reconnect attempts before giving up and going `offline`. Default: 8. While offline it
   * tries only once every `offlineRetryMs`, or at once when the browser goes `online`, the tab
   * becomes visible again or `retry()` is called.
   */
  maxAttempts?: number;
  /** Pause between the slow background attempts while `offline`. Default 60 s. */
  offlineRetryMs?: number;
  /** Source of randomness for jitter, in [0, 1). */
  random?: () => number;
  now?: () => number;
}

export interface FeedClient {
  subscribe(symbol: string, listener: FeedListener): () => void;
  getStatus(): FeedStatus;
  onStatusChange(listener: (status: FeedStatus) => void): () => void;
  getLastTickAt(): number | null;
  connect(): void;
  /**
   * Reconnect now, skipping any backoff wait, with a fresh attempt budget. A no-op while live or
   * after `close()`. The browser's `online` event and the tab becoming visible call this too.
   */
  retry(): void;
  close(): void;
}

const OPEN = 1;
const DEFAULT_MAX_ATTEMPTS = 8;
const FLUSH_FALLBACK_MS = 16;

export function createFeedClient(options: FeedClientOptions): FeedClient {
  const {
    url,
    createSocket = (u: string) => new WebSocket(u) as unknown as WebSocketLike,
    pongTimeoutMs = 25_000,
    maxAttempts = DEFAULT_MAX_ATTEMPTS,
    offlineRetryMs = 60_000,
    random = Math.random,
    now = Date.now,
  } = options;
  const initialMs = options.backoff?.initialMs ?? 500;
  const factor = options.backoff?.factor ?? 2;
  const maxMs = options.backoff?.maxMs ?? 15_000;

  let status: FeedStatus = "connecting";
  let socket: WebSocketLike | null = null;
  let isOpen = false;
  let closed = false;
  /** True once `maxAttempts` failed: only the slow timer, browser events and `retry()` reconnect. */
  let gaveUp = false;
  let attempts = 0;
  let lastTickAt: number | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let slowTimer: ReturnType<typeof setTimeout> | null = null;
  let watchdogTimer: ReturnType<typeof setTimeout> | null = null;
  let flushHandle: { cancel: () => void } | null = null;

  const listeners = new Map<string, Set<FeedListener>>();
  const lastSnapshot = new Map<string, SnapshotMessage>();
  const lastTick = new Map<string, TickMessage>();
  const pendingTicks = new Map<string, TickMessage>();
  const statusListeners = new Set<(status: FeedStatus) => void>();
  const warned = new Set<string>();

  function setStatus(next: FeedStatus) {
    if (next === status) return;
    status = next;
    for (const l of [...statusListeners]) l(next);
  }

  function warnOnce(kind: string, detail: string) {
    if (warned.has(kind)) return;
    warned.add(kind);
    console.warn(`[feed-client] dropped ${kind} message: ${detail}`);
  }

  function send(message: object) {
    if (socket && isOpen && socket.readyState === OPEN) socket.send(JSON.stringify(message));
  }

  function deliver(symbol: string, message: FeedMessage) {
    const set = listeners.get(symbol);
    if (!set) return;
    for (const l of [...set]) l(message);
  }

  function scheduleFlush() {
    if (flushHandle) return;
    const raf = (globalThis as { requestAnimationFrame?: (cb: () => void) => number })
      .requestAnimationFrame;
    const caf = (globalThis as { cancelAnimationFrame?: (id: number) => void })
      .cancelAnimationFrame;
    if (raf && caf) {
      const id = raf(flush);
      flushHandle = { cancel: () => caf(id) };
    } else {
      const id = setTimeout(flush, FLUSH_FALLBACK_MS);
      flushHandle = { cancel: () => clearTimeout(id) };
    }
  }

  function flush() {
    flushHandle = null;
    const batch = [...pendingTicks];
    pendingTicks.clear();
    for (const [symbol, tick] of batch) deliver(symbol, tick);
  }

  function armWatchdog() {
    if (watchdogTimer) clearTimeout(watchdogTimer);
    watchdogTimer = setTimeout(() => disconnected(), pongTimeoutMs);
  }

  function handleMessage(data: unknown) {
    armWatchdog();
    let json: unknown;
    try {
      json = JSON.parse(String(data));
    } catch {
      warnOnce("non-json", "frame is not valid JSON");
      return;
    }
    const parsed = parseServerMessage(json);
    if (!parsed.success) {
      const type = (json as { type?: unknown } | null)?.type;
      warnOnce(typeof type === "string" ? type : "unknown", parsed.error.message);
      return;
    }
    const msg = parsed.data;
    switch (msg.type) {
      case "ping":
        send({ type: "pong" });
        return;
      case "snapshot":
        if (!listeners.has(msg.symbol)) return;
        lastTickAt = now();
        lastSnapshot.set(msg.symbol, msg);
        lastTick.delete(msg.symbol);
        pendingTicks.delete(msg.symbol);
        deliver(msg.symbol, msg);
        return;
      case "tick":
        if (!listeners.has(msg.symbol)) return;
        lastTickAt = now();
        lastTick.set(msg.symbol, msg);
        pendingTicks.set(msg.symbol, msg);
        scheduleFlush();
        return;
      default:
        return; // pong and error carry nothing for listeners
    }
  }

  function teardownSocket() {
    if (watchdogTimer) clearTimeout(watchdogTimer);
    watchdogTimer = null;
    const s = socket;
    socket = null;
    isOpen = false;
    if (s) {
      s.onopen = s.onmessage = s.onclose = s.onerror = null;
      try {
        s.close();
      } catch {
        // already closed
      }
    }
  }

  function disconnected() {
    if (closed) return;
    teardownSocket();
    if (attempts >= maxAttempts) {
      gaveUp = true;
      setStatus("offline");
      // Not for ever: one slow attempt per interval. A failure lands back here and reschedules.
      if (slowTimer) clearTimeout(slowTimer);
      slowTimer = setTimeout(() => {
        slowTimer = null;
        if (!closed && gaveUp && !socket) open();
      }, offlineRetryMs);
      return;
    }
    setStatus("reconnecting");
    const ceiling = Math.min(maxMs, initialMs * factor ** attempts);
    attempts += 1;
    reconnectTimer = setTimeout(open, Math.floor(random() * ceiling));
  }

  function open() {
    reconnectTimer = null;
    if (closed) return;
    const s = createSocket(url);
    socket = s;
    s.onopen = () => {
      if (socket !== s) return;
      isOpen = true;
      attempts = 0;
      gaveUp = false;
      warned.clear(); // warn once per kind per connection
      setStatus("live");
      armWatchdog();
      for (const symbol of listeners.keys()) send({ type: "subscribe", symbol });
    };
    s.onmessage = (event) => {
      if (socket === s) handleMessage(event.data);
    };
    s.onclose = s.onerror = () => {
      if (socket === s) disconnected();
    };
  }

  function connect() {
    if (closed || gaveUp || socket || reconnectTimer) return;
    open();
  }

  /**
   * Reconnect now. `force` is the user's Retry now: it replaces even a socket that is still
   * opening. The browser events are not forced, so returning to the tab during a slow handshake
   * lets that handshake finish instead of starting over.
   */
  function retry(force: boolean) {
    if (closed || isOpen) return;
    // Only a client that has connected (or tried to) has anything to retry.
    if (!socket && !reconnectTimer && !gaveUp && listeners.size === 0) return;
    if (socket && !force) {
      // A handshake is under way: give it a fresh attempt budget and let it finish.
      attempts = 0;
      gaveUp = false;
      return;
    }
    if (reconnectTimer) clearTimeout(reconnectTimer);
    reconnectTimer = null;
    if (slowTimer) clearTimeout(slowTimer);
    slowTimer = null;
    teardownSocket();
    attempts = 0;
    gaveUp = false;
    // A dropped feed reads as reconnecting while the new attempt is under way.
    if (status === "offline") setStatus("reconnecting");
    open();
  }

  // Coming back online, or the user returning to the tab, is the moment a retry is most likely to
  // work, so do not wait out the backoff. The globals are absent in Node, so this is a no-op there.
  const g = globalThis as {
    addEventListener?: (type: string, listener: () => void) => void;
    removeEventListener?: (type: string, listener: () => void) => void;
    document?: {
      visibilityState?: string;
      addEventListener?: (type: string, listener: () => void) => void;
      removeEventListener?: (type: string, listener: () => void) => void;
    };
  };
  const onVisibility = () => {
    if (g.document?.visibilityState === "visible") retry(false);
  };
  const onOnline = () => retry(false);
  g.addEventListener?.("online", onOnline);
  g.document?.addEventListener?.("visibilitychange", onVisibility);

  return {
    subscribe(symbol, listener) {
      if (closed) return () => {};
      let set = listeners.get(symbol);
      if (!set) {
        set = new Set();
        listeners.set(symbol, set);
        set.add(listener);
        connect();
        send({ type: "subscribe", symbol });
      } else {
        set.add(listener);
        const snap = lastSnapshot.get(symbol);
        if (snap) listener(snap);
        const tick = lastTick.get(symbol);
        if (tick) listener(tick);
      }
      let active = true;
      return () => {
        if (!active) return;
        active = false;
        const current = listeners.get(symbol);
        if (!current) return;
        current.delete(listener);
        if (current.size === 0) {
          listeners.delete(symbol);
          lastSnapshot.delete(symbol);
          lastTick.delete(symbol);
          pendingTicks.delete(symbol);
          send({ type: "unsubscribe", symbol });
        }
      };
    },
    getStatus: () => status,
    onStatusChange(listener) {
      statusListeners.add(listener);
      return () => statusListeners.delete(listener);
    },
    getLastTickAt: () => lastTickAt,
    connect,
    retry: () => retry(true),
    close() {
      closed = true;
      g.removeEventListener?.("online", onOnline);
      g.document?.removeEventListener?.("visibilitychange", onVisibility);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      reconnectTimer = null;
      if (slowTimer) clearTimeout(slowTimer);
      slowTimer = null;
      flushHandle?.cancel();
      flushHandle = null;
      pendingTicks.clear();
      teardownSocket();
      setStatus("offline");
    },
  };
}
