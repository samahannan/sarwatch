"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAppAuth } from "@/features/auth";
import { setStarred } from "@/lib/watchlist-api";
import { WATCHLIST_KEY, watchlistKey } from "./use-watchlist";

/** Add or remove one Symbol in a cached list; a missing list stays missing. */
function withSymbol(list: string[] | undefined, symbol: string, star: boolean) {
  if (!list) return list;
  if (star) return list.includes(symbol) ? list : [...list, symbol];
  return list.filter((s) => s !== symbol);
}

/**
 * Star or unstar one Symbol. The Watchlist cache flips immediately, so every star showing the
 * Symbol follows. A failure applies the inverse change for that Symbol only (never a snapshot of
 * the whole list, which would undo a concurrent star of another Symbol) and toasts. The list is
 * refetched once the last in-flight star settles.
 */
export function useToggleStar(symbol: string) {
  const queryClient = useQueryClient();
  const { userId } = useAppAuth();
  const key = watchlistKey(userId);
  return useMutation({
    mutationKey: WATCHLIST_KEY,
    mutationFn: (star: boolean) => setStarred(symbol, star),
    // One request at a time per Symbol, so quick double-taps cannot land out of order.
    scope: { id: `watchlist-${symbol}` },
    onMutate: async (star) => {
      await queryClient.cancelQueries({ queryKey: key });
      queryClient.setQueryData<string[] | undefined>(key, (list) => withSymbol(list, symbol, star));
    },
    onError: (_error, star) => {
      queryClient.setQueryData<string[] | undefined>(key, (list) =>
        withSymbol(list, symbol, !star),
      );
      toast.error("Couldn't update your watchlist");
    },
    onSettled: () => {
      // While another star is in flight its own settle will refetch; doing it now would overwrite
      // that star's optimistic state with a response that predates it.
      if (queryClient.isMutating({ mutationKey: WATCHLIST_KEY }) === 1) {
        return queryClient.invalidateQueries({ queryKey: key });
      }
    },
  });
}
