import type { ComponentProps } from "react";
import type { FeedClient, FeedListener } from "@sarwatch/feed-client";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FeedProvider } from "@/features/feed";
import { createQueryClient } from "@/lib/query-provider";
import { MoversRow } from "./movers-row";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const SYMBOLS = ["AAPL", "MSFT", "NVDA", "TSLA", "AMZN", "GOOG", "META"];

function createFakeFeed(status: "live" | "reconnecting" = "live") {
  const listeners = new Map<string, Set<FeedListener>>();
  const client: FeedClient = {
    subscribe(symbol, listener) {
      const set = listeners.get(symbol) ?? new Set();
      set.add(listener);
      listeners.set(symbol, set);
      return () => set.delete(listener);
    },
    getStatus: () => status,
    onStatusChange: () => () => {},
    getLastTickAt: () => null,
    connect() {},
    retry() {},
    close() {},
  };
  return {
    client,
    snapshot(symbol: string, price: number, prevClose = 100) {
      act(() => {
        for (const l of listeners.get(symbol) ?? [])
          l({
            type: "snapshot",
            symbol,
            price,
            ts: Date.now(),
            open: prevClose,
            high: price,
            low: price,
            prevClose,
          });
      });
    },
    tick(symbol: string, price: number) {
      act(() => {
        for (const l of listeners.get(symbol) ?? [])
          l({ type: "tick", symbol, price, ts: Date.now() });
      });
    },
  };
}

const fetchMock = vi.fn((_url: string) =>
  Promise.resolve(
    new Response(
      JSON.stringify({
        symbol: "X",
        resolution: 5,
        candles: Array.from({ length: 30 }, (_, i) => ({
          ts: i * 300_000,
          open: 1,
          high: 2,
          low: 1,
          close: 1 + (i % 7),
        })),
      }),
      { status: 200 },
    ),
  ),
);

function setup(
  symbols: string[] = SYMBOLS,
  status: "live" | "reconnecting" = "live",
  props: Partial<ComponentProps<typeof MoversRow>> = {},
) {
  const feed = createFakeFeed(status);
  const view = render(
    <QueryClientProvider client={createQueryClient({ retry: false })}>
      <FeedProvider createClient={() => feed.client}>
        <MoversRow symbols={symbols} {...props} />
      </FeedProvider>
    </QueryClientProvider>,
  );
  return { feed, ...view };
}

