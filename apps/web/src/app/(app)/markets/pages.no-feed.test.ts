// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StockPage, { generateMetadata, generateStaticParams } from "./[symbol]/page";
import MarketsPage from "./page";

// Guard for #46 (E1): the market pages must render without asking the feed for anything on the
// server, so a feed outage can never break them. `/markets` is rendered per request, so a build
// would not catch a server-side fetch coming back; this does. `fetch` rejects like a dead feed,
// and must not be called at all.
const fetchSpy = vi.fn(() => Promise.reject(new Error("feed is down")));

beforeEach(() => {
  fetchSpy.mockClear();
  vi.stubGlobal("fetch", fetchSpy);
});
afterEach(() => vi.unstubAllGlobals());

describe("market pages render without the feed", () => {
  it("/markets", async () => {
    await expect(Promise.resolve(MarketsPage())).resolves.toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("/markets/[symbol]: static params, metadata and the page", async () => {
    expect(generateStaticParams().length).toBeGreaterThan(0);
    const params = Promise.resolve({ symbol: "AAPL" });
    await expect(generateMetadata({ params } as never)).resolves.toBeTruthy();
    await expect(StockPage({ params } as never)).resolves.toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
