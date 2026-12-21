# @sarwatch/web

The Next.js (App Router) web app, styled with Tailwind v4 and shadcn/ui. It renders the stock list, stock detail and watchlist, reading live Ticks from the feed server. It is deployed to Vercel; run it with `pnpm dev` from the repo root.

## Sign-in and the Watchlist

Sign-in is Clerk, the Watchlist is a Neon Postgres table (`watchlist_items`) read and written through `/api/watchlist` Route Handlers (ADR-0003). Browsing stays public; only `/api/*` goes through Clerk's `proxy.ts`.

Environment variables (root `.env`, see `.env.example`): `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (browser), `CLERK_SECRET_KEY` and `DATABASE_URL` (server). The app does not boot without the Clerk keys.

Database scripts, run from the repo root:

- `pnpm db:generate` writes a migration into `apps/web/drizzle/` after you change `src/db/schema.ts`.
- `pnpm db:migrate` applies the migrations to `DATABASE_URL`.
