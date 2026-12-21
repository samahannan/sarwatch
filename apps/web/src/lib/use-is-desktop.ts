"use client";

import { useSyncExternalStore } from "react";

/** The single breakpoint (handoff section 4), the same 720px as Tailwind's `desk:`. */
const DESKTOP_QUERY = "(min-width: 720px)";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(DESKTOP_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/**
 * True from 720px. The server and the hydrating render say false (ADR-0005). The layout itself is
 * CSS (`desk:`), present in the server HTML; use this only for what CSS cannot do: choosing the
 * list virtualiser, mounting the pane's live content, and desktop-only behaviour such as the
 * implicit selection.
 */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  );
}
