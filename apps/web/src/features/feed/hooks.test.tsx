import type { FeedClient } from "@sarwatch/feed-client";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FeedProvider, useFeedContext } from "./feed-provider";
import { STALE_AFTER_MS, useIsStale } from "./hooks";
import { STALE_CHECK_MS } from "./store";

const client: FeedClient = {
  subscribe: () => () => {},
  getStatus: () => "live",
  onStatusChange: () => () => {},
  getLastTickAt: () => null,
  connect() {},
  retry() {},
  close() {},
};

let renders = 0;
function Row({ id, updatedAt }: { id: number; updatedAt: number }) {
  renders += 1;
  return <span data-testid={`row-${id}`}>{useIsStale(updatedAt) ? "stale" : "fresh"}</span>;
}

const START = Date.UTC(2026, 0, 5, 12);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
  renders = 0;
});
afterEach(() => vi.useRealTimers());

describe("useIsStale", () => {
  it("runs one interval however many rows read it, and stops when they unmount", () => {
    const rows = Array.from({ length: 50 }, (_, id) => id);
    const { unmount } = render(
      <FeedProvider createClient={() => client}>
        {rows.map((id) => (
          <Row key={id} id={id} updatedAt={START} />
        ))}
      </FeedProvider>,
    );
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("flips to stale after 30 s, re-rendering a row only when its answer changes", () => {
    render(
      <FeedProvider createClient={() => client}>
        <Row id={1} updatedAt={START} />
      </FeedProvider>,
    );
    expect(screen.getByTestId("row-1")).toHaveTextContent("fresh");
    const before = renders;
    act(() => {
      vi.advanceTimersByTime(STALE_AFTER_MS - STALE_CHECK_MS);
    });
    expect(screen.getByTestId("row-1")).toHaveTextContent("fresh");
    expect(renders).toBe(before); // clock ticks do not re-render a row whose answer is unchanged
    act(() => {
      vi.advanceTimersByTime(2 * STALE_CHECK_MS);
    });
    expect(screen.getByTestId("row-1")).toHaveTextContent("stale");
  });

  it("is never stale without an update time", () => {
    function Probe() {
      useFeedContext();
      return <span data-testid="p">{useIsStale(undefined) ? "stale" : "fresh"}</span>;
    }
    render(
      <FeedProvider createClient={() => client}>
        <Probe />
      </FeedProvider>,
    );
    act(() => {
      vi.advanceTimersByTime(10 * STALE_AFTER_MS);
    });
    expect(screen.getByTestId("p")).toHaveTextContent("fresh");
  });
});
