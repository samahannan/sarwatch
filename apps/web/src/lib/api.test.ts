import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchCandles } from "./api";

const fetchMock = vi.fn(() =>
  Promise.resolve(
    new Response(JSON.stringify({ symbol: "AAPL", resolution: 5, candles: [] }), { status: 200 }),
  ),
);
vi.stubGlobal("fetch", fetchMock);
afterEach(() => fetchMock.mockClear());

const query = (call: unknown[]) => new URL(String(call[0])).searchParams;

describe("fetchCandles", () => {
  const now = Date.UTC(2026, 5, 15, 12, 34, 56, 789);

  it("snaps the range to a grid so nearby requests share a URL", async () => {
    await fetchCandles("AAPL", "1D", undefined, now);
    await fetchCandles("AAPL", "1D", undefined, now + 1_000);
    const [a, b] = fetchMock.mock.calls.map(query);
    expect(a?.get("from")).toBe(String(Date.UTC(2026, 5, 15)));
    expect(Number(a?.get("to")) % 15_000).toBe(0);
    expect(a?.get("to")).toBe(String(Date.UTC(2026, 5, 15, 12, 34, 45)));
    expect(a?.get("to")).toBe(b?.get("to"));
  });

  it("rounds from down and to up to the resolution grid on longer Periods", async () => {
    await fetchCandles("AAPL", "1W", undefined, now);
    const q = query(fetchMock.mock.calls[0] ?? []);
    const hour = 3_600_000;
    expect(Number(q.get("from")) % hour).toBe(0);
    expect(Number(q.get("from"))).toBeLessThanOrEqual(now - 7 * 86_400_000);
    expect(q.get("to")).toBe(String(Date.UTC(2026, 5, 15, 13)));
  });
});
