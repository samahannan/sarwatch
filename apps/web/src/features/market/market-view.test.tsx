import type { FeedClient, FeedListener } from "@sarwatch/feed-client";
import type { Stock } from "@sarwatch/protocol";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { FeedProvider } from "@/features/feed";
import { createQueryClient } from "@/lib/query-provider";
import { MarketView } from "./market-view";

let replace: MockInstance<History["replaceState"]>;

const nav = vi.hoisted(() => ({
  params: new URLSearchParams(),
  listeners: new Set<() => void>(),
}));

vi.mock("next/navigation", async () => {
  const { useSyncExternalStore } = await import("react");
  const subscribe = (l: () => void) => {
    nav.listeners.add(l);
    return () => nav.listeners.delete(l);
  };
  return {
    usePathname: () => "/markets",
    // Reactive like the real hook, so URL changes re-render the component.
    useSearchParams: () => useSyncExternalStore(subscribe, () => nav.params),
  };
});

/** Navigate: replace the search params and notify subscribers, as the router would. */
function navigate(query: string) {
  act(() => {
    nav.params = new URLSearchParams(query);
    for (const l of nav.listeners) l();
  });
}

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const stocks: Stock[] = [
  { symbol: "MSFT", name: "Microsoft Corporation" },
  { symbol: "AAPL", name: "Apple Inc." },
  { symbol: "TSLA", name: "Tesla, Inc." },
  { symbol: "NVDA", name: "NVIDIA Corporation" },
];

function createFakeFeed() {
  const listeners = new Map<string, Set<FeedListener>>();
  const client: FeedClient = {
    subscribe(symbol, listener) {
      const set = listeners.get(symbol) ?? new Set();
      set.add(listener);
      listeners.set(symbol, set);
      return () => set.delete(listener);
    },
    getStatus: () => "live",
    onStatusChange: () => () => {},
    getLastTickAt: () => null,
    connect() {},
    close() {},
  };
  return {
    client,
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

function setup() {
  const feed = createFakeFeed();
  render(
    <QueryClientProvider client={createQueryClient({ retry: false })}>
      <FeedProvider createClient={() => feed.client}>
        <MarketView stocks={stocks} />
      </FeedProvider>
    </QueryClientProvider>,
  );
  return feed;
}

const order = () =>
  within(screen.getByRole("list", { name: "Stocks" }))
    .getAllByRole("listitem")
    .map((li) => li.querySelector(".type-caption")?.textContent);

const type = (value: string) => {
  fireEvent.change(screen.getByRole("searchbox", { name: "Search by symbol or name" }), {
    target: { value },
  });
  act(() => {
    vi.advanceTimersByTime(150);
  });
};

beforeEach(() => {
  // Sparklines fetch Candles; these tests are about the list, so the request never settles.
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-05T12:00:00Z"));
  // Next syncs the History API into `useSearchParams`; the mock does the same.
  // Kept as a spy for its side effect only; selection tests assert on the resulting params.
  vi.spyOn(window.history, "pushState").mockImplementation((_s, _t, url) =>
    navigate(String(url).split("?")[1] ?? ""),
  );
  replace = vi
    .spyOn(window.history, "replaceState")
    .mockImplementation((_s, _t, url) => navigate(String(url).split("?")[1] ?? ""));
  nav.params = new URLSearchParams();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("search", () => {
  it("lists every Stock A to Z by default", () => {
    setup();
    expect(order()).toEqual(["AAPL", "MSFT", "NVDA", "TSLA"]);
  });

  it("filters by Symbol after the debounce, not before", () => {
    setup();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "aa" } });
    expect(order()).toHaveLength(4);
    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(order()).toEqual(["AAPL"]);
  });

  it("filters by name, case-insensitively", () => {
    setup();
    type("CORPORATION");
    expect(order()).toEqual(["MSFT", "NVDA"]);
  });

  it("keeps the input instant and the clear button resets the list", () => {
    setup();
    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "tes" } });
    expect(screen.getByRole("searchbox")).toHaveValue("tes");
    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(order()).toEqual(["TSLA"]);
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(order()).toHaveLength(4);
    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();
  });

  it("shows the no-match state and its action clears the search", () => {
    setup();
    type("zzz");
    expect(screen.getByRole("heading", { name: "No match for “zzz”" })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Stocks" })).toBeNull();
    const empty = screen.getByRole("heading", { name: /No match/ }).parentElement as HTMLElement;
    fireEvent.click(within(empty).getByRole("button", { name: "Clear search" }));
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(order()).toHaveLength(4);
  });

  it("hides the indices row while searching", () => {
    setup();
    expect(screen.getByRole("region", { name: "Indices" })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "a" } });
    expect(screen.queryByRole("region", { name: "Indices" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getByRole("region", { name: "Indices" })).toBeInTheDocument();
  });
});

describe("top movers", () => {
  it("shows the row and hides it while searching", () => {
    setup();
    expect(screen.getByRole("list", { name: "Top movers today" })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "a" } });
    expect(screen.queryByRole("list", { name: "Top movers today" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getByRole("list", { name: "Top movers today" })).toBeInTheDocument();
  });
});

