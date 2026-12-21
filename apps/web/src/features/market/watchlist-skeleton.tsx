import { ROW_HEIGHT } from "./market-row";

/** Handoff 5.4: five loading rows (monogram disc, two text bars, two figure bars) with a sweep. */
export function WatchlistSkeleton({ label = "Loading your watchlist" }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="mt-1">
      <ul className="skeleton-sweep list-none p-0" aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder rows
          <li key={i} className="flex items-center gap-3" style={{ height: ROW_HEIGHT }}>
            <span className="size-10 shrink-0 rounded-full bg-fill" />
            <span className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span className="h-4 w-32 rounded-lg bg-fill" />
              <span className="h-3 w-12 rounded-lg bg-fill" />
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1.5">
              <span className="h-4 w-16 rounded-lg bg-fill" />
              <span className="h-3 w-24 rounded-lg bg-fill" />
            </span>
            <span className="size-11 shrink-0" />
          </li>
        ))}
      </ul>
    </div>
  );
}
