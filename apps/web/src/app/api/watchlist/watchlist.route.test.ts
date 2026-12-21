// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.fn();
vi.mock("@clerk/nextjs/server", () => ({ auth: () => auth() }));

// In-memory fake of the data-access module: a Map of user id to a set of Symbols.
const db = new Map<string, Set<string>>();
vi.mock("@/features/watchlist/server/watchlist-store", () => ({
  listSymbols: async (userId: string) => [...(db.get(userId) ?? [])],
  addSymbol: async (userId: string, symbol: string) => {
    db.set(userId, (db.get(userId) ?? new Set()).add(symbol));
  },
  removeSymbol: async (userId: string, symbol: string) => {
    db.get(userId)?.delete(symbol);
  },
}));

import { DELETE, PUT } from "./[symbol]/route";
import { GET } from "./route";

const ctx = (symbol: string) => ({ params: Promise.resolve({ symbol }) });
const req = (method: string) => new Request("http://test/api/watchlist/AAPL", { method });

afterEach(() => {
  vi.unstubAllEnvs();
  auth.mockReset();
});

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "pk_test_x");
  vi.stubEnv("CLERK_SECRET_KEY", "sk_test_x");
  vi.stubEnv("DATABASE_URL", "postgres://test");
  db.clear();
  auth.mockResolvedValue({ userId: "user_1" });
});

describe.each(["NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "CLERK_SECRET_KEY", "DATABASE_URL"])(
  "without %s",
  (missing) => {
    beforeEach(() => {
      vi.stubEnv(missing, "");
    });

    it("answers 503 auth_not_configured to GET, PUT and DELETE without calling auth()", async () => {
      for (const res of [
        await GET(),
        await PUT(req("PUT"), ctx("AAPL")),
        await DELETE(req("DELETE"), ctx("AAPL")),
      ]) {
        expect(res.status).toBe(503);
        expect(await res.json()).toEqual({ code: "auth_not_configured" });
      }
      expect(auth).not.toHaveBeenCalled();
      expect(db.size).toBe(0);
    });
  },
);

describe("signed out", () => {
  beforeEach(() => auth.mockResolvedValue({ userId: null }));

  it("answers 401 to GET, PUT and DELETE and touches nothing", async () => {
    expect((await GET()).status).toBe(401);
    expect((await PUT(req("PUT"), ctx("AAPL"))).status).toBe(401);
    expect((await DELETE(req("DELETE"), ctx("AAPL"))).status).toBe(401);
    expect(db.size).toBe(0);
  });
});

describe("GET /api/watchlist", () => {
  it("lists the signed-in user's Symbols, not another user's", async () => {
    db.set("user_1", new Set(["MSFT", "AAPL"]));
    db.set("user_2", new Set(["TSLA"]));
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ symbols: ["MSFT", "AAPL"] });
  });

  it("is empty for a user with no stars", async () => {
    expect(await (await GET()).json()).toEqual({ symbols: [] });
  });
});

describe("PUT /api/watchlist/:symbol", () => {
  it("stars the Symbol", async () => {
    expect((await PUT(req("PUT"), ctx("AAPL"))).status).toBe(204);
    expect(await (await GET()).json()).toEqual({ symbols: ["AAPL"] });
  });

  it("is idempotent: starring twice leaves one entry", async () => {
    await PUT(req("PUT"), ctx("AAPL"));
    expect((await PUT(req("PUT"), ctx("AAPL"))).status).toBe(204);
    expect(await (await GET()).json()).toEqual({ symbols: ["AAPL"] });
  });

  it("validates against the shared Market list, not the feed", async () => {
    // NVDA is in the Market though no test data names it.
    expect((await PUT(req("PUT"), ctx("NVDA"))).status).toBe(204);
  });

  it("answers 404 unknown_symbol for a well-formed Symbol outside the Market", async () => {
    const res = await PUT(req("PUT"), ctx("ZZZZ"));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ code: "unknown_symbol" });
    expect(db.size).toBe(0);
  });

  it.each(["aapl", "TOOLONG", "A1", ""])("answers 400 for the invalid Symbol %j", async (s) => {
    expect((await PUT(req("PUT"), ctx(s))).status).toBe(400);
    expect(db.size).toBe(0);
  });
});

describe("DELETE /api/watchlist/:symbol", () => {
  it("unstars the Symbol, and is idempotent", async () => {
    db.set("user_1", new Set(["AAPL", "MSFT"]));
    expect((await DELETE(req("DELETE"), ctx("AAPL"))).status).toBe(204);
    expect((await DELETE(req("DELETE"), ctx("AAPL"))).status).toBe(204);
    expect(await (await GET()).json()).toEqual({ symbols: ["MSFT"] });
  });

  it("answers 400 for an invalid Symbol", async () => {
    expect((await DELETE(req("DELETE"), ctx("nope"))).status).toBe(400);
  });

  it("answers 404 unknown_symbol for a Symbol outside the Market", async () => {
    const res = await DELETE(req("DELETE"), ctx("ZZZZ"));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ code: "unknown_symbol" });
  });
});
