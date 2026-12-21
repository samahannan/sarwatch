import type { Metadata } from "next";
import { Closing, ComingLater, FeaturesSection, Hero, TickerStrip } from "@/features/marketing";
import { fetchStocks } from "@/lib/api";

export const metadata: Metadata = {
  title: "Sarwatch",
  description:
    "Live prices and charts for US stocks, with a watchlist saved to your account. Prices are simulated.",
};

// The page renders no prices on the server (the strip and the mascot fill in from the browser's
// feed), only the number of Stocks, so it is prerendered and refreshed hourly like the Market's
// own fetch.
export const revalidate = 3600;

export default async function MarketingPage() {
  // No feed server at build time, or an outage later, must not take the landing page down: it
  // renders without the count and without the strip, and the next hourly refresh fills them in.
  const stocks = await fetchStocks().catch(() => null);
  return (
    <>
      <Hero count={stocks?.length} />
      {stocks && <TickerStrip stocks={stocks} />}
      <FeaturesSection />
      <ComingLater />
      <Closing />
    </>
  );
}
