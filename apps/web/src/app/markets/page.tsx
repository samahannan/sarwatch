import { MarketCaption, MarketView, ReconnectingBanner } from "@/features/market";
import { fetchStocks } from "@/lib/api";

// The Market is cached for an hour by fetch; the page itself must not prerender at build,
// when no feed server is running.
export const dynamic = "force-dynamic";

export default async function MarketsPage() {
  const stocks = await fetchStocks();
  return (
    <div className="mx-auto w-full max-w-160 px-5 desk:px-8">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="type-page-title">Markets</h1>
        <MarketCaption count={stocks.length} />
      </div>
      <ReconnectingBanner />
      <MarketView stocks={stocks} />
    </div>
  );
}
