import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import {
  CandlesQuerySchema,
  type CandlesResponse,
  parseClientMessage,
  type ServerMessage,
  type StocksResponse,
  StocksResponseSchema,
} from "@sarwatch/protocol";
import { type WebSocket, WebSocketServer } from "ws";
import { DEFAULT_PORT, DEFAULT_SEED, isOriginAllowed } from "./config.js";
import { limitKey } from "./ip.js";
import { findStock, MARKET } from "./market-data.js";
import { createIpRateLimiter, type RateLimitOptions, TokenBucket } from "./rate-limit.js";
import {
  bucketStart,
  CandleCache,
  candlesBetween,
  dayStats,
  priceAt,
  tradingDayStart,
} from "./simulation.js";

export { DEFAULT_PORT, resolvePort } from "./config.js";

export interface Clock {
  now(): number;
}

export interface FeedServerOptions {
  port?: number;
  seed?: string;
  allowedOrigins?: string[];
  /** Allow localhost origins (development). Default true; `main.ts` passes false in production. */
  allowLocalhost?: boolean;
  /** Read the client IP from `X-Real-IP` (set by Railway's proxy). Default false. */
  trustProxy?: boolean;
  /** Maximum Candles per /candles request. Default 400. */
  maxCandles?: number;
  /** Extra per-IP bucket for GET /candles, the costly route. Defaults: 4 requests/s, burst 10. */
  candlesRateLimit?: RateLimitOptions;
  /** Per-IP HTTP rate limit. Defaults: 20 requests/s, burst 40. */
  rateLimit?: RateLimitOptions;
  /** LRU of closed Candles. Default: a new cache of 20000 entries. */
  candleCache?: CandleCache;
  /** Limits per WebSocket client. Defaults: 10 connections per IP, 100 subscriptions, 50 messages/s burst 300. */
  socketLimits?: Partial<SocketLimits>;
  clock?: Clock;
  /** Mean gap between a Symbol's Ticks. Default 1000. */
  meanTickIntervalMs?: number;
  /** Gap between server pings. Default 10000. */
  pingIntervalMs?: number;
  /** Source of randomness for tick scheduling. Default Math.random. */
  random?: () => number;
  /** Where rejected origins are reported. Default console. */
  logger?: { warn(message: string): void };
}

export interface SocketLimits {
  connectionsPerIp: number;
  subscriptionsPerSocket: number;
  messagesPerSecond: number;
  /** Burst allowance: a reconnecting client resubscribes to the whole Market at once. */
  messageBurst: number;
}

export const DEFAULT_SOCKET_LIMITS: SocketLimits = {
  connectionsPerIp: 10,
  subscriptionsPerSocket: 100,
  messagesPerSecond: 50,
  messageBurst: 300,
};

export interface FeedServer {
  port: number;
  close(): Promise<void>;
}

const MISSED_PONGS_ALLOWED = 2;
const BURST_CHANCE = 0.08;
const BURST_GAP_MS = 60;
/** Every valid client message is well under 100 bytes; frames above this close the socket (1009). */
const MAX_PAYLOAD_BYTES = 4 * 1024;
/** 1D is 288 five-minute Candles, 1Y is 365 daily ones; nothing the UI asks for exceeds this. */
export const MAX_CANDLES = 400;
const POLICY_VIOLATION = 1008;
/** The 5Y Period plus a week of slack; bounds the cache key space of /candles. */
const MAX_LOOKBACK_MS = (5 * 365 + 7) * 86_400_000;
const MAX_LOGGED_ORIGINS = 100;
/** Cache-Control max-age in seconds per resolution (minutes). */
const CANDLE_MAX_AGE: Record<number, number> = { 5: 15, 60: 60, 240: 120, 1440: 300, 10080: 300 };

