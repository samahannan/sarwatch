"use client";

import { useReconnecting } from "@/features/feed";
import { formatTime } from "@/lib/format";

/**
 * Live region for a dropped feed. The status element is always rendered and only its contents
 * change, so screen readers announce the change. With prices on screen it says when they were last
 * updated; if the feed dropped before any price arrived it only says the feed is reconnecting.
 */
export function ReconnectingBanner() {
  const reconnecting = useReconnecting();
  return (
    <div
      role="status"
      aria-label="Connection status"
      className={reconnecting ? "type-small mt-4 rounded-lg bg-fill px-4 py-3" : undefined}
    >
      {reconnecting === null
        ? null
        : reconnecting.since === null
          ? "Reconnecting…"
          : `Reconnecting… Prices as of ${formatTime(reconnecting.since)}`}
    </div>
  );
}
