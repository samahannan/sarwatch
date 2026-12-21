"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useAppAuth } from "@/features/auth";
import { fetchWatchlist } from "@/lib/watchlist-api";

/** Prefix of every Watchlist cache entry; the full key adds the user id. */
export const WATCHLIST_KEY = ["watchlist"] as const;

/** The cache key of one user's Watchlist (`null` while signed out). */
export const watchlistKey = (userId: string | null | undefined) =>
  [...WATCHLIST_KEY, userId ?? null] as const;

/**
 * The signed-in user's starred Symbols. Never fetched while signed out. The cache is keyed by user
 * id and entries of any other user are dropped, so a sign-out and sign-in in the same tab never
 * shows the previous user's stars.
 */
export function useWatchlist() {
  const { isSignedIn, userId } = useAppAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    queryClient.removeQueries({
      queryKey: WATCHLIST_KEY,
      predicate: (query) => query.queryKey[1] !== (userId ?? null),
    });
  }, [queryClient, userId]);

  return useQuery({
    queryKey: watchlistKey(userId),
    queryFn: ({ signal }) => fetchWatchlist(signal),
    enabled: !!isSignedIn && !!userId,
  });
}
