import type { FeedClient } from "@sarwatch/feed-client";
import type { Candle } from "@sarwatch/protocol";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { FeedProvider } from "@/features/feed";
import { createQueryClient } from "@/lib/query-provider";
import { stubChartSize } from "@/test/chart-env";
import { StockDetail } from "./stock-detail";
import { StockPageDetail } from "./stock-page-detail";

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
    usePathname: () => "/markets/AAPL",
    useSearchParams: () => useSyncExternalStore(subscribe, () => nav.params),
  };
});

function navigate(query: string) {
  act(() => {
    nav.params = new URLSearchParams(query);
    for (const l of nav.listeners) l();
  });
}

const client: FeedClient = {
  subscribe: () => () => {},
  getStatus: () => "live",
  onStatusChange: () => () => {},
  getLastTickAt: () => null,
  connect() {},
  retry() {},
  close() {},
};

const candles: Candle[] = [1, 2, 3].map((i) => ({
  ts: Date.now() - (4 - i) * 3_600_000,
  open: 100 + i,
  high: 101 + i,
  low: 99 + i,
  close: 100 + i,
}));
const requested: string[] = [];
let replace: MockInstance<History["replaceState"]>;

function ui(page: boolean) {
  return (
    <QueryClientProvider client={createQueryClient({ retry: false })}>
      <FeedProvider createClient={() => client}>
        {page ? (
          <StockPageDetail symbol="AAPL" name="Apple Inc." />
        ) : (
          <StockDetail symbol="AAPL" name="Apple Inc." embed />
        )}
      </FeedProvider>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  stubChartSize();
  requested.length = 0;
  vi.stubGlobal("fetch", (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    requested.push(url.searchParams.get("resolution") ?? "");
    return Promise.resolve(
      new Response(JSON.stringify({ symbol: "AAPL", resolution: 5, candles }), { status: 200 }),
    );
  });
  replace = vi
    .spyOn(window.history, "replaceState")
    .mockImplementation((_s, _t, url) => navigate(String(url).split("?")[1] ?? ""));
  nav.params = new URLSearchParams();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const selected = (name: string) => screen.getByRole("tab", { name });

describe("StockPageDetail", () => {
  it("starts on 1D and the line chart without a query", () => {
    render(ui(true));
    expect(selected("1D")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("radio", { name: "Line" })).toBeChecked();
  });

  it("reads ?period= and ?type= from the URL", async () => {
    nav.params = new URLSearchParams("period=1W&type=candles");
    render(ui(true));
    expect(selected("1W")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("radio", { name: "Candles" })).toBeChecked();
    await waitFor(() => expect(screen.getByRole("img")).toHaveAccessibleName(/candlestick/));
  });

  it("falls back to the defaults for invalid values", () => {
    nav.params = new URLSearchParams("period=3D&type=bars");
    render(ui(true));
    expect(selected("1D")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("radio", { name: "Line" })).toBeChecked();
  });

  it("writes the selection with replaceState, omitting defaults and keeping other params", async () => {
    const user = userEvent.setup();
    nav.params = new URLSearchParams("ref=x");
    render(ui(true));
    await user.click(selected("1M"));
    expect(replace).toHaveBeenLastCalledWith(null, "", "/markets/AAPL?ref=x&period=1M");
    await user.click(screen.getByRole("radio", { name: "Candles" }));
    expect(replace).toHaveBeenLastCalledWith(
      null,
      "",
      "/markets/AAPL?ref=x&period=1M&type=candles",
    );
    expect(selected("1M")).toHaveAttribute("aria-selected", "true");
    await user.click(selected("1D"));
    await user.click(screen.getByRole("radio", { name: "Line" }));
    expect(replace).toHaveBeenLastCalledWith(null, "", "/markets/AAPL?ref=x");
  });

  it("follows the URL when it changes (back and forward)", () => {
    render(ui(true));
    navigate("period=5Y");
    expect(selected("5Y")).toHaveAttribute("aria-selected", "true");
  });
});

describe("StockDetail in the pane", () => {
  it("keeps Period and chart type local: nothing is read from or written to the URL", async () => {
    const user = userEvent.setup();
    nav.params = new URLSearchParams("symbol=AAPL&period=1W");
    render(ui(false));
    expect(selected("1D")).toHaveAttribute("aria-selected", "true");
    await user.click(selected("1M"));
    expect(selected("1M")).toHaveAttribute("aria-selected", "true");
    expect(replace).not.toHaveBeenCalled();
  });
});
