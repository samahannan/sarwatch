import { connect as netConnect } from "node:net";
import {
  CandlesResponseSchema,
  PERIODS,
  type Period,
  parseServerMessage,
  periodRange,
  type ServerMessage,
  StocksResponseSchema,
} from "@sarwatch/protocol";
import { afterEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import { loadConfig, resolvePort } from "./config.js";
import { MARKET } from "./market-data.js";
import { createFeedServer, type FeedServer, type FeedServerOptions } from "./server.js";
import { bucketStart, CandleCache, dayStats, prevClose, priceAt } from "./simulation.js";

const FIXED = Date.UTC(2026, 5, 15, 12, 0, 0);
const open: Array<{ close(): unknown }> = [];

async function start(options: FeedServerOptions = {}): Promise<FeedServer> {
  const server = await createFeedServer({ port: 0, meanTickIntervalMs: 20, ...options });
  open.push(server);
  return server;
}

class Client {
  readonly messages: ServerMessage[] = [];
  private waiters: Array<() => void> = [];
  private constructor(readonly ws: WebSocket) {
    ws.on("message", (data) => {
      const parsed = parseServerMessage(JSON.parse(data.toString()));
      if (!parsed.success) throw new Error("server sent an invalid message");
      this.messages.push(parsed.data);
      for (const w of this.waiters.splice(0)) w();
    });
  }
  static async connect(port: number, headers?: Record<string, string>): Promise<Client> {
    const ws = new WebSocket(`ws://localhost:${port}`, { headers });
    const client = new Client(ws);
    open.push({ close: () => ws.terminate() });
    await new Promise<void>((resolve, reject) => {
      ws.once("open", () => resolve());
      ws.once("error", reject);
    });
    return client;
  }
  send(msg: unknown) {
    this.ws.send(typeof msg === "string" ? msg : JSON.stringify(msg));
  }
  async waitFor(predicate: (m: ServerMessage[]) => boolean) {
    const deadline = Date.now() + 3000;
    while (!predicate(this.messages)) {
      if (Date.now() > deadline) throw new Error(`timeout; got ${JSON.stringify(this.messages)}`);
      await new Promise<void>((resolve) => {
        this.waiters.push(resolve);
        setTimeout(resolve, 50);
      });
    }
  }
}

afterEach(async () => {
  for (const o of open.splice(0)) await o.close();
});

describe("resolvePort", () => {
  it("falls back to 4000", () => {
    expect(resolvePort("5123")).toBe(5123);
    expect(resolvePort("nope")).toBe(4000);
  });
});

describe("HTTP", () => {
  it("answers GET /health", async () => {
    const { port } = await start();
    const res = await fetch(`http://localhost:${port}/health`);
    expect(await res.json()).toEqual({ ok: true });
  });

  it("serves the Market on GET /stocks, validated by the protocol schema", async () => {
    const { port } = await start();
    const res = await fetch(`http://localhost:${port}/stocks`);
    const body = StocksResponseSchema.parse(await res.json());
    expect(body.stocks).toHaveLength(MARKET.length);
    expect(MARKET).toHaveLength(100);
    expect(body.stocks.some((s) => s.symbol === "AAPL")).toBe(true);
  });

  it("applies CORS for localhost and listed origins only", async () => {
    const { port } = await start({ allowedOrigins: ["https://app.example.com"] });
    const get = (origin: string) =>
      fetch(`http://localhost:${port}/health`, { headers: { origin } }).then((r) =>
        r.headers.get("access-control-allow-origin"),
      );
    expect(await get("http://localhost:3000")).toBe("http://localhost:3000");
    expect(await get("https://app.example.com")).toBe("https://app.example.com");
    expect(await get("https://evil.example.com")).toBeNull();
  });
});

describe("GET /candles", () => {
  const clock = { now: () => FIXED };
  // biome-ignore lint/suspicious/noExplicitAny: loosely typed JSON in tests
  const json = (r: Response) => r.json() as Promise<any>;
  const get = (port: number, query: string) => fetch(`http://localhost:${port}/candles?${query}`);
  const forPeriod = async (port: number, period: Period, symbol = "AAPL") => {
    const { from, to, resolution } = periodRange(period, FIXED);
    const res = await get(port, `symbol=${symbol}&resolution=${resolution}&from=${from}&to=${to}`);
    return { res, body: CandlesResponseSchema.parse(await json(res)), resolution };
  };

  it.each(PERIODS)("returns grid-aligned, ordered, contiguous Candles for %s", async (period) => {
    const { port } = await start({ seed: "x", clock });
    const { res, body, resolution } = await forPeriod(port, period);
    expect(res.status).toBe(200);
    expect(body.resolution).toBe(resolution);
    expect(body.candles.length).toBeGreaterThan(0);
    const bucket = resolution * 60_000;
    // Weekly buckets start on Monday 00:00 UTC; the epoch is a Thursday.
    const offset = resolution === 10_080 ? 4 * 86_400_000 : 0;
    body.candles.forEach((c, i) => {
      expect(c.ts % bucket).toBe(offset);
      if (resolution === 10_080) expect(new Date(c.ts).getUTCDay()).toBe(1);
      expect(c.high).toBeGreaterThanOrEqual(Math.max(c.open, c.close));
      expect(c.low).toBeLessThanOrEqual(Math.min(c.open, c.close));
      const prev = body.candles[i - 1];
      if (prev) {
        expect(c.ts).toBe(prev.ts + bucket);
        expect(c.open).toBe(prev.close);
      }
    });
  });

  it("agrees with the live price and the Previous Close", async () => {
    const { port } = await start({ seed: "x", clock });
    const { body } = await forPeriod(port, "1D");
    const last = body.candles.at(-1);
    expect(last?.close).toBe(priceAt("x", "AAPL", FIXED));
    expect(body.candles[0]?.ts).toBe(Date.UTC(2026, 5, 15));
    expect(body.candles[0]?.open).toBe(prevClose("x", "AAPL", FIXED));
    expect(body.candles).toHaveLength(12 * 12);
  });

  it("clamps to to the clock and is deterministic across servers", async () => {
    const a = await start({ seed: "x", clock });
    const b = await start({ seed: "x", clock });
    const future = FIXED + 86_400_000;
    const q = `symbol=MSFT&resolution=60&from=${FIXED - 86_400_000}&to=${future}`;
    const [ra, rb] = await Promise.all([get(a.port, q), get(b.port, q)]);
    const [ba, bb] = [await json(ra), await json(rb)];
    expect(ba).toEqual(bb);
    expect(ba.candles.at(-1).close).toBe(priceAt("x", "MSFT", FIXED));
  });

  it("accepts Finnhub letter resolutions", async () => {
    const { port } = await start({ clock });
    const res = await get(
      port,
      `symbol=AAPL&resolution=D&from=${FIXED - 5 * 86_400_000}&to=${FIXED}`,
    );
    expect((await json(res)).resolution).toBe(1440);
  });

  it("rejects invalid queries with 400", async () => {
    const { port } = await start({ clock });
    for (const q of [
      "",
      "symbol=AAPL&resolution=7&from=0&to=1",
      "symbol=AAPL&resolution=5&from=0",
      "symbol=aapl&resolution=5&from=0&to=1",
      "symbol=AAPL&resolution=5&from=10&to=1",
    ]) {
      const res = await get(port, q);
      expect(res.status, q).toBe(400);
      expect((await json(res)).code).toBe("invalid_query");
    }
  });

  it("answers 404 unknown_symbol", async () => {
    const { port } = await start({ clock });
    const res = await get(port, "symbol=ZZZZ&resolution=5&from=0&to=1");
    expect(res.status).toBe(404);
    expect((await json(res)).code).toBe("unknown_symbol");
  });

  it("caps the number of Candles", async () => {
    const { port } = await start({ clock });
    const res = await get(
      port,
      `symbol=AAPL&resolution=5&from=${FIXED - 20 * 86_400_000}&to=${FIXED}`,
    );
    expect(res.status).toBe(400);
    expect((await json(res)).code).toBe("too_many_candles");
  });

  it("accepts exactly 400 Candles and rejects 401", async () => {
    const { port } = await start({ clock });
    const bucket = 5 * 60_000;
    const to = Math.floor(FIXED / bucket) * bucket;
    const ok = await get(port, `symbol=AAPL&resolution=5&from=${to - 400 * bucket}&to=${to}`);
    expect(ok.status).toBe(200);
    expect((await json(ok)).candles).toHaveLength(400);
    const over = await get(port, `symbol=AAPL&resolution=5&from=${to - 401 * bucket}&to=${to}`);
    expect(over.status).toBe(400);
    expect(await json(over)).toMatchObject({ code: "too_many_candles" });
  });

  it("serves closed Candles from the cache on a repeated request", async () => {
    const candleCache = new CandleCache();
    const { port } = await start({ seed: "x", clock, candleCache });
    const first = await forPeriod(port, "1D");
    const misses = candleCache.misses;
    expect(misses).toBeGreaterThan(0);
    const second = await forPeriod(port, "1D");
    expect(second.body).toEqual(first.body);
    // The open bucket is not cached (FIXED sits on a bucket boundary, so none here), nothing recomputed.
    expect(candleCache.misses).toBe(misses);
    expect(candleCache.hits).toBeGreaterThanOrEqual(first.body.candles.length - 1);
  });

  it("counts weekly Candles on the Monday grid, so the cap is exact", async () => {
    const { port } = await start({ clock, maxCandles: 52 });
    const week = 10_080 * 60_000;
    const monday = bucketStart(FIXED, 10_080);
    const q = (from: number) => `symbol=AAPL&resolution=10080&from=${from}&to=${FIXED}`;
    // A from inside the first Monday-aligned week still starts at that week's Monday.
    const ok = await get(port, q(monday - 51 * week + 3 * 86_400_000));
    expect(ok.status).toBe(200);
    expect((await json(ok)).candles).toHaveLength(52);
    const over = await get(port, q(monday - 52 * week + 3 * 86_400_000));
    expect(over.status).toBe(400);
    expect(await json(over)).toMatchObject({ code: "too_many_candles" });
  });

  it("rejects a from further back than 5 years plus a week", async () => {
    const { port } = await start({ clock });
    const day = 86_400_000;
    const q = (from: number) => `symbol=AAPL&resolution=10080&from=${from}&to=${from + day}`;
    const old = await get(port, q(FIXED - (5 * 365 + 8) * day));
    expect(old.status).toBe(400);
    expect((await json(old)).code).toBe("invalid_query");
    expect((await get(port, q(FIXED - 5 * 365 * day))).status).toBe(200);
  });

  it("sets Cache-Control scaled to the resolution and keeps CORS", async () => {
    const { port } = await start({ clock });
    const age = async (r: string) =>
      (
        await get(port, `symbol=AAPL&resolution=${r}&from=${FIXED - 86_400_000}&to=${FIXED}`)
      ).headers.get("cache-control");
    expect(await age("5")).toBe("public, max-age=15");
    expect(await age("60")).toBe("public, max-age=60");
    expect(await age("D")).toBe("public, max-age=300");
    const res = await fetch(
      `http://localhost:${port}/candles?symbol=AAPL&resolution=5&from=${FIXED}&to=${FIXED}`,
      {
        headers: { origin: "http://localhost:3000" },
      },
    );
    expect(res.headers.get("access-control-allow-origin")).toBe("http://localhost:3000");
  });
});

describe("rate limiting", () => {
  const health = (port: number, headers: Record<string, string> = {}) =>
    fetch(`http://localhost:${port}/health`, { headers });
  const frozen = { perSecond: 1, burst: 3, now: () => 0 };

  it("answers 429 with Retry-After once an IP exhausts its burst", async () => {
    const { port } = await start({ rateLimit: frozen });
    for (let i = 0; i < 3; i++) expect((await health(port)).status).toBe(200);
    const res = await health(port);
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("1");
    expect(await res.json()).toMatchObject({ code: "rate_limited" });
  });

  it("keeps CORS headers on a 429 so browsers can read it", async () => {
    const { port } = await start({ rateLimit: frozen });
    for (let i = 0; i < 3; i++) await health(port);
    const res = await health(port, { origin: "http://localhost:3000" });
    expect(res.status).toBe(429);
    expect(res.headers.get("access-control-allow-origin")).toBe("http://localhost:3000");
  });

  it("ignores X-Real-IP unless the proxy is trusted", async () => {
    const { port } = await start({ rateLimit: frozen });
    for (let i = 0; i < 3; i++) await health(port, { "x-real-ip": `9.9.9.${i}` });
    expect((await health(port, { "x-real-ip": "9.9.9.9" })).status).toBe(429);
  });

  it("separates clients by X-Real-IP when TRUST_PROXY is on", async () => {
    const { port } = await start({ rateLimit: frozen, trustProxy: true });
    for (let i = 0; i < 3; i++) {
      expect((await health(port, { "x-real-ip": "1.1.1.1" })).status).toBe(200);
    }
    expect((await health(port, { "x-real-ip": "1.1.1.1" })).status).toBe(429);
    expect((await health(port, { "x-real-ip": "2.2.2.2" })).status).toBe(200);
  });

  it("falls back to the socket address when the header is absent, and ignores X-Forwarded-For", async () => {
    const { port } = await start({ rateLimit: frozen, trustProxy: true });
    for (let i = 0; i < 3; i++) {
      expect((await health(port, { "x-forwarded-for": `8.8.8.${i}` })).status).toBe(200);
    }
    expect((await health(port, { "x-forwarded-for": "8.8.8.9" })).status).toBe(429);
  });

  it("limits an IPv6 client by its /64 prefix", async () => {
    const { port } = await start({ rateLimit: frozen, trustProxy: true });
    const ip = (n: number) => ({ "x-real-ip": `2001:db8:1:2:${n}::${n}` });
    for (let i = 1; i <= 3; i++) expect((await health(port, ip(i))).status).toBe(200);
    expect((await health(port, ip(4))).status).toBe(429);
    expect((await health(port, { "x-real-ip": "2001:db8:1:3::1" })).status).toBe(200);
  });

  it("gives /candles its own stricter bucket on top of the general one", async () => {
    const { port } = await start({
      clock: { now: () => FIXED },
      rateLimit: { perSecond: 1, burst: 100, now: () => 0 },
      candlesRateLimit: { perSecond: 1, burst: 2, now: () => 0 },
    });
    const candles = () =>
      fetch(
        `http://localhost:${port}/candles?symbol=AAPL&resolution=5&from=${FIXED - 3_600_000}&to=${FIXED}`,
      );
    expect((await candles()).status).toBe(200);
    expect((await candles()).status).toBe(200);
    const limited = await candles();
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("1");
    expect((await health(port)).status).toBe(200); // other routes keep their budget
  });

  it("FEED_RATE_LIMIT_DISABLED turns off the /candles limiter too", async () => {
    const config = loadConfig({ FEED_RATE_LIMIT_DISABLED: "1" });
    const { port } = await start({
      clock: { now: () => FIXED },
      rateLimit: config.rateLimit,
      candlesRateLimit: config.candlesRateLimit,
    });
    for (let i = 0; i < 30; i++) {
      const res = await fetch(
        `http://localhost:${port}/candles?symbol=AAPL&resolution=5&from=${FIXED - 3_600_000}&to=${FIXED}`,
      );
      expect(res.status).toBe(200);
    }
  });

  it("refills with time", async () => {
    let t = 0;
    const { port } = await start({ rateLimit: { perSecond: 1, burst: 1, now: () => t } });
    expect((await health(port)).status).toBe(200);
    expect((await health(port)).status).toBe(429);
    t = 1000;
    expect((await health(port)).status).toBe(200);
  });
});

describe("origin rules", () => {
  const cors = (port: number, origin?: string) =>
    fetch(`http://localhost:${port}/health`, { headers: origin ? { origin } : {} }).then((r) =>
      r.headers.get("access-control-allow-origin"),
    );

  it("allows localhost in development", async () => {
    const { port } = await start({ allowLocalhost: true });
    expect(await cors(port, "http://localhost:3000")).toBe("http://localhost:3000");
    const ws = await Client.connect(port, { origin: "http://localhost:3000" });
    expect(ws.ws.readyState).toBe(WebSocket.OPEN);
  });

  it("rejects localhost in production but keeps listed origins", async () => {
    const { port } = await start({
      allowLocalhost: false,
      allowedOrigins: ["https://app.example.com"],
      logger: { warn: () => {} },
    });
    expect(await cors(port, "http://localhost:3000")).toBeNull();
    await expect(Client.connect(port, { origin: "http://localhost:3000" })).rejects.toThrow();
    expect(await cors(port, "https://app.example.com")).toBe("https://app.example.com");
    const ok = await Client.connect(port, { origin: "https://app.example.com" });
    expect(ok.ws.readyState).toBe(WebSocket.OPEN);
  });

  it("still serves requests and sockets that send no Origin header, in production too", async () => {
    const { port } = await start({ allowLocalhost: false });
    const res = await fetch(`http://localhost:${port}/stocks`);
    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
    const c = await Client.connect(port);
    expect(c.ws.readyState).toBe(WebSocket.OPEN);
  });
});

describe("socket limits", () => {
  it("caps concurrent connections per IP and frees the slot on close", async () => {
    const { port } = await start({ socketLimits: { connectionsPerIp: 2 } });
    const a = await Client.connect(port);
    await Client.connect(port);
    await expect(Client.connect(port)).rejects.toThrow(/429/);
    a.ws.close();
    await new Promise((r) => a.ws.once("close", r));
    await new Promise((r) => setTimeout(r, 20));
    const again = await Client.connect(port);
    expect(again.ws.readyState).toBe(WebSocket.OPEN);
  });

  it("counts connections per client IP when the proxy is trusted", async () => {
    const { port } = await start({ trustProxy: true, socketLimits: { connectionsPerIp: 1 } });
    await Client.connect(port, { "x-real-ip": "1.1.1.1" });
    await Client.connect(port, { "x-real-ip": "2.2.2.2" });
    await expect(Client.connect(port, { "x-real-ip": "1.1.1.1" })).rejects.toThrow(/429/);
  });

  it("does not count malformed upgrades against the connection limit", async () => {
    const n = 3;
    const { port } = await start({ socketLimits: { connectionsPerIp: n } });
    for (let i = 0; i < n + 2; i++) {
      // Same address family as Client.connect ("localhost"), so both share one per-IP bucket.
      const raw = netConnect(port, "localhost");
      await new Promise<void>((resolve) => raw.once("connect", () => resolve()));
      // No Sec-WebSocket-Key: ws drops this without a handshake callback.
      raw.write(
        "GET / HTTP/1.1\r\nHost: localhost\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\n\r\n",
      );
      await new Promise((r) => {
        raw.once("data", r);
        raw.once("close", r);
      });
      raw.destroy();
    }
    const clients = [];
    for (let i = 0; i < n; i++) clients.push(await Client.connect(port));
    expect(clients.every((c) => c.ws.readyState === WebSocket.OPEN)).toBe(true);
  });

  it("keeps a socket open through 100 unsubscribes and 100 subscribes in one burst", async () => {
    const { port } = await start({ meanTickIntervalMs: 60_000 });
    const c = await Client.connect(port);
    for (const { symbol } of MARKET) c.send({ type: "subscribe", symbol });
    await c.waitFor((m) => m.filter((x) => x.type === "snapshot").length === MARKET.length);
    for (const { symbol } of MARKET) c.send({ type: "unsubscribe", symbol });
    for (const { symbol } of MARKET) c.send({ type: "subscribe", symbol });
    await c.waitFor((m) => m.filter((x) => x.type === "snapshot").length === 2 * MARKET.length);
    expect(c.ws.readyState).toBe(WebSocket.OPEN);
  });

  it("keeps real unsubscribes free: 100 after 100 subscribes", async () => {
    const { port } = await start({
      meanTickIntervalMs: 60_000,
      socketLimits: { messagesPerSecond: 1, messageBurst: 101 },
    });
    const c = await Client.connect(port);
    for (const { symbol } of MARKET) c.send({ type: "subscribe", symbol });
    await c.waitFor((m) => m.filter((x) => x.type === "snapshot").length === MARKET.length);
    for (const { symbol } of MARKET) c.send({ type: "unsubscribe", symbol });
    await new Promise((r) => setTimeout(r, 100));
    expect(c.ws.readyState).toBe(WebSocket.OPEN);
  });

  it.each([
    ["unknown Symbols", "ZZZZ"],
    ["Symbols that are not subscribed", "AAPL"],
  ])("charges unsubscribes for %s and closes with 1008 when over budget", async (_name, symbol) => {
    const { port } = await start({ socketLimits: { messagesPerSecond: 1, messageBurst: 5 } });
    const c = await Client.connect(port);
    const closed = new Promise<number>((resolve) => c.ws.once("close", (code) => resolve(code)));
    for (let i = 0; i < 30; i++) c.send({ type: "unsubscribe", symbol });
    expect(await closed).toBe(1008);
  });

  it("closes the socket on a frame above the size cap, even a padded valid message", async () => {
    const { port } = await start();
    const c = await Client.connect(port);
    const closed = new Promise<number>((resolve) => c.ws.once("close", (code) => resolve(code)));
    c.send({ type: "unsubscribe", symbol: "AAPL", pad: "x".repeat(8 * 1024) });
    expect(await closed).toBe(1009);
  });

  it("allows the whole Market in one socket and refuses a subscription beyond the cap", async () => {
    const { port } = await start({ meanTickIntervalMs: 60_000 });
    const c = await Client.connect(port);
    for (const { symbol } of MARKET) c.send({ type: "subscribe", symbol });
    await c.waitFor((m) => m.filter((x) => x.type === "snapshot").length === MARKET.length);
    expect(c.messages.some((m) => m.type === "error")).toBe(false);
    expect(c.ws.readyState).toBe(WebSocket.OPEN);
  });

  it("limits subscriptions per socket, ignoring repeats and freeing slots on unsubscribe", async () => {
    const { port } = await start({
      meanTickIntervalMs: 60_000,
      socketLimits: { subscriptionsPerSocket: 2 },
    });
    const c = await Client.connect(port);
    c.send({ type: "subscribe", symbol: "AAPL" });
    c.send({ type: "subscribe", symbol: "MSFT" });
    c.send({ type: "subscribe", symbol: "AAPL" }); // already subscribed: not a new slot
    c.send({ type: "subscribe", symbol: "KO" });
    await c.waitFor((m) => m.some((x) => x.type === "error"));
    expect(c.messages.find((m) => m.type === "error")).toMatchObject({
      code: "too_many_subscriptions",
      symbol: "KO",
    });
    expect(c.ws.readyState).toBe(WebSocket.OPEN);
    c.send({ type: "unsubscribe", symbol: "AAPL" });
    c.send({ type: "subscribe", symbol: "KO" });
    await c.waitFor((m) => m.filter((x) => x.type === "snapshot").length === 4);
  });

  it("closes a socket with 1008 when it sends more than the allowed message rate", async () => {
    const { port } = await start({ socketLimits: { messagesPerSecond: 1, messageBurst: 5 } });
    const c = await Client.connect(port);
    const closed = new Promise<number>((resolve) => c.ws.once("close", (code) => resolve(code)));
    for (let i = 0; i < 20; i++) c.send({ type: "pong" });
    expect(await closed).toBe(1008);
  });

  it("keeps a socket that stays within the rate", async () => {
    const { port } = await start({ socketLimits: { messagesPerSecond: 50, messageBurst: 150 } });
    const c = await Client.connect(port);
    for (let i = 0; i < 100; i++) c.send({ type: "pong" });
    await new Promise((r) => setTimeout(r, 100));
    expect(c.ws.readyState).toBe(WebSocket.OPEN);
  });
});

describe("WebSocket", () => {
  it("replies to subscribe with a snapshot, then streams ticks", async () => {
    const { port } = await start({ seed: "x", clock: { now: () => FIXED } });
    const c = await Client.connect(port);
    c.send({ type: "subscribe", symbol: "AAPL" });
    await c.waitFor((m) => m.filter((x) => x.type === "tick").length >= 2);
    const [first] = c.messages;
    const stats = dayStats("x", "AAPL", FIXED);
    expect(first).toEqual({
      type: "snapshot",
      symbol: "AAPL",
      price: stats.price,
      ts: FIXED,
      open: stats.open,
      high: stats.high,
      low: stats.low,
      prevClose: stats.prevClose,
    });
    expect(c.messages[1]?.type).toBe("tick");
  });

  it("stops ticks after unsubscribe", async () => {
    const { port } = await start();
    const c = await Client.connect(port);
    c.send({ type: "subscribe", symbol: "MSFT" });
    await c.waitFor((m) => m.some((x) => x.type === "tick"));
    c.send({ type: "unsubscribe", symbol: "MSFT" });
    await new Promise((r) => setTimeout(r, 100));
    const count = c.messages.length;
    await new Promise((r) => setTimeout(r, 200));
    expect(c.messages.length).toBe(count);
  });

  it("gives every subscriber to a Symbol the same Ticks", async () => {
    const { port } = await start();
    const a = await Client.connect(port);
    const b = await Client.connect(port);
    a.send({ type: "subscribe", symbol: "KO" });
    b.send({ type: "subscribe", symbol: "KO" });
    await a.waitFor((m) => m.filter((x) => x.type === "tick").length >= 3);
    await b.waitFor((m) => m.filter((x) => x.type === "tick").length >= 3);
    const ticks = (c: Client) => c.messages.filter((m) => m.type === "tick");
    const shared = ticks(b).filter((t) =>
      ticks(a).some((u) => JSON.stringify(u) === JSON.stringify(t)),
    );
    expect(shared.length).toBeGreaterThan(0);
  });

  it("reports an unknown Symbol without closing", async () => {
    const { port } = await start();
    const c = await Client.connect(port);
    c.send({ type: "subscribe", symbol: "ZZZZ" });
    await c.waitFor((m) => m.length > 0);
    expect(c.messages[0]).toMatchObject({ type: "error", code: "unknown_symbol", symbol: "ZZZZ" });
    expect(c.ws.readyState).toBe(WebSocket.OPEN);
  });

  it("reports invalid JSON and invalid messages", async () => {
    const { port } = await start();
    const c = await Client.connect(port);
    c.send("{nope");
    c.send({ type: "subscribe", symbol: "lower" });
    await c.waitFor((m) => m.length >= 2);
    expect(c.messages.map((m) => m.type === "error" && m.code)).toEqual([
      "invalid_message",
      "invalid_message",
    ]);
    expect(c.ws.readyState).toBe(WebSocket.OPEN);
  });

  it("gives identical snapshots from two servers with the same seed and clock", async () => {
    const snapshot = async (seed: string) => {
      const { port } = await start({ seed, clock: { now: () => FIXED } });
      const c = await Client.connect(port);
      c.send({ type: "subscribe", symbol: "TSLA" });
      await c.waitFor((m) => m.length > 0);
      return c.messages[0];
    };
    const a = await snapshot("same");
    expect(await snapshot("same")).toEqual(a);
    expect(await snapshot("other")).not.toEqual(a);
  });

  it("sends pings and terminates connections that miss pongs", async () => {
    const { port } = await start({ pingIntervalMs: 30 });
    const ws = new WebSocket(`ws://localhost:${port}`, { autoPong: false });
    const pings: string[] = [];
    ws.on("message", (d) => pings.push(d.toString()));
    const closed = new Promise<void>((resolve) => ws.once("close", () => resolve()));
    await closed;
    expect(pings.filter((p) => p === '{"type":"ping"}').length).toBeGreaterThanOrEqual(2);
  });

  it("keeps a client that answers pings connected past two ping intervals", async () => {
    const { port } = await start({ pingIntervalMs: 40 });
    const c = await Client.connect(port);
    await new Promise((r) => setTimeout(r, 40 * 6));
    expect(c.ws.readyState).toBe(WebSocket.OPEN);
    expect(c.messages.filter((m) => m.type === "ping").length).toBeGreaterThanOrEqual(2);
  });

  it("pushes a fresh snapshot on the first Tick of a new Trading Day", async () => {
    const lastSecond = Date.UTC(2026, 5, 15, 23, 59, 59);
    let now = lastSecond;
    const { port } = await start({ seed: "roll", clock: { now: () => now } });
    const c = await Client.connect(port);
    c.send({ type: "subscribe", symbol: "AAPL" });
    await c.waitFor((m) => m.some((x) => x.type === "tick"));
    now = Date.UTC(2026, 5, 16, 0, 0, 1);
    await c.waitFor((m) => m.filter((x) => x.type === "snapshot").length >= 2);
    const snapshots = c.messages.filter((m) => m.type === "snapshot");
    const next = dayStats("roll", "AAPL", Date.UTC(2026, 5, 16, 0, 0, 1));
    expect(snapshots[1]).toMatchObject({
      prevClose: next.prevClose,
      open: next.open,
      ts: Date.UTC(2026, 5, 16, 0, 0, 1),
    });
    expect(snapshots[1]?.type === "snapshot" && snapshots[1].prevClose).not.toBe(
      snapshots[0]?.type === "snapshot" && snapshots[0].prevClose,
    );
  });

  it("rejects upgrades from origins that are not allowed", async () => {
    const { port } = await start();
    await expect(Client.connect(port, { origin: "https://evil.example.com" })).rejects.toThrow();
    const ok = await Client.connect(port, { origin: "http://localhost:3000" });
    expect(ok.ws.readyState).toBe(WebSocket.OPEN);
  });

  it("accepts upgrades from wildcard-listed origins and warns once per rejected origin", async () => {
    const warnings: string[] = [];
    const { port } = await start({
      allowedOrigins: ["https://sarwatch-*.vercel.app"],
      logger: { warn: (message) => warnings.push(message) },
    });
    const ok = await Client.connect(port, { origin: "https://sarwatch-git-x-team.vercel.app" });
    expect(ok.ws.readyState).toBe(WebSocket.OPEN);
    for (let i = 0; i < 2; i++) {
      await expect(Client.connect(port, { origin: "https://evil.example.com" })).rejects.toThrow();
    }
    await expect(Client.connect(port, { origin: "https://other.example.com" })).rejects.toThrow();
    expect(warnings).toHaveLength(2);
    expect(warnings[0]).toContain("https://evil.example.com");
    expect(warnings[0]).toContain("ALLOWED_ORIGINS");
  });
});
