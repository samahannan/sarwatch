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
import { resolvePort } from "./config.js";
import { MARKET } from "./market-data.js";
import { createFeedServer, type FeedServer, type FeedServerOptions } from "./server.js";
import { dayStats, prevClose, priceAt } from "./simulation.js";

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
