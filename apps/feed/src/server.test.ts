import { type ServerMessage, StocksResponseSchema, parseServerMessage } from "@sarwatch/protocol";
import { afterEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import { resolvePort } from "./config.js";
import { MARKET } from "./market-data.js";
import { createFeedServer, type FeedServer, type FeedServerOptions } from "./server.js";
import { dayStats } from "./simulation.js";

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
});
