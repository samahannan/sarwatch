import { auth } from "@clerk/nextjs/server";
import { WatchlistParamsSchema } from "@sarwatch/protocol";
import { fetchStocks } from "@/lib/api";
import { addSymbol, removeSymbol } from "@/features/watchlist/server/watchlist-store";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ symbol: string }> };

// A Symbol must be well-formed (400) and a Stock in the Market (404). The Market is static and
// `fetchStocks()` is cached, so the check costs no extra round trip.
async function handle(context: Context, action: (userId: string, symbol: string) => Promise<void>) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = WatchlistParamsSchema.safeParse(await context.params);
  if (!parsed.success) return Response.json({ error: "Invalid Symbol" }, { status: 400 });
  const stocks = await fetchStocks();
  if (!stocks.some((s) => s.symbol === parsed.data.symbol)) {
    return Response.json({ code: "unknown_symbol" }, { status: 404 });
  }
  await action(userId, parsed.data.symbol);
  return new Response(null, { status: 204 });
}

/** Star a Symbol (idempotent). */
export function PUT(_request: Request, context: Context) {
  return handle(context, addSymbol);
}

/** Unstar a Symbol (idempotent). */
export function DELETE(_request: Request, context: Context) {
  return handle(context, removeSymbol);
}
