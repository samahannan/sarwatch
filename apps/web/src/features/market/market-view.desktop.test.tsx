import type { FeedClient, FeedListener } from "@sarwatch/feed-client";
import type { Stock } from "@sarwatch/protocol";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { FeedProvider } from "@/features/feed";
import { createQueryClient } from "@/lib/query-provider";
import { stubChartSize } from "@/test/chart-env";
import { MarketView } from "./market-view";

let push: MockInstance<History["pushState"]>;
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
  };
}

function setup() {
  const feed = createFakeFeed();
  render(
    <QueryClientProvider client={createQueryClient({ retry: false })}>
      <FeedProvider createClient={() => feed.client}>
        <MarketView stocks={stocks} header={<h1>Markets</h1>} />
      </FeedProvider>
    </QueryClientProvider>,
  );
  return feed;
}

/** Stub the 720px breakpoint: jsdom has no layout, so `matchMedia` decides the layout. */
function stubDesktop(matches: boolean) {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) =>
      ({
        matches,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
}

const rowList = () => screen.getByRole("list", { name: "Stocks" });
const rowButton = (name: RegExp) => within(rowList()).getByRole("button", { name });
const paneHeading = () =>
  screen.getByRole("heading", { level: 2, name: /Apple|Tesla|NVIDIA|Micro/ });

beforeEach(() => {
  // Candles and sparklines fetch; these tests are about selection, so requests never settle.
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  // Next syncs the History API into `useSearchParams`; the mock does the same.
  push = vi
    .spyOn(window.history, "pushState")
    .mockImplementation((_s, _t, url) => navigate(String(url).split("?")[1] ?? ""));
  replace = vi
    .spyOn(window.history, "replaceState")
    .mockImplementation((_s, _t, url) => navigate(String(url).split("?")[1] ?? ""));
  nav.params = new URLSearchParams();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("phone layout (below 720px)", () => {
  it("keeps rows as links, with no selection and no right pane", () => {
    stubDesktop(false);
    setup();
    const links = within(rowList()).getAllByRole("link");
    expect(links).toHaveLength(4);
    expect(links[0]).toHaveAttribute("href", "/markets/AAPL");
    expect(within(rowList()).queryAllByRole("button", { pressed: true })).toHaveLength(0);
    expect(screen.queryByRole("heading", { level: 2, name: "Apple Inc." })).toBeNull();
    expect(screen.getByRole("region", { name: "Indices" })).toBeInTheDocument();
  });

  it("renders the pane shell for CSS to show, with a skeleton and no live content", () => {
    stubDesktop(false);
    setup();
    const pane = screen.getByRole("region", { name: "Selected stock" });
    expect(pane).toHaveClass("hidden", "desk:block", "flex-[1_0_300px]");
    expect(within(pane).getByTestId("pane-skeleton")).toBeInTheDocument();
    expect(within(pane).queryByRole("heading")).toBeNull();
    expect(within(pane).queryByRole("list", { name: "Top movers today" })).toBeNull();
  });

  it("hides the phone indices and movers from the desktop breakpoint by CSS", () => {
    stubDesktop(false);
    setup();
    const phoneExtras = screen.getByRole("region", { name: "Indices" }).parentElement;
    expect(phoneExtras).toHaveClass("desk:hidden");
    expect(phoneExtras).toContainElement(screen.getByRole("list", { name: "Top movers today" }));
  });
});

describe("split view (from 720px)", () => {
  beforeEach(() => {
    stubDesktop(true);
    // jsdom has no layout: give the list's scroll element (and the chart) a size.
    stubChartSize();
    vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(600);
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(520);
  });

  it("selects the first Stock when ?symbol is absent, with its name as the pane heading", () => {
    setup();
    expect(rowButton(/Apple/)).toHaveAttribute("aria-pressed", "true");
    expect(rowButton(/Microsoft/)).toHaveAttribute("aria-pressed", "false");
    expect(paneHeading()).toHaveTextContent("Apple Inc.");
    expect(screen.getByRole("region", { name: "Apple Inc." })).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith(null, "", "/markets?symbol=AAPL");
  });

  it("keeps the pane on the same Stock while a live gainers sort reorders the list", async () => {
    vi.useFakeTimers();
    nav.params = new URLSearchParams("sort=gainers");
    const feed = setup();
    expect(paneHeading()).toHaveTextContent("Apple Inc.");
    // The first Stock was written to the URL once, so the pane no longer follows row one.
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith(null, "", "/markets?sort=gainers&symbol=AAPL");

    feed.snapshot("AAPL", 99, 100);
    feed.snapshot("MSFT", 101, 100);
    feed.snapshot("NVDA", 105, 100);
    feed.snapshot("TSLA", 110, 100);
    act(() => {
      vi.advanceTimersByTime(3_500);
    });
    expect(within(rowList()).getAllByRole("listitem")[0]).toHaveTextContent("TSLA");
    expect(paneHeading()).toHaveTextContent("Apple Inc.");
    expect(replace).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("falls back to the first Stock in the current order for an invalid Symbol", () => {
    nav.params = new URLSearchParams("symbol=ZZZZ");
    setup();
    expect(rowButton(/Apple/)).toHaveAttribute("aria-pressed", "true");
    expect(paneHeading()).toHaveTextContent("Apple Inc.");
  });

  it("selects the Symbol in the URL on load", () => {
    nav.params = new URLSearchParams("symbol=NVDA");
    setup();
    expect(rowButton(/NVIDIA/)).toHaveAttribute("aria-pressed", "true");
    expect(rowButton(/Apple/)).toHaveAttribute("aria-pressed", "false");
    expect(paneHeading()).toHaveTextContent("NVIDIA Corporation");
  });

  it("clicking a row selects it: aria-pressed, ?symbol= and the pane follow", async () => {
    const user = userEvent.setup();
    setup();
    await user.click(rowButton(/Tesla/));
    expect(push).toHaveBeenCalledWith(null, "", "/markets?symbol=TSLA");
    expect(rowButton(/Tesla/)).toHaveAttribute("aria-pressed", "true");
    expect(rowButton(/Apple/)).toHaveAttribute("aria-pressed", "false");
    expect(paneHeading()).toHaveTextContent("Tesla, Inc.");
  });

  it("keeps the sort param next to the Symbol", async () => {
    nav.params = new URLSearchParams("sort=gainers");
    const user = userEvent.setup();
    setup();
    await user.click(rowButton(/Tesla/));
    expect(push).toHaveBeenCalledWith(null, "", "/markets?sort=gainers&symbol=TSLA");
  });

  it("selects with the keyboard", async () => {
    const user = userEvent.setup();
    setup();
    rowButton(/NVIDIA/).focus();
    await user.keyboard("{Enter}");
    expect(push).toHaveBeenCalledWith(null, "", "/markets?symbol=NVDA");
    rowButton(/Microsoft/).focus();
    await user.keyboard(" ");
    expect(push).toHaveBeenLastCalledWith(null, "", "/markets?symbol=MSFT");
  });

  it("does not steal focus when the selection changes", async () => {
    const user = userEvent.setup();
    setup();
    const tesla = rowButton(/Tesla/);
    await user.click(tesla);
    expect(tesla).toHaveFocus();
  });

  it("sizes the list pane as a container and the right pane to stay at least 300px", () => {
    setup();
    const left = rowList().closest(".\\@container");
    expect(left).not.toBeNull();
    expect(left).toHaveClass("desk:flex-[0_1_520px]", "desk:min-w-0");
    expect(screen.getByRole("region", { name: "Apple Inc." })).toHaveClass(
      "flex-[1_0_300px]",
      "max-w-210",
    );
  });

  it("collapses the figures and hides the column header in a narrow list pane", () => {
    setup();
    // Stacked by default; three columns only from `desk` with a pane wider than 460px.
    expect(screen.getByTestId("figures-AAPL")).toHaveClass(
      "flex-col",
      "desk:@min-[461px]:flex-row",
    );
    const header = screen.getByText("Change %").closest("div[aria-hidden]");
    expect(header).toHaveClass("hidden", "desk:@min-[461px]:flex");
  });

  it("wraps the list in a tabpanel labelled by the active tab", () => {
    setup();
    const panel = screen.getByRole("tabpanel");
    expect(panel).toHaveAccessibleName("All");
    expect(screen.getByRole("tab", { name: "All" })).toHaveAttribute("aria-controls", panel.id);
    expect(panel).toContainElement(rowList());
  });

  it("restores the selection on back and forward", () => {
    setup();
    navigate("symbol=NVDA");
    expect(rowButton(/NVIDIA/)).toHaveAttribute("aria-pressed", "true");
    expect(paneHeading()).toHaveTextContent("NVIDIA Corporation");
    navigate("");
    expect(rowButton(/Apple/)).toHaveAttribute("aria-pressed", "true");
    expect(paneHeading()).toHaveTextContent("Apple Inc.");
  });

  it("rows keep a separate star button next to the selection button", () => {
    setup();
    const row = within(rowList()).getAllByRole("listitem")[0] as HTMLElement;
    expect(within(row).getByRole("button", { name: /Apple/ })).toHaveAttribute("aria-pressed");
    expect(within(row).getByRole("button", { name: "Add AAPL to watchlist" })).toBeInTheDocument();
    expect(row).toHaveAttribute("aria-posinset", "1");
    expect(row).toHaveAttribute("aria-setsize", "4");
  });

  it("shows desktop figure columns: price, change with glyph, signed change %", () => {
    const feed = setup();
    feed.snapshot("AAPL", 1234.56, 1200);
    const figures = screen.getByTestId("figures-AAPL");
    expect(figures).toHaveTextContent("$1,234.56");
    expect(figures).toHaveTextContent("▲ 34.56");
    expect(figures).toHaveTextContent("+2.88%");
    // The brackets are real text for the stacked layout; from the column breakpoint CSS hides them.
    expect(within(figures).getByText("(")).toHaveClass("desk:@min-[461px]:hidden");
    expect(within(figures).getByText(")")).toHaveClass("desk:@min-[461px]:hidden");
  });

  it("styles the selected row with fill and a bg monogram", () => {
    setup();
    const [first, second] = within(rowList()).getAllByRole("listitem");
    expect(first).toHaveClass("desk:bg-fill", "desk:rounded-xl");
    expect(first?.querySelector("span[aria-hidden]")).toHaveClass("desk:bg-bg");
    expect(second).not.toHaveClass("desk:bg-fill");
  });

  it("embeds the detail: Full page link and star, no trade actions or Fundamentals", () => {
    setup();
    const pane = screen.getByRole("region", { name: "Apple Inc." });
    expect(within(pane).getByRole("link", { name: "Full page" })).toHaveAttribute(
      "href",
      "/markets/AAPL",
    );
    expect(within(pane).getByRole("button", { name: "Add AAPL to watchlist" })).toBeInTheDocument();
    expect(within(pane).getByRole("heading", { name: "Today" })).toBeInTheDocument();
    expect(within(pane).queryByRole("button", { name: "Buy" })).toBeNull();
    expect(within(pane).queryByRole("heading", { name: /Fundamentals/ })).toBeNull();
    expect(within(pane).queryByRole("link", { name: /Markets$/ })).toBeNull();
  });

  it("moves Indices and the movers into the pane sidebar, five rows that select", async () => {
    const user = userEvent.setup();
    const feed = setup();
    feed.snapshot("AAPL", 101, 100);
    feed.snapshot("MSFT", 102, 100);
    feed.snapshot("NVDA", 95, 100);
    feed.snapshot("TSLA", 110, 100);

    // Only the pane carries them: the left column's phone sections are gone.
    expect(screen.getAllByRole("region", { name: "Indices" })).toHaveLength(1);
    const movers = await screen.findByRole("list", { name: "Top movers today" });
    expect(screen.getAllByRole("list", { name: "Top movers today" })).toHaveLength(1);
    const pane = screen.getByRole("region", { name: "Apple Inc." });
    expect(pane).toContainElement(movers);
    expect(pane).toContainElement(screen.getByRole("region", { name: "Indices" }));

    const tiles = await within(movers).findAllByRole("button");
    expect(tiles).toHaveLength(4); // only four Symbols have quotes here
    expect(tiles[0]).toHaveAccessibleName(/^TSLA \$/);
    await user.click(tiles[0] as HTMLElement);
    expect(push).toHaveBeenCalledWith(null, "", "/markets?symbol=TSLA");
    expect(rowButton(/Tesla/)).toHaveAttribute("aria-pressed", "true");
    expect(paneHeading()).toHaveTextContent("Tesla, Inc.");
  });

  it("keeps a selected Stock in the pane while search filters it out of the list", () => {
    vi.useFakeTimers();
    nav.params = new URLSearchParams("symbol=NVDA");
    setup();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "tesla" } });
    act(() => {
      vi.advanceTimersByTime(150);
    });
    vi.useRealTimers();
    expect(within(rowList()).getAllByRole("listitem")).toHaveLength(1);
    expect(rowButton(/Tesla/)).toHaveAttribute("aria-pressed", "false");
    expect(paneHeading()).toHaveTextContent("NVIDIA Corporation");
  });
});
