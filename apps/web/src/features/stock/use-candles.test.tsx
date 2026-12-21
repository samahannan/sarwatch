import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/lib/query-provider";
import { useCandles } from "./use-candles";

const fetchMock = vi.fn(() =>
  Promise.resolve(
    new Response(JSON.stringify({ symbol: "AAPL", resolution: 5, candles: [] }), { status: 200 }),
  ),
);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  fetchMock.mockClear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function mount(period: "1D" | "1W" | "1M") {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={createQueryClient({ retry: false })}>
      {children}
    </QueryClientProvider>
  );
  return renderHook(() => useCandles("AAPL", period), { wrapper });
}

describe("useCandles refetching", () => {
  it("refetches 1D every 5 minutes in the background, without a loading state", async () => {
    const { result } = mount("1D");
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.current.isPlaceholderData).toBe(false);
    expect(result.current.data?.period).toBe("1D");
  });

  it("refetches 1W hourly", async () => {
    mount("1W");
    await vi.advanceTimersByTimeAsync(59 * 60_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not refetch 1M while open", async () => {
    mount("1M");
    await vi.advanceTimersByTimeAsync(3 * 60 * 60_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