describe("indices and tabs", () => {
  it("shows three Soon indices with dashes", () => {
    setup();
    const region = screen.getByRole("region", { name: "Indices" });
    for (const name of ["S&P 500", "Nasdaq 100", "Dow Jones"]) {
      expect(within(region).getByText(name)).toBeInTheDocument();
    }
    expect(within(region).getAllByText("Soon")).toHaveLength(3);
    for (const dash of within(region).getAllByText("—")) expect(dash).toHaveClass("text-faint");
  });
});

describe("sort", () => {
  const user = () => {
    // user-event awaits real timers; the menu tests need no fake clock.
    vi.useRealTimers();
    return userEvent.setup();
  };

  it("exposes a menu of radio items, keyboard operable, and writes the URL", async () => {
    const u = user();
    const feed = setup();
    for (const [s, p] of [
      ["AAPL", 101],
      ["MSFT", 105],
      ["NVDA", 98],
      ["TSLA", 110],
    ] as const)
      feed.snapshot(s, p, 100);
    const button = screen.getByRole("button", { name: "Sort: Symbol" });
    expect(button).toHaveTextContent("Symbol");
    button.focus();
    await u.keyboard("{Enter}");
    expect(screen.getByRole("menu")).toBeInTheDocument();
    const items = screen.getAllByRole("menuitemradio");
    expect(items.map((i) => i.textContent)).toEqual(["Symbol", "Top gainers", "Top losers"]);
    expect(items[0]).toHaveAttribute("aria-checked", "true");
    expect(items[1]).toHaveAttribute("aria-checked", "false");

    await u.keyboard("{ArrowDown}{Enter}");
    // The menu closes (jsdom never finishes its exit animation, so check the trigger).
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Sort: Top gainers" })).toHaveAttribute(
        "aria-expanded",
        "false",
      ),
    );
    expect(screen.getByRole("button", { name: "Sort: Top gainers" })).toBeInTheDocument();
    expect(replace).toHaveBeenCalledWith(null, "", "/markets?sort=gainers");
    await waitFor(() => expect(order()).toEqual(["TSLA", "MSFT", "AAPL", "NVDA"]));
  });

  it("removes the param when going back to Symbol", async () => {
    nav.params = new URLSearchParams("sort=losers");
    const u = user();
    setup();
    await u.click(screen.getByRole("button", { name: "Sort: Top losers" }));
    await u.click(await screen.findByRole("menuitemradio", { name: "Symbol" }));
    expect(replace).toHaveBeenCalledWith(null, "", "/markets");
  });

  it("applies ?sort=gainers on load, with snapshot-less Stocks last", () => {
    nav.params = new URLSearchParams("sort=gainers");
    const feed = setup();
    expect(screen.getByRole("button", { name: "Sort: Top gainers" })).toBeInTheDocument();
    expect(order()).toEqual(["AAPL", "MSFT", "NVDA", "TSLA"]);
    feed.snapshot("NVDA", 103, 100);
    feed.snapshot("AAPL", 99, 100);
    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(order()).toEqual(["NVDA", "AAPL", "MSFT", "TSLA"]);
  });

  it("sorts losers ascending", () => {
    nav.params = new URLSearchParams("sort=losers");
    const feed = setup();
    feed.snapshot("AAPL", 101, 100);
    feed.snapshot("TSLA", 90, 100);
    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(order()).toEqual(["TSLA", "AAPL", "MSFT", "NVDA"]);
  });

  it("reorders on a throttle, not on every Tick", () => {
    nav.params = new URLSearchParams("sort=gainers");
    const feed = setup();
    feed.snapshot("AAPL", 102, 100);
    feed.snapshot("MSFT", 101, 100);
    feed.snapshot("NVDA", 95, 100);
    feed.snapshot("TSLA", 94, 100);
    act(() => {
      vi.advanceTimersByTime(250); // every Stock has a quote: the throttle takes over after this
    });
    expect(order().slice(0, 2)).toEqual(["AAPL", "MSFT"]);

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    // The first change after a quiet period ranks at once; later ones wait for the window.
    feed.tick("MSFT", 110);
    expect(order().slice(0, 2)).toEqual(["MSFT", "AAPL"]);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    feed.tick("AAPL", 120);
    feed.tick("AAPL", 121);
    expect(screen.getByText("▲ 21.00 (21.00%)")).toBeInTheDocument(); // price is live...
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(order().slice(0, 2)).toEqual(["MSFT", "AAPL"]); // ...order is not
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(order().slice(0, 2)).toEqual(["AAPL", "MSFT"]);
  });

  it("follows later URL changes, such as back and forward", () => {
    const feed = setup();
    feed.snapshot("NVDA", 103, 100);
    feed.snapshot("AAPL", 99, 100);
    feed.snapshot("MSFT", 101, 100);
    feed.snapshot("TSLA", 90, 100);
    expect(screen.getByRole("button", { name: "Sort: Symbol" })).toBeInTheDocument();
    navigate("sort=gainers");
    expect(screen.getByRole("button", { name: "Sort: Top gainers" })).toBeInTheDocument();
    expect(order()).toEqual(["NVDA", "MSFT", "AAPL", "TSLA"]);
    navigate("");
    expect(screen.getByRole("button", { name: "Sort: Symbol" })).toBeInTheDocument();
    expect(order()).toEqual(["AAPL", "MSFT", "NVDA", "TSLA"]);
  });
});
