import type { FeedClient, FeedListener } from "@sarwatch/feed-client";
import type { Stock } from "@sarwatch/protocol";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { FeedProvider } from "@/features/feed";
import { createQueryClient } from "@/lib/query-provider";
import { stubChartSize } from "@/test/chart-env";
import { MarketView } from "./market-view";

// The shared test setup stubs the watchlist feature; these tests need the real hook and star.
vi.mock("@/features/watchlist", async () => await vi.importActual("@/features/watchlist"));

const clerk = vi.hoisted(() => ({
  isSignedIn: true as boolean | undefined,
  openSignIn: vi.fn(),
}));
vi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ isSignedIn: clerk.isSignedIn, userId: clerk.isSignedIn ? "user_1" : null }),
  useClerk: () => ({ openSignIn: clerk.openSignIn }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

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
    useSearchParams: () => useSyncExternalStore(subscribe, () => nav.params),
  };
});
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
  };
}

let starred: string[];
let watchlistStatus: number;
let gets: number;
beforeEach(() => {
  clerk.isSignedIn = true;
  clerk.openSignIn.mockClear();
  starred = ["MSFT", "AAPL", "ZZZZ"]; // ZZZZ is not in the Market
  watchlistStatus = 200;
  gets = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) => {
      if (!url.startsWith("/api/watchlist")) return new Promise(() => {});
      const method = init?.method ?? "GET";
      if (method === "GET") {
        gets += 1;
        if (watchlistStatus !== 200) return Promise.resolve(new Response(null, { status: 500 }));
        return Promise.resolve(Response.json({ symbols: starred }));
      }
      const symbol = url.split("/").pop() as string;
      starred =
        method === "PUT" ? [...new Set([...starred, symbol])] : starred.filter((x) => x !== symbol);
      return Promise.resolve(new Response(null, { status: 204 }));
    }),
  );
  // Next syncs the History API into `useSearchParams`; the mock does the same.
  // Kept as a spy for its side effect only; selection tests assert on the resulting params.
  vi.spyOn(window.history, "pushState").mockImplementation((_s, _t, url) =>
    navigate(String(url).split("?")[1] ?? ""),
  );
  replace = vi
    .spyOn(window.history, "replaceState")
    .mockImplementation((_s, _t, url) => navigate(String(url).split("?")[1] ?? ""));
  nav.params = new URLSearchParams("tab=watchlist");
});

afterEach(() => {
  vi.restoreAllMocks();
});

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

