import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/lib/query-provider";
import { StarButton } from "./star-button";

const clerk = { isSignedIn: true as boolean | undefined, openSignIn: vi.fn() };
vi.mock("@/features/auth", () => ({
  useAppAuth: () => ({
    isLoaded: true,
    isSignedIn: clerk.isSignedIn,
    userId: clerk.isSignedIn ? "user_1" : null,
    openSignIn: clerk.openSignIn,
  }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

type Call = { url: string; method: string };
let calls: Call[];
let starred: string[];
let failWrites: boolean;

beforeEach(() => {
  clerk.isSignedIn = true;
  clerk.openSignIn.mockClear();
  vi.mocked(toast.error).mockClear();
  calls = [];
  starred = ["MSFT"];
  failWrites = false;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method });
      if (method === "GET") return Response.json({ symbols: starred });
      if (failWrites) return new Response(null, { status: 500 });
      const symbol = url.split("/").pop() as string;
      starred =
        method === "PUT" ? [...new Set([...starred, symbol])] : starred.filter((x) => x !== symbol);
      return new Response(null, { status: 204 });
    }),
  );
});

function renderStars(...symbols: string[]) {
  const client = createQueryClient({ retry: false });
  render(
    <QueryClientProvider client={client}>
      {symbols.map((s, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the same Symbol is rendered twice on purpose
        <StarButton key={i} symbol={s} />
      ))}
    </QueryClientProvider>,
  );
}

const writes = () => calls.filter((c) => c.method !== "GET");

describe("StarButton signed out", () => {
  it("shows off, opens sign-in on click and never calls the API", async () => {
    clerk.isSignedIn = false;
    renderStars("AAPL");
    const star = screen.getByRole("button", { name: "Add AAPL to watchlist" });
    expect(star).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(star);
    expect(clerk.openSignIn).toHaveBeenCalledOnce();
    expect(calls).toEqual([]);
  });
});

describe("StarButton signed in", () => {
  it("reflects the Watchlist: starred Symbols are pressed with the remove label", async () => {
    renderStars("MSFT", "AAPL");
    expect(
      await screen.findByRole("button", { name: "Remove MSFT from watchlist" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Add AAPL to watchlist" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("flips optimistically and calls PUT, then DELETE to unstar", async () => {
    renderStars("AAPL");
    await waitFor(() => expect(calls).toHaveLength(1));
    await userEvent.click(screen.getByRole("button", { name: "Add AAPL to watchlist" }));
    expect(
      await screen.findByRole("button", { name: "Remove AAPL from watchlist" }),
    ).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(writes()).toEqual([{ url: "/api/watchlist/AAPL", method: "PUT" }]));

    await userEvent.click(screen.getByRole("button", { name: "Remove AAPL from watchlist" }));
    expect(screen.getByRole("button", { name: "Add AAPL to watchlist" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await waitFor(() =>
      expect(writes().at(-1)).toEqual({ url: "/api/watchlist/AAPL", method: "DELETE" }),
    );
  });

  it("rolls back and toasts when the save fails", async () => {
    failWrites = true;
    renderStars("AAPL");
    await waitFor(() => expect(calls).toHaveLength(1));
    await userEvent.click(screen.getByRole("button", { name: "Add AAPL to watchlist" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Couldn't update your watchlist"));
    expect(await screen.findByRole("button", { name: "Add AAPL to watchlist" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("keeps two stars for the same Symbol in sync", async () => {
    renderStars("AAPL", "AAPL");
    await waitFor(() => expect(calls).toHaveLength(1));
    const [first] = screen.getAllByRole("button", { name: "Add AAPL to watchlist" });
    await userEvent.click(first as HTMLElement);
    await screen.findAllByRole("button", { name: "Remove AAPL from watchlist" });
    const pressed = screen.getAllByRole("button", { name: "Remove AAPL from watchlist" });
    expect(pressed).toHaveLength(2);
    for (const b of pressed) expect(b).toHaveAttribute("aria-pressed", "true");
  });
});
