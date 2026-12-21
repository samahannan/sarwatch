"use client";

import { useFeedStatus } from "@/features/feed";
import { formatTime } from "@/lib/format";

/** Shown when the feed is down after prices were already received. */
export function ReconnectingBanner() {
  const { status, lastTickAt } = useFeedStatus();
  if (status === "live" || lastTickAt === null) return null;
  return (
    <div role="status" className="type-small mt-4 rounded-lg bg-fill px-4 py-3">
      Reconnecting… Prices as of {formatTime(lastTickAt)}
    </div>
  );
}
