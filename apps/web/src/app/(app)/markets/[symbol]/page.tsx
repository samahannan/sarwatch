import { findMarketStock, MARKET_STOCKS } from "@sarwatch/protocol";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ReconnectingBanner } from "@/features/market";
import { StockDetail, StockHeader, StockPageDetail } from "@/features/stock";
import { StarButton } from "@/features/watchlist";
// The Market is a static list (no feed request), so every Stock page is prerendered at build.
// Any other Symbol renders on demand and ends in `notFound()`.
export function generateStaticParams() {
  return MARKET_STOCKS.map(({ symbol }) => ({ symbol }));
}

function findStock(symbol: string) {
  return findMarketStock(symbol.toUpperCase());
}

export async function generateMetadata({
  params,
}: PageProps<"/markets/[symbol]">): Promise<Metadata> {
  const stock = findStock((await params).symbol);
  return { title: stock ? `${stock.symbol} · Sarwatch` : "Not found · Sarwatch" };
}

export default async function StockPage({ params }: PageProps<"/markets/[symbol]">) {
  const stock = findStock((await params).symbol);
  if (!stock) notFound();
  const { symbol, name } = stock;

  return (
    <div className="mx-auto w-full max-w-240 px-5 pb-8 desk:px-8">
      <div className="flex items-center justify-between">
        <Link
          href="/markets"
          className="type-small flex min-h-11 items-center px-2 -ml-2 text-mute"
        >
          ‹ Markets
        </Link>
        <StarButton symbol={symbol} className="-mr-3" />
      </div>
      <ReconnectingBanner />
      <div className="mt-2">
        <StockHeader symbol={symbol} name={name} />
      </div>
      {/* `useSearchParams` opts the body out of prerendering; the fallback is the page with its
          Period and chart-type controls as placeholders, so a deep link never flashes 1D/Line. */}
      <Suspense fallback={<StockDetail symbol={symbol} name={name} pending />}>
        <StockPageDetail symbol={symbol} name={name} />
      </Suspense>
    </div>
  );
}
