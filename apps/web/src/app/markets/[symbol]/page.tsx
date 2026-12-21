import { notFound } from "next/navigation";
import { fetchStocks } from "@/lib/api";

export const dynamic = "force-dynamic";

// Placeholder until the stock detail ticket: validates the Symbol and shows who it is.
export default async function StockPage({ params }: PageProps<"/markets/[symbol]">) {
  const { symbol } = await params;
  const stock = (await fetchStocks()).find((s) => s.symbol === symbol.toUpperCase());
  if (!stock) notFound();
  return (
    <div className="mx-auto w-full max-w-160 px-5 desk:px-8">
      <h1 className="type-page-title">{stock.name}</h1>
      <p className="type-body mt-2 text-mute">{stock.symbol}</p>
    </div>
  );
}
