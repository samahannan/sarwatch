import type { FeedClient, FeedListener, FeedStatus } from "@sarwatch/feed-client";
import type { Stock } from "@sarwatch/protocol";
import { act, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FeedProvider, useFeedContext } from "@/features/feed";
import type { FeedStore } from "@/features/feed/store";
import { MarketCaption } from "./market-caption";
import { MarketList } from "./market-list";
import { ReconnectingBanner } from "./reconnecting-banner";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const stocks: Stock[] = [
  { symbol: "AAPL", name: "Apple Inc." },
  { symbol: "MSFT", name: "Microsoft Corporation" },
];

function createFakeFeed() {
  const listeners = new Map<string, Set<FeedListener>>();
  const statusListeners = new Set<(s: FeedStatus) => void>();
  let status: FeedStatus = "connecting";
  const retry = vi.fn();
  const client: FeedClient = {
    subscribe(symbol, listener) {
      const set = listeners.get(symbol) ?? new Set();
      set.add(listener);
      listeners.set(symbol, set);
      return () => set.delete(listener);
    },
    getStatus: () => status,
    onStatusChange(l) {
      statusListeners.add(l);
      return () => statusListeners.delete(l);
    },
    getLastTickAt: () => null,
    connect() {},
    retry,
    close() {},
  };
  return {
    client,
    retry,
    listenerCount: (symbol: string) => listeners.get(symbol)?.size ?? 0,
    setStatus(next: FeedStatus) {
      status = next;
      act(() => {
        for (const l of statusListeners) l(next);
      });
    },
    snapshot(symbol: string, price: number, prevClose: number) {
      act(() => {
        for (const l of listeners.get(symbol) ?? [])
          l({
            type: "snapshot",
            symbol,
            price,
            ts: Date.now(),
            open: prevClose,
            high: Math.max(price, prevClose),
            low: Math.min(price, prevClose),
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

function StoreProbe({ onStore }: { onStore: (store: FeedStore) => void }) {
  onStore(useFeedContext().store);
  return null;
}

function setup() {
  const feed = Object.assign(createFakeFeed(), { store: undefined as FeedStore | undefined });
  render(
    <FeedProvider createClient={() => feed.client}>
      <StoreProbe onStore={(store) => (feed.store = store)} />
      <MarketCaption count={stocks.length} />
      <ReconnectingBanner />
      <MarketList stocks={stocks} />
    </FeedProvider>,
  );
  return feed;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
  vi.setSystemTime(new Date("2026-01-05T12:00:00Z"));
});
afterEach(() => vi.useRealTimers());

describe("market list", () => {
  it("exposes list semantics with a link per row to the detail page", () => {
    setup();
    const list = screen.getByRole("list");
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[1]).toHaveAttribute("aria-posinset", "2");
    expect(rows[1]).toHaveAttribute("aria-setsize", "2");
    expect(screen.getByRole("link", { name: /Apple Inc\./ })).toHaveAttribute(
      "href",
      "/markets/AAPL",
    );
    const star = screen.getByRole("button", { name: "Add AAPL to watchlist" });
    expect(star).toHaveAttribute("aria-pressed", "false");
    expect(star.closest("a")).toBeNull();
  });

  it("subscribes on mount and unsubscribes on unmount", () => {
    const feed = createFakeFeed();
    const { unmount } = render(
      <FeedProvider createClient={() => feed.client}>
        <MarketList stocks={stocks} />
      </FeedProvider>,
    );
    expect(feed.listenerCount("AAPL")).toBe(1);
    unmount();
    expect(feed.listenerCount("AAPL")).toBe(0);
  });

  it("shows a skeleton, then price and change in place", () => {
    const feed = setup();
    const figures = screen.getByTestId("figures-AAPL");
    expect(figures).not.toHaveTextContent("$");
    feed.snapshot("AAPL", 187.5, 185.35);
    expect(figures).toHaveTextContent("$187.50");
    const change = screen.getByText("2.15");
    expect(change).toHaveClass("text-up");
    // The glyph is hidden from screen readers, which hear "up" instead.
    expect(within(change).getByText("▲")).toHaveAttribute("aria-hidden", "true");
    expect(within(change).getByText("up")).toHaveClass("sr-only");
    // One markup: the percent is always signed, the brackets only show when stacked.
    const percent = screen.getByTestId("figures-AAPL").querySelector(".type-caption:last-child");
    expect(percent).toHaveClass("text-up");
    expect(percent).toHaveTextContent("(+1.16%)");
    expect(screen.getByText("(")).toHaveClass("desk:@min-[461px]:hidden");
    expect(screen.getByText(")")).toHaveClass("desk:@min-[461px]:hidden");
    expect(screen.getByText("$187.50")).not.toHaveClass("text-up");
    // The accessible name speaks the direction instead of the glyph.
    expect(screen.getAllByRole("link", { name: /\$187\.50 up 2\.15\s?\(\+1\.16%\)$/ })).toHaveLength(
      1,
    );
  });

  it("shows a down glyph in the down colour and tracks ticks", () => {
    const feed = setup();
    feed.snapshot("MSFT", 100, 100);
    // Zero change is neutral: mute, no up or down colour, spoken as "unchanged".
    const flat = screen.getByText("0.00");
    expect(flat).toHaveClass("text-mute");
    expect(flat).not.toHaveClass("text-up", "text-down");
    expect(within(flat).getByText("unchanged")).toHaveClass("sr-only");
    feed.tick("MSFT", 98);
    expect(screen.getByText("2.00")).toHaveClass("text-down");
    expect(within(screen.getByText("2.00")).getByText("down")).toHaveClass("sr-only");
  });

  it("flips the caption and shows the banner when the feed drops", () => {
    const feed = setup();
    expect(screen.getByText("2 stocks · Connecting…")).toBeInTheDocument();
    feed.setStatus("live");
    feed.snapshot("AAPL", 187.5, 185.35);
    expect(screen.getByText("2 stocks · Live")).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Connection status" })).toBeEmptyDOMElement();

    feed.setStatus("reconnecting");
    expect(screen.getByText("2 stocks · Offline")).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Connection status" })).toHaveTextContent(
      /^Reconnecting… Prices as of /,
    );
  });

  it("says only Reconnecting… when the feed drops before any tick was received", () => {
    const feed = setup();
    feed.setStatus("reconnecting");
    expect(screen.getByRole("status", { name: "Connection status" })).toHaveTextContent(
      /^Reconnecting…$/,
    );
  });

  it("offers Retry now while reconnecting and offline, and calls the feed's retry", () => {
    const feed = setup();
    expect(screen.queryByRole("button", { name: "Retry now" })).not.toBeInTheDocument();
    feed.setStatus("live");
    expect(screen.queryByRole("button", { name: "Retry now" })).not.toBeInTheDocument();

    feed.setStatus("reconnecting");
    act(() => screen.getByRole("button", { name: "Retry now" }).click());
    expect(feed.retry).toHaveBeenCalledTimes(1);

    feed.setStatus("offline");
    expect(screen.getByRole("status", { name: "Connection status" })).toHaveTextContent(
      /^Can't reach the feed\./,
    );
    act(() => screen.getByRole("button", { name: "Retry now" }).click());
    expect(feed.retry).toHaveBeenCalledTimes(2);

    feed.setStatus("live");
    expect(screen.queryByRole("button", { name: "Retry now" })).not.toBeInTheDocument();
  });

  it("moves focus to the banner when Retry now had it and the feed comes back", () => {
    const feed = setup();
    feed.setStatus("reconnecting");
    const button = screen.getByRole("button", { name: "Retry now" });
    act(() => button.focus());
    feed.setStatus("live");
    expect(button).not.toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Connection status" }).parentElement).toHaveFocus();
  });

  it("leaves focus alone when Retry now did not have it", () => {
    const feed = setup();
    feed.setStatus("reconnecting");
    const other = document.createElement("input");
    document.body.append(other);
    other.focus();
    feed.setStatus("live");
    expect(other).toHaveFocus();
    other.remove();
  });

  it("dims a quote whose subscription was released, instead of showing a skeleton", () => {
    const feed = setup();
    feed.setStatus("live");
    feed.snapshot("AAPL", 187.5, 185.35);
    expect(screen.getByTestId("figures-AAPL")).not.toHaveClass("opacity-50");
    act(() => {
      // As the session does once nothing has listened for the release delay.
      feed.store?.getState().markStale("AAPL");
    });
    expect(screen.getByTestId("figures-AAPL")).toHaveClass("opacity-50");
    expect(screen.getByTestId("figures-AAPL")).toHaveTextContent("$187.50");
  });

  it("shows no banner while connecting for the first time", () => {
    const feed = setup();
    feed.setStatus("connecting");
    expect(screen.getByRole("status", { name: "Connection status" })).toBeEmptyDOMElement();
  });

  it("dims price and change but not the star while not live", () => {
    const feed = setup();
    feed.setStatus("live");
    feed.snapshot("AAPL", 187.5, 185.35);
    expect(screen.getByTestId("figures-AAPL")).not.toHaveClass("opacity-50");
    feed.setStatus("reconnecting");
    expect(screen.getByTestId("figures-AAPL")).toHaveClass("opacity-50");
    expect(screen.getByTestId("star-AAPL")).not.toHaveClass("opacity-50");
  });

  it("dims a single row after 30 s without a tick while live", () => {
    const feed = setup();
    feed.setStatus("live");
    feed.snapshot("AAPL", 187.5, 185.35);
    feed.snapshot("MSFT", 100, 100);
    act(() => {
      vi.advanceTimersByTime(20_000);
    });
    feed.tick("MSFT", 101);
    act(() => {
      vi.advanceTimersByTime(15_000);
    });
    expect(screen.getByTestId("figures-AAPL")).toHaveClass("opacity-50");
    expect(screen.getByTestId("figures-MSFT")).not.toHaveClass("opacity-50");
    feed.tick("AAPL", 188);
    expect(screen.getByTestId("figures-AAPL")).not.toHaveClass("opacity-50");
  });
});

const many: Stock[] = Array.from({ length: 100 }, (_, i) => {
  const symbol = `S${String.fromCharCode(65 + Math.floor(i / 26))}${String.fromCharCode(65 + (i % 26))}`;
  return { symbol, name: `Company ${i}` };
});

describe("market list on the server", () => {
  it("renders the first rows with names, Symbols and skeletons", () => {
    const feed = createFakeFeed();
    const html = renderToString(
      <FeedProvider createClient={() => feed.client}>
        <MarketList stocks={many} />
      </FeedProvider>,
    );
    expect(html).toContain("<li");
    for (const { symbol, name } of many.slice(0, 15)) {
      expect(html).toContain(name);
      expect(html).toContain(symbol);
    }
    expect(html).not.toContain("$");
    expect(html).not.toContain("Company 99");
  });
});

describe("market list virtualisation", () => {
  it("keeps focus on a row that scrolls out of the rendered range", () => {
    const feed = createFakeFeed();
    render(
      <FeedProvider createClient={() => feed.client}>
        <MarketList stocks={many} />
      </FeedProvider>,
    );
    const link = screen.getByRole("link", { name: /^Company 2[A-Z]/ });
    act(() => link.focus());
    expect(document.activeElement).toBe(link);

    act(() => {
      Object.defineProperty(window, "scrollY", { value: 4500, configurable: true });
      window.dispatchEvent(new Event("scroll"));
    });
    // A far row is now rendered, proving the range moved...
    expect(screen.getByRole("link", { name: /^Company 80[A-Z]/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Company 5[A-Z]/ })).toBeNull();
    // ...but the focused row was kept.
    expect(screen.getByRole("link", { name: /^Company 2[A-Z]/ })).toBe(link);
    expect(document.activeElement).toBe(link);
  });
});
