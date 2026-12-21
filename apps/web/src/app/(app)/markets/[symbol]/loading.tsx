import { PaneSkeleton } from "@/features/market";

/** Instant feedback while a Stock page renders: the detail's fixed-size placeholders. */
export default function StockLoading() {
  return (
    <div
      role="status"
      aria-label="Loading stock"
      className="mx-auto w-full max-w-240 px-5 pb-8 desk:px-8"
    >
      <div className="min-h-11" />
      <div className="mt-2">
        <PaneSkeleton sidebar={false} />
      </div>
    </div>
  );
}
