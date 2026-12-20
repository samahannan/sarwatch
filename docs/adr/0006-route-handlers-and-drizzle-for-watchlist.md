---
status: accepted
---

# Watchlist API as Route Handlers, persisted with Drizzle

The Watchlist is exposed as plain HTTP Route Handlers (`/api/watchlist`) rather than Next.js Server Actions. Server Actions would be less code, but they are callable only from the Next.js app; a React Native client is a planned phase 2 and needs an HTTP API it can call unchanged. Request and response shapes are Zod schemas in `packages/protocol`, shared with the fetch client that TanStack Query uses.

Persistence is Drizzle ORM over the Neon serverless driver: one table, `watchlist_items (user_id, symbol, created_at)` with a composite primary key. Identity belongs to Clerk, so there is no users table. Prisma was rejected as a generate step and a heavier runtime for a single table.
