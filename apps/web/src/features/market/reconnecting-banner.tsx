"use client";

import { useOfflineSince } from "@/features/feed";
import { formatTime } from "@/lib/format";

/**
 * Live region for a dropped feed after prices were already received. The status element is
 * always rendered and only its contents change, so screen readers announce the change.
 */
export function ReconnectingBanner() {
  const offlineSince = useOfflineSince();
  return (
    <div
      role="status"
      aria-label="Connection status"
      className={offlineSince === null ? undefined : "type-small mt-4 rounded-lg bg-fill px-4 py-3"}
    >
      {offlineSince === null ? null : `Reconnecting… Prices as of ${formatTime(offlineSince)}`}
    </div>
  );
}
