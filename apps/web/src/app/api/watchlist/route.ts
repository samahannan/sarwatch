import { auth } from "@clerk/nextjs/server";
import { listSymbols } from "@/features/watchlist/server/watchlist-store";
import { authNotConfiguredResponse, isClerkConfigured } from "@/lib/auth-config";

export const dynamic = "force-dynamic";

/** The signed-in user's starred Symbols. */
export async function GET() {
  if (!isClerkConfigured()) return authNotConfiguredResponse();
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  return Response.json({ symbols: await listSymbols(userId) });
}
