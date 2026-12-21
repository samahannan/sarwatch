import { Star } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StockDetail } from "@/features/stock";
import { fetchStocks } from "@/lib/api";

export const dynamic = "force-dynamic";

async function findStock(symbol: string) {
  return (await fetchStocks()).find((s) => s.symbol === symbol.toUpperCase());
}

export async function generateMetadata({
  params,
}: PageProps<"/markets/[symbol]">): Promise<Metadata> {
  const stock = await findStock((await params).symbol);
  return { title: stock ? `${stock.symbol} · Sarwatch` : "Not found · Sarwatch" };
}

export default async function StockPage({ params }: PageProps<"/markets/[symbol]">) {
  const stock = await findStock((await params).symbol);
  if (!stock) notFound();
  const { symbol, name } = stock;

  return (
    <div className="mx-auto w-full max-w-240 px-5 pb-8 desk:px-8">
      <div className="flex items-center justify-between">
        <Link href="/markets" className="type-small -ml-2 flex min-h-11 items-center px-2">
          ‹ Markets
        </Link>
        {/* Placeholder until sign-in and the Watchlist arrive; focusable but does nothing. */}
        <button
          type="button"
          aria-pressed="false"
          aria-label={`Add ${symbol} to watchlist`}
          className="-mr-3 flex size-11 items-center justify-center rounded-lg text-line"
        >
          <Star aria-hidden="true" className="size-5" />
        </button>
      </div>
      <div className="mt-2 flex items-center gap-3">
        <span
          aria-hidden="true"
          className="type-small flex size-10 shrink-0 items-center justify-center rounded-full bg-fill"
        >
          {symbol.slice(0, 2).toUpperCase()}
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-[17px] font-semibold leading-[22px]">{name}</h1>
          <p className="type-caption text-mute">{symbol}</p>
        </div>
      </div>
      <StockDetail symbol={symbol} name={name} />
    </div>
  );
}
