import type { FeedClient, FeedListener, FeedStatus } from "@sarwatch/feed-client";
import type { Stock } from "@sarwatch/protocol";
import { act, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FeedProvider } from "@/features/feed";
import { Closing, ComingLater, FeaturesSection, Hero, MarketingFooter, MarketingHeader } from ".";
import { copy } from "./copy";
import { TickerStrip } from "./ticker-strip";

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
  { symbol: "TSLA", name: "Tesla, Inc." },
];

function createFakeFeed(status: FeedStatus = "live") {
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
    listenerCount: (symbol: string) => listeners.get(symbol)?.size ?? 0,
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
  };
}

function renderWithFeed(ui: React.ReactElement) {
  const feed = createFakeFeed();
  render(<FeedProvider createClient={() => feed.client}>{ui}</FeedProvider>);
  return feed;
}

describe("MarketingHeader", () => {
  it("has the logo home link, the two anchors, a theme toggle and links into the app", () => {
    render(<MarketingHeader />);
    expect(screen.getByRole("link", { name: "Sarwatch home" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Features" })).toHaveAttribute("href", "#features");
    expect(screen.getByRole("link", { name: "Coming later" })).toHaveAttribute(
      "href",
      "#coming-later",
    );
    expect(screen.getByRole("button", { name: /^Switch to/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the app" })).toHaveAttribute("href", "/markets");
    expect(screen.getByRole("link", { name: "Open app" })).toHaveAttribute("href", "/markets");
  });
});

describe("Hero", () => {
  it("puts the Market size in the H1 and has one primary action to /markets", () => {
    renderWithFeed(<Hero count={42} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Live prices and charts for 42 US stocks",
    );
    expect(screen.getByRole("link", { name: "Open the app" })).toHaveAttribute("href", "/markets");
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("leaves the number out of the H1 when the Market is unavailable", () => {
    renderWithFeed(<Hero />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      /^Live prices and charts for US stocks$/,
    );
  });

  it("hides the mascot from assistive technology", () => {
    renderWithFeed(<Hero count={42} />);
    expect(screen.getByTestId("mascot")).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("shows no price in the mascot chips until the feed delivers one (ADR-0005)", () => {
    const feed = renderWithFeed(<Hero count={42} />);
    expect(screen.getByTestId("mascot-chip-AAPL")).toHaveTextContent(/^AAPL$/);
    expect(screen.getByTestId("mascot-chip-TSLA")).toHaveTextContent(/^TSLA$/);
    expect(screen.getByTestId("mascot")).not.toHaveTextContent(/\d/);

    feed.snapshot("AAPL", 110, 100);
    feed.snapshot("TSLA", 95, 100);
    expect(screen.getByTestId("mascot-chip-AAPL")).toHaveTextContent("AAPL$110.00▲ +10.00%");
    expect(screen.getByTestId("mascot-chip-TSLA")).toHaveTextContent("TSLA$95.00▼ -5.00%");
    expect(screen.getByTestId("mascot")).toHaveAttribute("aria-hidden", "true");
  });
});

describe("FeaturesSection", () => {
  it("has the three blocks, each with a title and a paragraph", () => {
    render(<FeaturesSection />);
    expect(screen.getByRole("heading", { level: 2, name: "What's in the app" })).toBeVisible();
    const titles = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(titles).toEqual(["Price list", "Watchlist", "Charts"]);
    expect(document.getElementById("features")).toBeInTheDocument();
  });
});

describe("ComingLater", () => {
  it("lists five illustrated items, each with title, Soon tag and description", () => {
    render(<ComingLater />);
    expect(screen.getByRole("heading", { level: 2, name: "What isn't here yet" })).toBeVisible();
    expect(screen.getByText(copy.comingLater.body)).toBeVisible();
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(5);
    for (const [index, item] of copy.comingLater.items.entries()) {
      const li = within(items[index] as HTMLElement);
      expect(li.getByText(item.title)).toBeVisible();
      expect(li.getByText("Soon")).toBeVisible();
      expect(li.getByText(item.body)).toBeVisible();
    }
    expect(
      document.querySelectorAll("#coming-later svg[aria-hidden]").length,
    ).toBeGreaterThanOrEqual(5);
    expect(document.getElementById("coming-later")).toBeInTheDocument();
  });
});

describe("Closing and footer", () => {
  it("has the closing heading and the same primary action", () => {
    render(<Closing />);
    expect(screen.getByRole("heading", { level: 2, name: copy.closing.heading })).toBeVisible();
    expect(screen.getByRole("link", { name: "Open the app" })).toHaveAttribute("href", "/markets");
  });

  it("has the copyright and the not-investment-advice line", () => {
    render(<MarketingFooter />);
    expect(screen.getByText("© 2026 Sarwatch")).toBeVisible();
    expect(screen.getByText(/investment advice/)).toBeVisible();
  });
});

describe("TickerStrip", () => {
  function setup(status: FeedStatus = "live") {
    const feed = createFakeFeed(status);
    render(
      <FeedProvider createClient={() => feed.client}>
        <TickerStrip stocks={stocks} />
      </FeedProvider>,
    );
    return feed;
  }

  it("is hidden from assistive technology and holds every Symbol twice", () => {
    setup();
    expect(screen.getByTestId("ticker-strip")).toHaveAttribute("aria-hidden", "true");
    for (const { symbol } of stocks) {
      expect(screen.getAllByTestId(`ticker-${symbol}`)).toHaveLength(2);
    }
  });

  it("shows the price and Change percent of a Symbol once its snapshot arrives", () => {
    const feed = setup();
    feed.snapshot("AAPL", 110, 100);
    const [chip] = screen.getAllByTestId("ticker-AAPL");
    expect(chip).toHaveTextContent("AAPL$110.00▲ +10.00%");
  });

  it("holds one feed listener per Symbol while mounted and none after unmount", () => {
    const feed = createFakeFeed();
    const { unmount } = render(
      <FeedProvider createClient={() => feed.client}>
        <TickerStrip stocks={stocks} />
      </FeedProvider>,
    );
    expect(feed.listenerCount("AAPL")).toBe(1);
    unmount();
    expect(feed.listenerCount("AAPL")).toBe(0);
  });

  it("dims the chips when the feed is not live", () => {
    setup("reconnecting");
    for (const chip of screen.getAllByTestId("ticker-AAPL")) expect(chip).toHaveClass("opacity-50");
  });

  it("does not dim the chips while live", () => {
    setup("live");
    for (const chip of screen.getAllByTestId("ticker-AAPL"))
      expect(chip).not.toHaveClass("opacity-50");
  });
});
