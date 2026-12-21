import { auth } from "@clerk/nextjs/server";
import { WatchlistParamsSchema } from "@sarwatch/protocol";
import { addSymbol, removeSymbol } from "@/features/watchlist/server/watchlist-store";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ symbol: string }> };

// The Symbol is only checked against the protocol schema, not against the Market: a well-formed
// Symbol that is not a Stock is harmless (the client only shows stars for Market Stocks).
async function handle(context: Context, action: (userId: string, symbol: string) => Promise<void>) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = WatchlistParamsSchema.safeParse(await context.params);
  if (!parsed.success) return Response.json({ error: "Invalid Symbol" }, { status: 400 });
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
