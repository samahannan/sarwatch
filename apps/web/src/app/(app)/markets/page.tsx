import { MARKET_STOCKS } from "@sarwatch/protocol";
import { MarketCaption, MarketView, ReconnectingBanner } from "@/features/market";

// Rendered per request so the server HTML already shows the view the URL asks for (`?tab=`,
// `?sort=`, `?symbol=`): no flash from the default view to the real one. There is no fetch, so a
// feed outage still cannot break the page.
export const dynamic = "force-dynamic";

export default function MarketsPage() {
  // The Market list is a static module (names only, no prices: ADR-0005): no feed request.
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
