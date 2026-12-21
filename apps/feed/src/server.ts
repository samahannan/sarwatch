import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import {
  parseClientMessage,
  type ServerMessage,
  type StocksResponse,
  StocksResponseSchema,
} from "@sarwatch/protocol";
import { type WebSocket, WebSocketServer } from "ws";
import { DEFAULT_PORT, DEFAULT_SEED, isOriginAllowed } from "./config.js";
import { findStock, MARKET } from "./market-data.js";
import { dayStats, priceAt, tradingDayStart } from "./simulation.js";

export { DEFAULT_PORT, resolvePort } from "./config.js";

export interface Clock {
  now(): number;
}

export interface FeedServerOptions {
  port?: number;
  seed?: string;
  allowedOrigins?: string[];
  clock?: Clock;
  /** Mean gap between a Symbol's Ticks. Default 1000. */
  meanTickIntervalMs?: number;
  /** Gap between server pings. Default 10000. */
  pingIntervalMs?: number;
  /** Source of randomness for tick scheduling. Default Math.random. */
  random?: () => number;
}

export interface FeedServer {
  port: number;
  close(): Promise<void>;
}

const MISSED_PONGS_ALLOWED = 2;
const BURST_CHANCE = 0.08;
const BURST_GAP_MS = 60;
const MAX_PAYLOAD_BYTES = 64 * 1024;

export async function createFeedServer(options: FeedServerOptions = {}): Promise<FeedServer> {
  const seed = options.seed ?? DEFAULT_SEED;
  const allowedOrigins = options.allowedOrigins ?? [];
  const clock = options.clock ?? { now: () => Date.now() };
  const meanTickMs = options.meanTickIntervalMs ?? 1000;
  const pingMs = options.pingIntervalMs ?? 10_000;
  const random = options.random ?? Math.random;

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

  function handleMessage(ws: WebSocket, raw: string) {
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      return send(ws, {
        type: "error",
        code: "invalid_message",
        message: "Message is not valid JSON",
      });
    }
    const parsed = parseClientMessage(json);
    if (!parsed.success) {
      return send(ws, {
        type: "error",
        code: "invalid_message",
        message: "Message does not match the protocol",
      });
    }
    const msg = parsed.data;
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
    const ts = clock.now();
    sendSnapshot(ws, msg.symbol, ts);
    if (!tickers.has(msg.symbol)) lastDay.set(msg.symbol, tradingDayStart(ts));
    subscribe(ws, msg.symbol);
  }

  const cors = (req: IncomingMessage, res: ServerResponse) => {
    const origin = req.headers.origin;
    if (origin && isOriginAllowed(origin, allowedOrigins)) {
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
    if (req.method === "GET" && path === "/health") return json(200, { ok: true });
    if (req.method === "GET" && path === "/stocks") return json(200, stocksBody);
    json(404, { error: "not found" });
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_PAYLOAD_BYTES });
  http.on("upgrade", (req, socket, head) => {
    const origin = req.headers.origin;
    if (origin && !isOriginAllowed(origin, allowedOrigins)) {
      socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
  });

  wss.on("connection", (ws: WebSocket) => {
    sockets.add(ws);
    let missed = 0;
    const alive = () => {
      missed = 0;
    };
    ws.on("pong", alive);
    ws.on("message", (data) => {
      alive();
      handleMessage(ws, data.toString());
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
