import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// Route Handler tests run in the node environment, which has no `window`.
if (typeof window !== "undefined") {
  // jsdom has no matchMedia; next-themes reads it.
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });

  // jsdom does not implement scrolling; the window virtualizer calls it.
  window.scrollTo = () => {};
}

afterEach(() => {
  cleanup();
  if (typeof window !== "undefined") {
    window.localStorage.clear();
    document.documentElement.className = "";
  }
});

// Rows and headers render a StarButton, which needs Clerk and a QueryClient. Tests of those
// components only need a star-shaped button; the real one is tested in features/watchlist by
// importing `./star-button` directly, which this mock of the public entry does not touch.
vi.mock("@/features/watchlist", () => ({
  StarButton: ({ symbol }: { symbol: string }) => (
    <button
      type="button"
      aria-pressed="false"
      aria-label={`Add ${symbol} to watchlist`}
      data-testid={`star-${symbol}`}
    />
  ),
  useWatchlist: () => ({
    data: undefined,
    isPending: true,
    isError: false,
    refetch: vi.fn(),
  }),
}));

// Components read the auth state through `useAppAuth`; tests that care mock this module
// themselves, and `features/auth` has its own tests against the real provider.
vi.mock("@/features/auth", () => ({
  useAppAuth: () => ({
    isLoaded: true,
    isSignedIn: false,
    userId: null,
    configured: true,
    openSignIn: vi.fn(),
  }),
}));
