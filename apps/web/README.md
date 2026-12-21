# @sarwatch/web

The Next.js (App Router) web app, styled with Tailwind v4 and shadcn/ui. It renders the stock list, stock detail and watchlist, reading live Ticks from the feed server. It is deployed to Vercel; run it with `pnpm dev` from the repo root.

## Sign-in and the Watchlist

Sign-in is Clerk, the Watchlist is a Neon Postgres table (`watchlist_items`) read and written through `/api/watchlist` Route Handlers (ADR-0003). Browsing stays public; only `/api/*` goes through Clerk's `proxy.ts`.

Environment variables (root `.env`, see `.env.example`): `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (browser), `CLERK_SECRET_KEY` and `DATABASE_URL` (server). The app does not boot without the Clerk keys.

Database scripts, run from the repo root:

- `pnpm db:generate` writes a migration into `apps/web/drizzle/` after you change `src/db/schema.ts`.
- `pnpm db:migrate` applies the migrations to `DATABASE_URL`.

## Accessibility

Handoff sections 9 and 10 are enforced by automated checks, all run by `pnpm check` or `pnpm e2e`:

- Biome's a11y lint rules (`pnpm lint`).
- axe (`@axe-core/playwright`, WCAG 2.0/2.1 A and AA) in `e2e/public/accessibility.spec.ts`: zero serious or critical violations on `/markets` (default, search, no match, sort menu open, desktop with a row selected), `/markets/AAPL` (line, candles, 1W), `/markets/ZZZZ`, and both main pages in the dark theme, on phone and desktop.
- `e2e/public/keyboard.spec.ts`: Tab order with a visible focus ring, sort menu keys, tablist and radiogroup arrows, focus retained by virtualised rows, Escape closing the sign-in modal.
- `e2e/public/roles.spec.ts`: roles, names, landmarks and one `h1` per page in the real DOM.
- `e2e/public/motion.spec.ts`: with `prefers-reduced-motion: reduce`, no animation or transition runs and the logo dot and skeleton sweep are static.
- `src/app/tokens.test.ts`: `ink` and `mute` reach 4.5:1 on `bg` and `fill` in both themes. `faint` is exempt because it is only for disabled and "coming soon" content.

Accepted exception: figures dim to 50% opacity while the feed is offline or stale (handoff 5.4). That is a temporary state and is not held to the contrast minimum; axe does not flag it today, and if it ever does, exclude only those elements, never the rule.