const tiles = () => within(screen.getByRole("list")).queryAllByRole("link");

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"],
  });
  vi.setSystemTime(new Date("2026-01-05T12:00:00Z"));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  fetchMock.mockClear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("MoversRow", () => {
  it("shows five skeleton tiles until quotes arrive", () => {
    setup();
    expect(screen.getByRole("heading", { name: "Top movers today" })).toBeInTheDocument();
    expect(within(screen.getByRole("list")).getAllByRole("listitem")).toHaveLength(5);
    expect(tiles()).toHaveLength(0);
  });

  it("shows the five largest absolute moves as named links with up/down colours", async () => {
    const { feed } = setup();
    feed.snapshot("AAPL", 98.94); // -1.06
    feed.snapshot("MSFT", 103); // +3
    feed.snapshot("NVDA", 95); // -5
    feed.snapshot("TSLA", 100.5); // +0.5
    feed.snapshot("AMZN", 108); // +8
    feed.snapshot("GOOG", 100.1); // +0.1
    feed.snapshot("META", 90); // -10
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    expect(tiles().map((t) => t.getAttribute("href"))).toEqual([
      "/markets/META",
      "/markets/AMZN",
      "/markets/NVDA",
      "/markets/MSFT",
      "/markets/AAPL",
    ]);
    // The name is built from the visible text plus sr-only "down"/"up" and "today" (WCAG 2.5.3).
    const aapl = screen.getByRole("link", { name: "AAPL $98.94 down 1.06% today" });
    expect(within(aapl).getByText(/1\.06%/)).toHaveClass("text-down");
    expect(within(screen.getByRole("link", { name: /^AMZN/ })).getByText(/8\.00%/)).toHaveClass(
      "text-up",
    );
    expect(aapl.querySelector("svg, [aria-hidden]")).not.toBeNull();
  });

  it("cycles the tile colours coral, sky, fill", async () => {
    const { feed } = setup();
    for (const [symbol, price] of [
      ["AAPL", 90],
      ["MSFT", 91],
      ["NVDA", 92],
      ["TSLA", 93],
    ] as const)
      feed.snapshot(symbol, price);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    expect(tiles().map((t) => t.className.match(/bg-(coral|sky|fill)/)?.[1])).toEqual([
      "coral",
      "sky",
      "fill",
      "coral",
    ]);
  });

  it("shows only what exists when fewer than five have quotes, ties by Symbol", async () => {
    const { feed } = setup();
    feed.snapshot("TSLA", 102);
    feed.snapshot("AAPL", 98);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    expect(tiles().map((t) => t.getAttribute("href"))).toEqual(["/markets/AAPL", "/markets/TSLA"]);
  });

  it("recomputes membership on the throttle, not per Tick", async () => {
    const { feed } = setup(["AAPL", "MSFT"]);
    feed.snapshot("AAPL", 101);
    feed.snapshot("MSFT", 102);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    const hrefs = () => tiles().map((t) => t.getAttribute("href"));
    expect(hrefs()).toEqual(["/markets/MSFT", "/markets/AAPL"]);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    feed.tick("AAPL", 110); // first change after quiet ranks at once
    expect(hrefs()).toEqual(["/markets/AAPL", "/markets/MSFT"]);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    feed.tick("MSFT", 120);
    expect(screen.getByRole("link", { name: /^MSFT \$120\.00/ })).toBeInTheDocument(); // live figures
    expect(hrefs()).toEqual(["/markets/AAPL", "/markets/MSFT"]); // order waits
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2600);
    });
    expect(hrefs()).toEqual(["/markets/MSFT", "/markets/AAPL"]);
  });

  it("fetches the 1D candles at 5-minute resolution for each tile", async () => {
    const { feed } = setup(["AAPL"]);
    feed.snapshot("AAPL", 101);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    expect(fetchMock).toHaveBeenCalled();
    const url = String(fetchMock.mock.calls[0]?.[0]);
    expect(url).toContain("symbol=AAPL");
    expect(url).toContain("resolution=5");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    const polyline = screen.getByRole("link").querySelector("polyline");
    expect(polyline?.getAttribute("points")?.split(" ")).toHaveLength(12);
    expect(polyline).toHaveAttribute("stroke", "currentColor");
    expect(polyline?.closest("svg")).toHaveClass("text-on-panel");
    expect(polyline?.closest("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("keeps the sparkline slot but draws nothing when candles fail", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(new Response("no", { status: 500 })));
    const { feed } = setup(["AAPL"]);
    feed.snapshot("AAPL", 101);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    expect(screen.getByRole("link").querySelector("polyline")).toBeNull();
    expect(screen.getByRole("link")).toHaveTextContent("AAPL");
  });

  it("dims the whole tile, sparkline included, while the feed is not live", async () => {
    const { feed } = setup(["AAPL"], "reconnecting");
    feed.snapshot("AAPL", 101);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    expect(screen.getByRole("link")).toHaveClass("opacity-50");
  });

  describe("vertical (the split-view pane)", () => {
    const quote = async (feed: ReturnType<typeof createFakeFeed>) => {
      feed.snapshot("AAPL", 98.94);
      feed.snapshot("MSFT", 103);
      feed.snapshot("NVDA", 95);
      feed.snapshot("TSLA", 100.5);
      feed.snapshot("AMZN", 108);
      feed.snapshot("GOOG", 100.1);
      feed.snapshot("META", 90);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(250);
      });
    };
    const rows = () => within(screen.getByRole("list")).getAllByRole("button");

    it("lists five full-width rows as buttons that select, with the tile names", async () => {
      const onSelect = vi.fn();
      const { feed } = setup(SYMBOLS, "live", { orientation: "vertical", onSelect });
      expect(screen.getByRole("list")).toHaveAccessibleName("Top movers today");
      expect(screen.getByRole("list")).toHaveClass("flex-col");
      await quote(feed);
      expect(rows()).toHaveLength(5);
      expect(rows()[0]).toHaveClass("w-full", "min-h-11");
      const aapl = screen.getByRole("button", { name: "AAPL $98.94 down 1.06% today" });
      expect(within(aapl).getByText(/1\.06%/)).toHaveClass("text-down");
      expect(within(aapl).queryByText("AAPL")).toBeInTheDocument();
      expect(aapl.querySelector("svg")).toBeNull(); // no sparkline in a row
      await act(async () => {
        aapl.click();
      });
      expect(onSelect).toHaveBeenCalledWith("AAPL");
    });

    it("cycles the colours like the tiles and dims while not live", async () => {
      const { feed } = setup(SYMBOLS, "reconnecting", { orientation: "vertical", onSelect() {} });
      await quote(feed);
      expect(rows().map((t) => t.className.match(/bg-(coral|sky|fill)/)?.[1])).toEqual([
        "coral",
        "sky",
        "fill",
        "coral",
        "sky",
      ]);
      for (const row of rows()) expect(row).toHaveClass("opacity-50");
    });

    it("shows five row skeletons until quotes arrive", () => {
      setup(SYMBOLS, "live", { orientation: "vertical", onSelect() {} });
      const items = within(screen.getByRole("list")).getAllByRole("listitem");
      expect(items).toHaveLength(5);
      expect(items[0]?.firstElementChild).toHaveClass("h-11", "w-full");
    });
  });
});
