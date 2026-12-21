"use client";

import { useConnectionStatus } from "@/features/feed";

const LABEL = {
  connecting: "Connecting…",
  live: "Live",
  reconnecting: "Offline",
  offline: "Offline",
};

/** "N stocks · Connecting…" at first, "Live" when live, "Offline" otherwise. */
export function MarketCaption({ count }: { count: number }) {
  const status = useConnectionStatus();
  return (
    <p className="type-caption text-mute">
      {count} stocks · {LABEL[status]}
    </p>
  );
}
