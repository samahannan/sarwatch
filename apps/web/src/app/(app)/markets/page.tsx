import { MarketCaption, MarketView, ReconnectingBanner } from "@/features/market";
import { fetchStocks } from "@/lib/api";

// The Market is cached for an hour by fetch; the page itself must not prerender at build,
// when no feed server is running.
export const dynamic = "force-dynamic";

export default async function MarketsPage() {
  const stocks = await fetchStocks();
  return (
    // From 720px the page is fixed to the viewport (the layout's `data-split-view` hook), and
    // only the row list and the right pane scroll.
    <div
      data-split-view
      className="mx-auto flex w-full max-w-160 flex-col px-5 desk:min-h-0 desk:max-w-none desk:flex-1 pt-4 desk:px-8 desk:pb-2"
    >
      <MarketView
        stocks={stocks}
        header={
          <>
            <div className="flex items-baseline justify-between gap-3">
              <h1 className="type-page-title">Markets</h1>
              <MarketCaption count={stocks.length} />
            </div>
            <ReconnectingBanner />
          </>
        }
      />
    </div>
  );
}
