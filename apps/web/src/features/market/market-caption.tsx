"use client";

import { useFeedStatus } from "@/features/feed";

/** "N stocks · Live", or "Offline" whenever the feed is not live. */
export function MarketCaption({ count }: { count: number }) {
  const { status } = useFeedStatus();
  return (
    <p className="type-caption text-mute">
      {count} stocks · {status === "live" ? "Live" : "Offline"}
    </p>
  );
}
