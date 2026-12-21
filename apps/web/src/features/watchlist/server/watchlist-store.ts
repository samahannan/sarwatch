import "server-only";

import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { watchlistItems } from "@/db/schema";

/** The user's starred Symbols, oldest star first. */
export async function listSymbols(userId: string): Promise<string[]> {
  const rows = await getDb()
    .select({ symbol: watchlistItems.symbol })
    .from(watchlistItems)
    .where(eq(watchlistItems.userId, userId))
    .orderBy(asc(watchlistItems.createdAt), asc(watchlistItems.symbol));
  return rows.map((r) => r.symbol);
}

/** Idempotent: starring an already-starred Symbol changes nothing. */
export async function addSymbol(userId: string, symbol: string): Promise<void> {
  await getDb().insert(watchlistItems).values({ userId, symbol }).onConflictDoNothing();
}

/** Idempotent: unstarring a Symbol that is not starred changes nothing. */
export async function removeSymbol(userId: string, symbol: string): Promise<void> {
  await getDb()
    .delete(watchlistItems)
    .where(and(eq(watchlistItems.userId, userId), eq(watchlistItems.symbol, symbol)));
}
