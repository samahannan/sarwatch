import type { Metadata } from "next";
import { Closing, ComingLater, FeaturesSection, Hero, TickerStrip } from "@/features/marketing";
import { fetchStocks } from "@/lib/api";

export const metadata: Metadata = {
  title: "Sarwatch",
  description:
    "Live prices and charts for US stocks, with a watchlist that follows you across devices. Prices are simulated.",
};

// The Market is cached for an hour by fetch; the page itself must not prerender at build,
// when no feed server is running.
export const dynamic = "force-dynamic";

export default async function MarketingPage() {
  const stocks = await fetchStocks();
  return (
    <>
      <Hero count={stocks.length} />
      <TickerStrip stocks={stocks} />
      <FeaturesSection />
      <ComingLater />
      <Closing />
    </>
  );
}
