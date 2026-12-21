import { pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";

/** One row per starred Stock per user (ADR-0003). `user_id` is the Clerk user id. */
export const watchlistItems = pgTable(
  "watchlist_items",
  {
    userId: text("user_id").notNull(),
    symbol: text("symbol").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.symbol] })],
);
