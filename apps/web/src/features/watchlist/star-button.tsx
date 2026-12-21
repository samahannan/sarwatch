"use client";

import { useAuth, useClerk } from "@clerk/nextjs";
import { Star } from "lucide-react";
import type { MouseEvent } from "react";
import { cn } from "@/lib/utils";
import { useToggleStar } from "./use-toggle-star";
import { useWatchlist } from "./use-watchlist";

interface StarButtonProps {
  symbol: string;
  className?: string;
}

/**
 * Star toggle: a 20px icon in a 44px button (handoff 8, 10). It never navigates. Signed out, it
 * shows "off" and a click opens Clerk's sign-in modal instead of calling the API.
 */
export function StarButton({ symbol, className }: StarButtonProps) {
  const { isSignedIn } = useAuth();
  const { openSignIn } = useClerk();
  const { data: symbols } = useWatchlist();
  const { mutate } = useToggleStar(symbol);
  const starred = !!isSignedIn && !!symbols?.includes(symbol);

  const onClick = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isSignedIn) {
      openSignIn();
      return;
    }
    mutate(!starred);
  };

  return (
    <button
      type="button"
      aria-pressed={starred}
      aria-label={starred ? `Remove ${symbol} from watchlist` : `Add ${symbol} to watchlist`}
      data-testid={`star-${symbol}`}
      onClick={onClick}
      className={cn(
        "flex size-11 shrink-0 items-center justify-center rounded-lg",
        starred ? "text-star" : "text-line",
        className,
      )}
    >
      <Star aria-hidden="true" className={cn("size-5", starred && "fill-current")} />
    </button>
  );
}
