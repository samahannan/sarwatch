import { MARKET_STOCKS } from "@sarwatch/protocol";
import { MarketCaption, MarketView, ReconnectingBanner } from "@/features/market";

export default function MarketsPage() {
  // The Market list is static (names only, no prices: ADR-0005), so the page is prerendered at
  // build with no feed request, and a feed outage cannot break it. The tab, sort and selected
  // Stock come from the URL in the browser (MarketView).
  const stocks = [...MARKET_STOCKS];
  return (
    // The page scrolls. From 720px the left section is pinned below the app bar (MarketView).
    <div className="mx-auto flex w-full max-w-160 flex-col px-5 desk:max-w-none desk:flex-1 desk:-mt-4 desk:px-8 desk:pb-2">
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
