"use client";

import type { FeedClient } from "@sarwatch/feed-client";
import type { ReactNode } from "react";
import { createContext, useContext, useEffect, useState } from "react";
import type { FeedSession } from "./session";
import { createFeedSession } from "./session";
import type { FeedStore } from "./store";
import { createFeedStore } from "./store";

interface FeedContextValue {
  store: FeedStore;
  session: FeedSession;
}

const FeedContext = createContext<FeedContextValue | null>(null);

interface FeedProviderProps {
  children: ReactNode;
  /** Test seam: supply a fake feed client. */
  createClient?: () => FeedClient;
}

/** One feed client and one store per browser session. */
export function FeedProvider({ children, createClient }: FeedProviderProps) {
  const [value] = useState<FeedContextValue>(() => {
    const store = createFeedStore();
    return { store, session: createFeedSession(store, createClient) };
  });

  // Closing on unmount; the session recreates its client if subscribed again (StrictMode).
  useEffect(() => () => value.session.close(), [value]);

  return <FeedContext.Provider value={value}>{children}</FeedContext.Provider>;
}

export function useFeedContext(): FeedContextValue {
  const ctx = useContext(FeedContext);
  if (!ctx) throw new Error("useLivePrice and useFeedStatus need a <FeedProvider>");
  return ctx;
}