describe("tabs", () => {
  it("exposes a tablist with roving tabindex and the active tab selected", async () => {
    setup();
    await screen.findByRole("tab", { name: "Watchlist · 2" });
    const tabs = screen.getAllByRole("tab");
    expect(within(screen.getByRole("tablist")).getAllByRole("tab")).toHaveLength(2);
    expect(tabs[0]).toHaveAccessibleName("All");
    expect(tabs[1]).toHaveAccessibleName("Watchlist · 2");
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");
    expect(tabs[0]).toHaveAttribute("aria-selected", "false");
    expect(tabs[1]).toHaveAttribute("tabindex", "0");
    expect(tabs[0]).toHaveAttribute("tabindex", "-1");
  });

  it("round-trips the active tab through ?tab=", async () => {
    nav.params = new URLSearchParams("sort=gainers");
    setup();
    const user = userEvent.setup();
    expect(screen.getByRole("tab", { name: "All" })).toHaveAttribute("aria-selected", "true");
    await user.click(screen.getByRole("tab", { name: /^Watchlist/ }));
    expect(replace).toHaveBeenLastCalledWith(null, "", "/markets?sort=gainers&tab=watchlist");
    expect(screen.getByRole("tab", { name: /^Watchlist/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await user.click(screen.getByRole("tab", { name: "All" }));
    expect(replace).toHaveBeenLastCalledWith(null, "", "/markets?sort=gainers");
    navigate("tab=watchlist");
    expect(screen.getByRole("tab", { name: /^Watchlist/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("moves with the arrow keys, Home and End", async () => {
    nav.params = new URLSearchParams();
    setup();
    const user = userEvent.setup();
    screen.getByRole("tab", { name: "All" }).focus();
    await user.keyboard("{ArrowRight}");
    const watchlist = screen.getByRole("tab", { name: /^Watchlist/ });
    expect(watchlist).toHaveFocus();
    expect(watchlist).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "All" })).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: /^Watchlist/ })).toHaveFocus();
    await user.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: "All" })).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{End}");
    expect(screen.getByRole("tab", { name: /^Watchlist/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
});

describe("count", () => {
  it("counts starred Stocks in the Market only and lists just those", async () => {
    setup();
    expect(await screen.findByRole("tab", { name: "Watchlist · 2" })).toBeInTheDocument();
    expect(order()).toEqual(["AAPL", "MSFT"]);
  });

  it("is hidden while signed out", () => {
    clerk.isSignedIn = false;
    setup();
    expect(screen.getByRole("tab", { name: "Watchlist" })).toBeInTheDocument();
  });

  it("is hidden while loading", () => {
    setup();
    expect(screen.getByRole("tab", { name: "Watchlist" })).toBeInTheDocument();
  });

  it("is hidden when the query errored", async () => {
    watchlistStatus = 500;
    setup();
    await screen.findByRole("heading", { name: "Couldn't load your watchlist" });
    expect(screen.getByRole("tab", { name: "Watchlist" })).toBeInTheDocument();
  });

  it("shows the count on the All tab too", async () => {
    nav.params = new URLSearchParams();
    setup();
    expect(await screen.findByRole("tab", { name: "Watchlist · 2" })).toBeInTheDocument();
    expect(order()).toHaveLength(4);
  });
});

describe("states", () => {
  it("signed out: prompts and opens the Clerk modal", async () => {
    clerk.isSignedIn = false;
    setup();
    expect(screen.getByRole("heading", { name: "Sign in to see your watchlist" })).toBeVisible();
    const button = screen.getByRole("button", { name: "Sign in" });
    expect(button).toHaveClass("bg-blue");
    await userEvent.click(button);
    expect(clerk.openSignIn).toHaveBeenCalledOnce();
    expect(gets).toBe(0);
  });

  it("loading: five skeleton rows with the sweep", async () => {
    setup();
    const status = screen.getByRole("status", { name: "Loading your watchlist" });
    expect(status.querySelectorAll("li")).toHaveLength(5);
    expect(status.querySelector(".skeleton-sweep")).not.toBeNull();
    expect(screen.queryByRole("list", { name: "Stocks" })).toBeNull();
    await screen.findByRole("list", { name: "Stocks" });
    expect(screen.queryByRole("status", { name: "Loading your watchlist" })).toBeNull();
  });

  it("empty: Browse all stocks switches to the All tab", async () => {
    starred = ["ZZZZ"];
    setup();
    expect(await screen.findByRole("heading", { name: "Nothing starred yet" })).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Browse all stocks" }));
    expect(replace).toHaveBeenLastCalledWith(null, "", "/markets");
    expect(order()).toHaveLength(4);
  });

  it("error: Try again refetches", async () => {
    watchlistStatus = 500;
    setup();
    await screen.findByRole("heading", { name: "Couldn't load your watchlist" });
    const before = gets;
    watchlistStatus = 200;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByRole("list", { name: "Stocks" });
    expect(gets).toBeGreaterThan(before);
  });
});

describe("inside the tab", () => {
  it("search applies within the tab and shows No match", async () => {
    setup();
    await screen.findByRole("list", { name: "Stocks" });
    const search = screen.getByRole("searchbox");
    await userEvent.type(search, "micro");
    await waitFor(() => expect(order()).toEqual(["MSFT"]));
    await userEvent.clear(search);
    await userEvent.type(search, "tesla"); // a Stock, but not starred
    expect(await screen.findByRole("heading", { name: "No match for “tesla”" })).toBeVisible();
  });

  it("sort applies within the tab", async () => {
    nav.params = new URLSearchParams("tab=watchlist&sort=gainers");
    const feed = setup();
    await screen.findByRole("list", { name: "Stocks" });
    feed.snapshot("AAPL", 101, 100);
    feed.snapshot("MSFT", 105, 100);
    feed.snapshot("NVDA", 150, 100);
    feed.snapshot("TSLA", 90, 100);
    await waitFor(() => expect(order()).toEqual(["MSFT", "AAPL"]));
  });

  it("hides the indices and movers", async () => {
    setup();
    await screen.findByRole("list", { name: "Stocks" });
    expect(screen.queryByRole("region", { name: "Indices" })).toBeNull();
    expect(screen.queryByRole("list", { name: "Top movers today" })).toBeNull();
    await userEvent.click(screen.getByRole("tab", { name: "All" }));
    expect(screen.getByRole("region", { name: "Indices" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Top movers today" })).toBeInTheDocument();
  });

  it("unstarring removes the row and decrements the count", async () => {
    setup();
    await screen.findByRole("list", { name: "Stocks" });
    await userEvent.click(screen.getByRole("button", { name: "Remove AAPL from watchlist" }));
    await waitFor(() => expect(order()).toEqual(["MSFT"]));
    expect(screen.getByRole("tab", { name: "Watchlist · 1" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Remove MSFT from watchlist" }));
    expect(await screen.findByRole("heading", { name: "Nothing starred yet" })).toBeVisible();
  });
});

describe("desktop pane", () => {
  function stubDesktop() {
    stubChartSize();
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query) =>
        ({
          matches: true,
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList,
    );
  }

  it("falls back to the first Watchlist row when the selected Symbol is not starred", async () => {
    stubDesktop();
    nav.params = new URLSearchParams("tab=watchlist&symbol=TSLA");
    setup();
    await screen.findByRole("list", { name: "Stocks" });
    expect(screen.getByRole("heading", { level: 2, name: "Apple Inc." })).toBeVisible();
    vi.restoreAllMocks();
  });

  it("hides the pane's Indices and Movers on the Watchlist tab and shows them on All", async () => {
    stubDesktop();
    nav.params = new URLSearchParams("tab=watchlist&symbol=AAPL");
    setup();
    await screen.findByRole("list", { name: "Stocks" });
    expect(screen.queryByRole("region", { name: "Indices" })).toBeNull();
    expect(screen.queryByRole("list", { name: "Top movers today" })).toBeNull();
    expect(screen.queryByRole("complementary", { name: "Market" })).toBeNull(); // no sidebar
    await userEvent.click(screen.getByRole("tab", { name: "All" }));
    expect(screen.getByRole("complementary", { name: "Market" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Indices" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Top movers today" })).toBeInTheDocument();
    vi.restoreAllMocks();
  });
});
