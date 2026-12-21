import type { FeedClient, FeedListener, FeedStatus } from "@sarwatch/feed-client";
import type { Candle } from "@sarwatch/protocol";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FeedProvider, useFeedContext } from "@/features/feed";
import type { FeedStore } from "@/features/feed/store";
import { createQueryClient } from "@/lib/query-provider";
import { stubChartSize } from "@/test/chart-env";
import { StockDetail } from "./stock-detail";

function createFakeFeed() {
  const listeners = new Map<string, Set<FeedListener>>();
  const client: FeedClient = {
    subscribe(symbol, listener) {
      const set = listeners.get(symbol) ?? new Set();
      set.add(listener);
      listeners.set(symbol, set);
      return () => set.delete(listener);
    },
    getStatus: (): FeedStatus => "live",
    onStatusChange: () => () => {},
    getLastTickAt: () => null,
    connect() {},
    retry() {},
    close() {},
  };
  return {
    client,
    snapshot(symbol: string, price: number, prevClose: number, open = prevClose, high = price) {
      act(() => {
        for (const l of listeners.get(symbol) ?? [])
          l({ type: "snapshot", symbol, price, ts: Date.now(), open, high, low: 190, prevClose });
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

function makeCandles(first: number, last: number): Candle[] {
  const base = Date.now() - 4 * 3_600_000;
  return [first, (first + last) / 2, last].map((close, i) => ({
    ts: base + i * 3_600_000,
    open: close,
    high: close,
    low: close,
    close,
  }));
}

type Handler = (url: URL) => Response | Promise<Response>;
let handler: Handler;
const fetchMock = vi.fn((input: RequestInfo | URL) =>
  Promise.resolve(handler(new URL(String(input)))),
);

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
const candlesFor = (url: URL, first = 200, last = 195) =>
  json({
    symbol: "AAPL",
    resolution: Number(url.searchParams.get("resolution")),
    candles: makeCandles(first, last),
  });

const storeRef: { current: FeedStore | undefined } = { current: undefined };
function StoreProbe() {
  storeRef.current = useFeedContext().store;
  return null;
}

function setup(embed = false) {
  const feed = createFakeFeed();
  const queryClient = createQueryClient({ retry: false });
  render(
    <QueryClientProvider client={queryClient}>
      <FeedProvider createClient={() => feed.client}>
        <StoreProbe />
        <StockDetail symbol="AAPL" name="Apple Inc." embed={embed} />
      </FeedProvider>
    </QueryClientProvider>,
  );
  return Object.assign(feed, { queryClient, store: storeRef.current as FeedStore });
}

beforeEach(() => {
  handler = (url) => candlesFor(url);
  vi.stubGlobal("fetch", fetchMock);
  stubChartSize();
});
afterEach(() => {
  fetchMock.mockClear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const chart = () => screen.getByRole("img");

describe("StockDetail", () => {
  it("dims the price, change and Today stats when the quote is stale", async () => {
    const feed = setup();
    feed.snapshot("AAPL", 194.21, 195);
    const price = screen.getByTestId("price");
    expect(price.parentElement).not.toHaveClass("opacity-50");
    act(() => feed.store.getState().markStale("AAPL"));
    expect(price.parentElement).toHaveClass("opacity-50");
    expect(screen.getByText("Open").closest("dl")).toHaveClass("opacity-50");
  });

  it("renders placeholders instead of the controls, and fetches nothing, while pending", () => {
    const feed = createFakeFeed();
    render(
      <QueryClientProvider client={createQueryClient({ retry: false })}>
        <FeedProvider createClient={() => feed.client}>
          <StockDetail symbol="AAPL" name="Apple Inc." pending />
        </FeedProvider>
      </QueryClientProvider>,
    );
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
    expect(screen.getByTestId("controls-skeleton")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows a zero change as neutral: mute, spoken as unchanged", async () => {
    const feed = setup();
    feed.snapshot("AAPL", 195, 195);
    const line = screen.getByTestId("change-line");
    expect(line).toHaveTextContent("unchanged 0.00 (0.00%) Today");
    expect(within(line).getByText("0.00 (0.00%)")).toHaveClass("text-mute");
    await waitFor(() =>
      expect(chart()).toHaveAccessibleName("Apple Inc. share price, today: unchanged"),
    );
  });

  it("shows skeletons until the snapshot, then price and change for Today", async () => {
    const feed = setup();
    expect(screen.queryByTestId("price")).not.toBeInTheDocument();
    feed.snapshot("AAPL", 194.21, 195);
    expect(screen.getByTestId("price")).toHaveTextContent("$194.21");
    expect(screen.getByTestId("change-line")).toHaveTextContent("down 0.79 (0.41%) Today");
    await waitFor(() =>
      expect(chart()).toHaveAccessibleName("Apple Inc. share price, today: down 0.41%"),
    );
  });

  it("uses the embed sizes: 44px price and a 280px chart", async () => {
    const feed = setup(true);
    expect(screen.getByTestId("chart-skeleton")).toHaveClass("h-70");
    feed.snapshot("AAPL", 194.21, 195);
    expect(screen.getByTestId("price")).toHaveClass("text-[44px]");
    await screen.findByRole("img");
    expect(chart().firstElementChild).toHaveStyle({ height: "280px" });
  });

  it("fetches 1D candles for the Trading Day and updates the chart with live ticks", async () => {
    const feed = setup();
    feed.snapshot("AAPL", 194.21, 195);
    await screen.findByRole("img");
    const url = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(url.pathname).toBe("/candles");
    expect(url.searchParams.get("symbol")).toBe("AAPL");
    expect(url.searchParams.get("resolution")).toBe("5");
    expect(Number(url.searchParams.get("from")) % 86_400_000).toBe(0);

    feed.tick("AAPL", 196.5);
    expect(screen.getByTestId("price")).toHaveTextContent("$196.50");
    expect(chart()).toHaveAccessibleName("Apple Inc. share price, today: up 0.77%");
  });

  it("renders period tabs with roles and moves selection by keyboard", async () => {
    const user = userEvent.setup();
    const feed = setup();
    feed.snapshot("AAPL", 194.21, 195);
    await screen.findByRole("img");

    expect(screen.getByRole("tablist", { name: "Period" })).toBeInTheDocument();
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["1D", "1W", "1M", "1Y", "5Y"]);
    expect(screen.getByRole("tab", { name: "1D" })).toHaveAttribute("aria-selected", "true");

    screen.getByRole("tab", { name: "1D" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "1W" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "1W" })).toHaveFocus();
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "5Y" })).toHaveAttribute("aria-selected", "true");
  });

  it("switching Period selects at once, fetches, and dims the old chart under a status", async () => {
    const user = userEvent.setup();
    const feed = setup();
    feed.snapshot("AAPL", 194.21, 195);
    await screen.findByRole("img");

    let release: () => void = () => {};
    handler = (url) =>
      new Promise<Response>((resolve) => {
        release = () => resolve(candlesFor(url, 150, 190));
      }) as unknown as Response;

    await user.click(screen.getByRole("tab", { name: "1M" }));
    expect(screen.getByRole("tab", { name: "1M" })).toHaveAttribute("aria-selected", "true");
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Loading 1M"));
    // Old chart and old Change stay.
    expect(chart()).toHaveAccessibleName(/today/);
    expect(screen.getByTestId("change-line")).toHaveTextContent("Today");
    const lastUrl = new URL(String(fetchMock.mock.calls.at(-1)?.[0]));
    expect(lastUrl.searchParams.get("resolution")).toBe("240");

    release();
    await waitFor(() => expect(screen.getByRole("status")).toBeEmpty());
    expect(chart()).toHaveAccessibleName("Apple Inc. share price, past month: up 29.47%");
    expect(screen.getByTestId("change-line")).toHaveTextContent("up 44.21 (29.47%) Past month");
  });

  it("does not refetch when switching back to a fresh Period", async () => {
    const user = userEvent.setup();
    const feed = setup();
    feed.snapshot("AAPL", 194.21, 195);
    await screen.findByRole("img");
    await user.click(screen.getByRole("tab", { name: "1W" }));
    await waitFor(() => expect(chart()).toHaveAccessibleName(/past week/));
    const calls = fetchMock.mock.calls.length;
    await user.click(screen.getByRole("tab", { name: "1D" }));
    await waitFor(() => expect(chart()).toHaveAccessibleName(/today/));
    expect(fetchMock.mock.calls.length).toBe(calls);
  });

  it("shows the chart error, keeps the price live, and Try again refetches", async () => {
    const user = userEvent.setup();
    const feed = setup();
    feed.snapshot("AAPL", 194.21, 195);
    await screen.findByRole("img");

    handler = () => new Response("nope", { status: 500 });
    await user.click(screen.getByRole("tab", { name: "1M" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Couldn't load the 1M chart");
    expect(alert).toHaveTextContent("The price above is still live.");
    expect(chart()).toBeInTheDocument(); // previous chart stays, dimmed

    feed.tick("AAPL", 197.77);
    expect(screen.getByTestId("price")).toHaveTextContent("$197.77");

    handler = (url) => candlesFor(url, 150, 190);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    expect(chart()).toHaveAccessibleName(/past month/);
  });

  it("keeps a working chart when a background refetch fails", async () => {
    const feed = setup();
    feed.snapshot("AAPL", 194.21, 195);
    await screen.findByRole("img");
    const chartBox = chart().parentElement?.parentElement;

    // The 1D interval refetch hits a feed outage: the data already shown must stay untouched.
    handler = () => new Response("nope", { status: 500 });
    await act(() => feed.queryClient.refetchQueries({ queryKey: ["candles", "AAPL", "1D"] }));

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
    expect(chart()).toHaveAccessibleName(/today/);
    expect(chartBox).not.toHaveClass("opacity-[0.08]");

    // A load that leaves the selected Period with nothing still reports the failure.
    await userEvent.setup().click(screen.getByRole("tab", { name: "1M" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the 1M chart");
  });

  it("fills the Today block from the live store", () => {
    const feed = setup();
    feed.snapshot("AAPL", 194.21, 195, 195.5, 199.99);
    expect(screen.getByRole("heading", { name: "Today" })).toBeInTheDocument();
    const value = (label: string) => screen.getByText(label).nextElementSibling;
    expect(value("Open")).toHaveTextContent("$195.50");
    expect(value("High")).toHaveTextContent("$199.99");
    expect(value("Low")).toHaveTextContent("$190.00");
    expect(value("Prev close")).toHaveTextContent("$195.00");
  });

  it("toggles between Line and Candles, relabels the chart and keeps the Period", async () => {
    const user = userEvent.setup();
    const feed = setup();
    feed.snapshot("AAPL", 194.21, 195);
    await screen.findByRole("img");

    const group = screen.getByRole("radiogroup", { name: "Chart type" });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Line" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Candles" })).toHaveAttribute("aria-checked", "false");
    expect(chart()).not.toHaveAccessibleName(/candlestick/);

    await user.click(screen.getByRole("radio", { name: "Candles" }));
    expect(screen.getByRole("radio", { name: "Candles" })).toHaveAttribute("aria-checked", "true");
    expect(chart()).toHaveAccessibleName(
      "Apple Inc. share price, today: down 0.41%, candlestick chart",
    );

    await user.click(screen.getByRole("tab", { name: "1W" }));
    await waitFor(() => expect(chart()).toHaveAccessibleName(/past week.*candlestick chart$/));
    expect(screen.getByRole("tab", { name: "1W" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("radio", { name: "Candles" })).toHaveAttribute("aria-checked", "true");

    await user.click(screen.getByRole("radio", { name: "Line" }));
    expect(chart()).not.toHaveAccessibleName(/candlestick/);
    expect(screen.getByRole("tab", { name: "1W" })).toHaveAttribute("aria-selected", "true");
  });

  it("moves the chart type with the arrow keys; only the checked radio is tabbable", async () => {
    const user = userEvent.setup();
    setup();
    const line = screen.getByRole("radio", { name: "Line" });
    const candles = screen.getByRole("radio", { name: "Candles" });
    expect(line).toHaveAttribute("tabindex", "0");
    expect(candles).toHaveAttribute("tabindex", "-1");

    line.focus();
    await user.keyboard("{ArrowRight}");
    expect(candles).toHaveAttribute("aria-checked", "true");
    expect(candles).toHaveFocus();
    expect(candles).toHaveAttribute("tabindex", "0");
    expect(line).toHaveAttribute("tabindex", "-1");
    await user.keyboard("{ArrowRight}");
    expect(line).toHaveAttribute("aria-checked", "true");
    expect(line).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    expect(candles).toHaveAttribute("aria-checked", "true");
  });

  it("keeps an empty status region mounted while idle", async () => {
    const feed = setup();
    feed.snapshot("AAPL", 194.21, 195);
    await screen.findByRole("img");
    expect(screen.getByRole("status")).toBeEmpty();
  });

  it("shows disabled, labelled Buy, Sell and Set alert with the watch-only line", async () => {
    setup();
    for (const name of ["Buy", "Sell", "Set alert"]) {
      const button = screen.getByRole("button", { name });
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute("aria-disabled", "true");
    }
    expect(
      screen.getByText(
        "Trading and price alerts are coming soon. For now, Sarwatch is watch-only.",
      ),
    ).toBeInTheDocument();
  });

  it("shows Fundamentals with four placeholder items and a Soon tag", () => {
    setup();
    const section = screen.getByRole("region", { name: /Fundamentals/ });
    expect(section).toHaveTextContent("Soon");
    const terms = within(section)
      .getAllByRole("term")
      .map((t) => t.textContent);
    expect(terms).toEqual(["Volume", "Market cap", "P/E ratio", "52-week range"]);
    expect(
      within(section)
        .getAllByRole("definition")
        .map((d) => d.textContent),
    ).toEqual(["—", "—", "—", "—"]);
  });

  it("hides the trade actions and Fundamentals when embedded", () => {
    setup(true);
    expect(screen.queryByRole("button", { name: "Buy" })).not.toBeInTheDocument();
    expect(screen.queryByText(/watch-only/)).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /Fundamentals/ })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Today" })).toBeInTheDocument();
  });
});
