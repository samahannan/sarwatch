"use client";

import { useAuth } from "@clerk/nextjs";
import { useQuery } from "@tanstack/react-query";
import { fetchWatchlist } from "@/lib/watchlist-api";

export const WATCHLIST_KEY = ["watchlist"] as const;

/** The signed-in user's starred Symbols. Never fetched while signed out. */
export function useWatchlist() {
  const { isSignedIn } = useAuth();
  return useQuery({
    queryKey: WATCHLIST_KEY,
    queryFn: ({ signal }) => fetchWatchlist(signal),
    enabled: !!isSignedIn,
  });
}
