import type { Metadata } from "next";
import { Closing, ComingLater, FeaturesSection, Hero, TickerStrip } from "@/features/marketing";
import { MARKET_STOCKS } from "@sarwatch/protocol";

export const metadata: Metadata = {
  title: "Sarwatch",
  description:
    "Live prices and charts for US stocks, with a watchlist saved to your account. Prices are simulated.",
};

// The page renders no prices on the server (the strip and the mascot fill in from the browser's
// feed), only the Market's names and count from the shared list, so it is static and needs no
// feed server to build or to serve.
export default function MarketingPage() {
  return (
    <>
      <Hero count={MARKET_STOCKS.length} />
      <TickerStrip stocks={[...MARKET_STOCKS]} />
      <FeaturesSection />
      <ComingLater />
      <Closing />
    </>
  );
}