export async function createFeedServer(options: FeedServerOptions = {}): Promise<FeedServer> {
  const seed = options.seed ?? DEFAULT_SEED;
  const allowedOrigins = options.allowedOrigins ?? [];
  const allowLocalhost = options.allowLocalhost ?? true;
  const trustProxy = options.trustProxy ?? false;
  const limits = { ...DEFAULT_SOCKET_LIMITS, ...options.socketLimits };
  const maxCandles = options.maxCandles ?? MAX_CANDLES;
  const limiter = createIpRateLimiter(options.rateLimit);
  const candlesLimiter = createIpRateLimiter({
    perSecond: 4,
    burst: 10,
    ...options.candlesRateLimit,
  });
  const candleCache = options.candleCache ?? new CandleCache();
  const connectionsByIp = new Map<string, number>();
  const originOk = (origin: string) => isOriginAllowed(origin, allowedOrigins, allowLocalhost);

  /** The limiting key: `X-Real-IP` when the proxy is trusted (else the socket address), IPv6 by /64. */
  const clientIp = (req: IncomingMessage): string => {
    const header = trustProxy ? req.headers["x-real-ip"] : undefined;
    const real = (Array.isArray(header) ? header[0] : header)?.trim();
    return limitKey(real || (req.socket.remoteAddress ?? "unknown"));
  };
  const clock = options.clock ?? { now: () => Date.now() };
  const meanTickMs = options.meanTickIntervalMs ?? 1000;
  const pingMs = options.pingIntervalMs ?? 10_000;
  const random = options.random ?? Math.random;
  const logger = options.logger ?? console;
  const rejectedOrigins = new Set<string>();

  const stocksBody: StocksResponse = StocksResponseSchema.parse({
    stocks: MARKET.map(({ symbol, name }) => ({ symbol, name })),
  });

  const sockets = new Set<WebSocket>();
  const subscribers = new Map<string, Set<WebSocket>>();
  const tickers = new Map<string, { stop(): void }>();

  const send = (ws: WebSocket, msg: ServerMessage) => {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
  };

  const sendSnapshot = (ws: WebSocket, symbol: string, ts: number) => {
    const { price, open, high, low, prevClose } = dayStats(seed, symbol, ts);
    send(ws, { type: "snapshot", symbol, price, ts, open, high, low, prevClose });
  };

  const lastDay = new Map<string, number>();

  function broadcastTick(symbol: string) {
    const ts = clock.now();
    const day = tradingDayStart(ts);
    const previousDay = lastDay.get(symbol);
    lastDay.set(symbol, day);
    if (previousDay !== undefined && previousDay !== day) {
      // New Trading Day: Previous Close, open, high and low changed, so resend the snapshot.
      for (const ws of subscribers.get(symbol) ?? []) sendSnapshot(ws, symbol, ts);
      return;
    }
    const msg: ServerMessage = { type: "tick", symbol, price: priceAt(seed, symbol, ts), ts };
    for (const ws of subscribers.get(symbol) ?? []) send(ws, msg);
  }

  /** One shared scheduler per Symbol: exponential gaps with occasional 3-5 Tick bursts. */
  function startTicker(symbol: string) {
    let timer: NodeJS.Timeout | undefined;
    const schedule = (delay: number, burstLeft: number) => {
      timer = setTimeout(() => {
        broadcastTick(symbol);
        if (burstLeft > 0) return schedule(BURST_GAP_MS, burstLeft - 1);
        const burst = random() < BURST_CHANCE ? 2 + Math.floor(random() * 3) : 0;
        schedule(-Math.log(1 - random()) * meanTickMs, burst);
      }, delay);
    };
    schedule(-Math.log(1 - random()) * meanTickMs, 0);
    tickers.set(symbol, { stop: () => clearTimeout(timer) });
  }

  function subscribe(ws: WebSocket, symbol: string) {
    const set = subscribers.get(symbol) ?? new Set<WebSocket>();
    subscribers.set(symbol, set);
    set.add(ws);
    if (!tickers.has(symbol)) startTicker(symbol);
  }

  function subscriptionCount(ws: WebSocket): number {
    let n = 0;
    for (const set of subscribers.values()) if (set.has(ws)) n++;
    return n;
  }

  function unsubscribe(ws: WebSocket, symbol: string) {
    const set = subscribers.get(symbol);
    if (!set) return;
    set.delete(ws);
    if (set.size === 0) {
      subscribers.delete(symbol);
      tickers.get(symbol)?.stop();
      tickers.delete(symbol);
      lastDay.delete(symbol);
    }
  }

  /** `charge` spends a token from the socket's message budget; false means it is exhausted. */
  function handleMessage(ws: WebSocket, raw: string, charge: () => boolean) {
    if (ws.readyState !== ws.OPEN) return;
    const overBudget = () => {
      ws.close(POLICY_VIOLATION, "message rate exceeded");
    };
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      if (!charge()) return overBudget();
      return send(ws, {
        type: "error",
        code: "invalid_message",
        message: "Message is not valid JSON",
      });
    }
    const parsed = parseClientMessage(json);
    if (!parsed.success) {
      if (!charge()) return overBudget();
      return send(ws, {
        type: "error",
        code: "invalid_message",
        message: "Message does not match the protocol",
      });
    }
    const msg = parsed.data;
    // Only an unsubscribe that removes a real subscription is free (bounded by the subscription
    // cap): a client may drop and re-add the whole Market in one go, but cannot spam no-ops.
    const freeUnsubscribe = msg.type === "unsubscribe" && !!subscribers.get(msg.symbol)?.has(ws);
    if (!freeUnsubscribe && !charge()) return overBudget();
    if (msg.type === "pong") return;
    if (!findStock(msg.symbol)) {
      return send(ws, {
        type: "error",
        code: "unknown_symbol",
        message: `Unknown symbol ${msg.symbol}`,
        symbol: msg.symbol,
      });
    }
    if (msg.type === "unsubscribe") return unsubscribe(ws, msg.symbol);
    if (
      !subscribers.get(msg.symbol)?.has(ws) &&
      subscriptionCount(ws) >= limits.subscriptionsPerSocket
    ) {
      return send(ws, {
        type: "error",
        code: "too_many_subscriptions",
        message: `At most ${limits.subscriptionsPerSocket} subscriptions per connection`,
        symbol: msg.symbol,
      });
    }
    const ts = clock.now();
    sendSnapshot(ws, msg.symbol, ts);
    if (!tickers.has(msg.symbol)) lastDay.set(msg.symbol, tradingDayStart(ts));
    subscribe(ws, msg.symbol);
  }

  const cors = (req: IncomingMessage, res: ServerResponse) => {
    const origin = req.headers.origin;
    if (origin && originOk(origin)) {
      res.setHeader("access-control-allow-origin", origin);
      res.setHeader("vary", "Origin");
      res.setHeader("access-control-allow-methods", "GET, OPTIONS");
      res.setHeader("access-control-allow-headers", "content-type");
    }
  };

  const http = createServer((req, res) => {
    cors(req, res);
    const path = (req.url ?? "").split("?")[0];
    const json = (status: number, body: unknown) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(body));
    };
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      return res.end();
    }
    const ip = clientIp(req);
    let limited = limiter.check(ip);
    if (limited.ok && req.method === "GET" && path === "/candles")
      limited = candlesLimiter.check(ip);
    if (!limited.ok) {
      res.setHeader("retry-after", String(limited.retryAfterSeconds));
      return json(429, { code: "rate_limited", error: "Too many requests" });
    }
    if (req.method === "GET" && path === "/health") return json(200, { ok: true });
    if (req.method === "GET" && path === "/stocks") return json(200, stocksBody);
    if (req.method === "GET" && path === "/candles") {
      const url = new URL(req.url ?? "", "http://localhost");
      const parsed = CandlesQuerySchema.safeParse(Object.fromEntries(url.searchParams));
      if (!parsed.success) {
        return json(400, { code: "invalid_query", error: parsed.error.issues[0]?.message });
      }
      const { symbol, resolution, from } = parsed.data;
      if (!findStock(symbol)) {
        return json(404, { code: "unknown_symbol", error: `Unknown symbol ${symbol}` });
      }
      const now = clock.now();
      if (from < now - MAX_LOOKBACK_MS) {
        return json(400, {
          code: "invalid_query",
          error: "from is further back than the 5 years of history served",
        });
      }
      const to = Math.min(parsed.data.to, now);
      const bucketMs = resolution * 60_000;
      const count = Math.ceil((to - bucketStart(from, resolution)) / bucketMs);
      if (count > maxCandles) {
        return json(400, {
          code: "too_many_candles",
          error: `Range yields ${count} candles; the maximum is ${maxCandles}`,
        });
      }
      const body: CandlesResponse = {
        symbol,
        resolution,
        candles: candlesBetween(seed, symbol, from, to, resolution, now, candleCache),
      };
      res.setHeader("cache-control", `public, max-age=${CANDLE_MAX_AGE[resolution]}`);
      return json(200, body);
    }
    json(404, { error: "not found" });
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_PAYLOAD_BYTES });
  http.on("upgrade", (req, socket, head) => {
    const origin = req.headers.origin;
    if (origin && !originOk(origin)) {
      // Once per origin (bounded) so a misconfigured ALLOWED_ORIGINS is visible without log floods.
      if (!rejectedOrigins.has(origin) && rejectedOrigins.size < MAX_LOGGED_ORIGINS) {
        rejectedOrigins.add(origin);
        logger.warn(
          `rejected WebSocket upgrade from origin ${origin}; add it to ALLOWED_ORIGINS (allowed: ${
            [...(allowLocalhost ? ["localhost"] : []), ...allowedOrigins].join(", ") || "none"
          })`,
        );
      }
      socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }
    const ip = clientIp(req);
    if ((connectionsByIp.get(ip) ?? 0) >= limits.connectionsPerIp) {
      socket.write("HTTP/1.1 429 Too Many Requests\r\nRetry-After: 5\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }
    // ws drops malformed upgrades without calling back, so count only once the socket is accepted
    // (the callback runs synchronously, so the check above and this increment stay atomic).
    wss.handleUpgrade(req, socket, head, (ws) => {
      connectionsByIp.set(ip, (connectionsByIp.get(ip) ?? 0) + 1);
      wss.emit("connection", ws, req, ip);
    });
  });

  wss.on("connection", (ws: WebSocket, _req: IncomingMessage, ip: string) => {
    sockets.add(ws);
    const messages = new TokenBucket(
      limits.messagesPerSecond,
      limits.messageBurst,
      performance.now(),
    );
    let missed = 0;
    const alive = () => {
      missed = 0;
    };
    ws.on("pong", alive);
    ws.on("message", (data) => {
      alive();
      handleMessage(ws, data.toString(), () => messages.take(performance.now()));
    });
    const pinger = setInterval(() => {
      if (missed >= MISSED_PONGS_ALLOWED) return ws.terminate();
      missed++;
      send(ws, { type: "ping" });
      if (ws.readyState === ws.OPEN) ws.ping();
    }, pingMs);
    ws.on("close", () => {
      clearInterval(pinger);
      sockets.delete(ws);
      const remaining = (connectionsByIp.get(ip) ?? 1) - 1;
      if (remaining > 0) connectionsByIp.set(ip, remaining);
      else connectionsByIp.delete(ip);
      for (const symbol of [...subscribers.keys()]) unsubscribe(ws, symbol);
    });
    ws.on("error", () => ws.terminate());
  });

  await new Promise<void>((resolve) => http.listen(options.port ?? DEFAULT_PORT, resolve));
  const port = (http.address() as AddressInfo).port;

  return {
    port,
    close: () =>
      new Promise<void>((resolve) => {
        for (const ws of sockets) ws.terminate();
        for (const t of tickers.values()) t.stop();
        tickers.clear();
        wss.close();
        http.close(() => resolve());
        http.closeAllConnections();
      }),
  };
}
