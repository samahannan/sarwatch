"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { setStarred } from "@/lib/watchlist-api";
import { WATCHLIST_KEY } from "./use-watchlist";

/**
 * Star or unstar one Symbol. The `["watchlist"]` cache flips immediately, so every star showing
 * the Symbol follows; a failure restores the previous list and toasts.
 */
export function useToggleStar(symbol: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (star: boolean) => setStarred(symbol, star),
    // One request at a time per Symbol, so quick double-taps cannot land out of order.
    scope: { id: `watchlist-${symbol}` },
    onMutate: async (star) => {
      await queryClient.cancelQueries({ queryKey: WATCHLIST_KEY });
      const previous = queryClient.getQueryData<string[]>(WATCHLIST_KEY);
      queryClient.setQueryData<string[]>(WATCHLIST_KEY, (current = []) =>
        star
          ? current.includes(symbol)
            ? current
            : [...current, symbol]
          : current.filter((s) => s !== symbol),
      );
      return { previous };
    },
    onError: (_error, _star, context) => {
      queryClient.setQueryData(WATCHLIST_KEY, context?.previous);
      toast.error("Couldn't update your watchlist");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: WATCHLIST_KEY }),
  });
}
