import { WatchlistSkeleton } from "@/features/market";

/** Instant feedback while /markets renders: the page frame with the list's loading rows. */
export default function MarketsLoading() {
  return (
    <div className="mx-auto flex w-full max-w-160 flex-col px-5 desk:max-w-none desk:flex-1 desk:-mt-4 desk:px-8 desk:pb-2">
      <div className="desk:mx-auto desk:w-full desk:max-w-352 desk:pt-4">
        <h1 className="type-page-title">Markets</h1>
        <div className="mt-4 desk:max-w-130">
          <WatchlistSkeleton label="Loading markets" />
        </div>
      </div>
    </div>
  );
}
