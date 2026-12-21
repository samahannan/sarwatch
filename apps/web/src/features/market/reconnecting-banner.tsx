"use client";

import { useEffect, useRef } from "react";
import { useFeedContext, useReconnecting } from "@/features/feed";
import { formatTime } from "@/lib/format";

/**
 * Live region for a dropped feed, with a "Retry now" button. The status element is always rendered
 * and only its contents change, so screen readers announce the change. With prices on screen it
 * says when they were last updated. While reconnecting the client retries on its own with growing
 * pauses; after its attempts run out it is `offline` and waits for the user, the browser coming
 * back online, or the tab regaining focus. Retry now skips the wait in both states.
 */
export function ReconnectingBanner() {
  const reconnecting = useReconnecting();
  const { session } = useFeedContext();
  const wrapper = useRef<HTMLDivElement>(null);
  const buttonFocused = useRef(false);
  const dropped = reconnecting !== null;
  // The button leaves the page once the feed is back. If it had focus, keyboard and screen-reader
  // users would be dropped at the top of the page, so focus moves to the banner's own wrapper (a
  // stable, programmatically focusable element) instead.
  useEffect(() => {
    if (!dropped && buttonFocused.current) {
      buttonFocused.current = false;
      wrapper.current?.focus();
    }
  }, [dropped]);
  const asOf = reconnecting?.since == null ? "" : ` Prices as of ${formatTime(reconnecting.since)}`;
  return (
    <div
      ref={wrapper}
      tabIndex={-1}
      className={
        reconnecting
          ? "type-small mt-4 flex items-center gap-3 rounded-lg bg-fill px-4 py-3 outline-none"
          : "outline-none"
      }
    >
      <div role="status" aria-label="Connection status" className="min-w-0 flex-1">
        {reconnecting === null
          ? null
          : reconnecting.offline
            ? `Can't reach the feed.${asOf}`
            : `Reconnecting…${asOf}`}
      </div>
      {reconnecting && (
        <button
          type="button"
          onClick={() => session.retry()}
          onFocus={() => {
            buttonFocused.current = true;
          }}
          onBlur={() => {
            buttonFocused.current = false;
          }}
          className="type-small inline-flex min-h-11 shrink-0 items-center rounded-lg bg-bg px-4 font-semibold text-ink"
        >
          Retry now
        </button>
      )}
    </div>
  );
}
