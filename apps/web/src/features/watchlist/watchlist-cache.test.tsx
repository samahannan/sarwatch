import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/lib/query-provider";
import { StarButton } from "./star-button";
import { useWatchlist } from "./use-watchlist";

const clerk = vi.hoisted(() => ({
  userId: "user_a" as string | null,
  openSignIn: vi.fn(),
}));
vi.mock("@/features/auth", () => ({
  useAppAuth: () => ({
    isLoaded: true,
    isSignedIn: !!clerk.userId,
    userId: clerk.userId,
    openSignIn: clerk.openSignIn,
  }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

type Pending = { method: string; url: string; resolve: (status: number) => void };
let lists: Record<string, string[]>;
let pending: Pending[];
let deferWrites: boolean;
let gets: number;

beforeEach(() => {
  clerk.userId = "user_a";
  vi.mocked(toast.error).mockClear();
  lists = { user_a: ["AAPL"], user_b: ["MSFT"] };
  pending = [];
  deferWrites = false;
  gets = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      if (method === "GET") {
        gets += 1;
        return Promise.resolve(Response.json({ symbols: lists[clerk.userId as string] ?? [] }));
      }
      if (!deferWrites) return Promise.resolve(new Response(null, { status: 204 }));
      return new Promise<Response>((resolve) => {
        pending.push({
          method,
          url,
          resolve: (status) => resolve(new Response(null, { status })),
        });
      });
    }),
  );
});

function Symbols() {
  const { data } = useWatchlist();
  return <p data-testid="list">{(data ?? []).join(",")}</p>;
}

const wrap = (client = createQueryClient({ retry: false })) => (
  <QueryClientProvider client={client}>
    <Symbols />
    <StarButton symbol="AAPL" />
    <StarButton symbol="MSFT" />
  </QueryClientProvider>
);

const pressed = (symbol: string) =>
  screen.getAllByTestId(`star-${symbol}`)[0]?.getAttribute("aria-pressed") === "true";

describe("user-scoped cache", () => {
  it("never shows user A's stars to user B, and drops A's cache entry", async () => {
    const client = createQueryClient({ retry: false });
    const { rerender } = render(wrap(client));
    await waitFor(() => expect(screen.getByTestId("list")).toHaveTextContent("AAPL"));

    clerk.userId = "user_b";
    rerender(wrap(client));
    // B's first render has no data of its own: A's list is gone, not shown for B.
    expect(screen.getByTestId("list")).toHaveTextContent("");
    expect(pressed("AAPL")).toBe(false);
    expect(client.getQueryData(["watchlist", "user_a"])).toBeUndefined();
    await waitFor(() => expect(screen.getByTestId("list")).toHaveTextContent("MSFT"));
    expect(pressed("AAPL")).toBe(false);
  });

  it("shows nothing once signed out", async () => {
    const client = createQueryClient({ retry: false });
    const { rerender } = render(wrap(client));
    await waitFor(() => expect(screen.getByTestId("list")).toHaveTextContent("AAPL"));
    clerk.userId = null;
    rerender(wrap(client));
    expect(screen.getByTestId("list")).toHaveTextContent("");
    expect(client.getQueryData(["watchlist", "user_a"])).toBeUndefined();
  });
});

describe("star mutations", () => {
  const click = (symbol: string) =>
    act(() => {
      screen.getAllByTestId(`star-${symbol}`)[0]?.click();
    });

  it("a failed star of A rolls back A only: B, starred meanwhile, stays starred", async () => {
    lists.user_a = [];
    render(wrap());
    await waitFor(() => expect(gets).toBe(1));
    await waitFor(() => expect(screen.getByTestId("list")).toBeInTheDocument());
    deferWrites = true;
    click("AAPL");
    click("MSFT");
    await waitFor(() => expect(pending).toHaveLength(2));
    expect(pressed("AAPL")).toBe(true);
    expect(pressed("MSFT")).toBe(true);

    lists.user_a = ["MSFT"]; // the server saw only B succeed
    await act(async () => {
      pending.find((p) => p.url.endsWith("/AAPL"))?.resolve(500);
    });
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(pressed("AAPL")).toBe(false);
    expect(pressed("MSFT")).toBe(true);
    await act(async () => {
      pending.find((p) => p.url.endsWith("/MSFT"))?.resolve(204);
    });
    await waitFor(() => expect(pressed("MSFT")).toBe(true));
  });

  it("does not refetch while another star is in flight, so it does not flicker off", async () => {
    lists.user_a = [];
    render(wrap());
    await waitFor(() => expect(gets).toBe(1));
    await waitFor(() => expect(screen.getByTestId("list")).toBeInTheDocument());
    deferWrites = true;
    click("AAPL");
    click("MSFT");
    await waitFor(() => expect(pending).toHaveLength(2));

    // A settles first; the server has not applied B yet, so a refetch now would drop B.
    lists.user_a = ["AAPL"];
    await act(async () => {
      pending.find((p) => p.url.endsWith("/AAPL"))?.resolve(204);
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(gets).toBe(1);
    expect(pressed("MSFT")).toBe(true);

    // The last one to settle repairs the list from the server.
    lists.user_a = ["AAPL", "MSFT"];
    await act(async () => {
      pending.find((p) => p.url.endsWith("/MSFT"))?.resolve(204);
    });
    await waitFor(() => expect(gets).toBe(2));
    await waitFor(() => expect(screen.getByTestId("list")).toHaveTextContent("AAPL,MSFT"));
  });
});
