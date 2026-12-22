# @sarwatch/web

The Next.js (App Router) web app, styled with Tailwind v4 and shadcn/ui. It renders the marketing page at `/`, the Markets page (a list on phones, a split view with the selected Stock on desktop), the stock detail page and the Watchlist, reading live Ticks from the feed server. It is deployed to Vercel (root directory `apps/web`); run it with `pnpm dev` from the repo root.

## Structure

```
src/app/          route groups (marketing) for / and (app) for /markets and /markets/[symbol]; /api/watchlist (Route Handlers); proxy.ts guards /api/*
src/features/
  feed/           FeedProvider, Zustand tick store, price and connection-status hooks
  market/         the Market list, search, sort, tabs, Movers, split view
  marketing/      the landing page: hero with the mascot, live ticker strip, features, coming later
  stock/          detail view, price chart (line and candles), Period tabs, Candle fetching
  auth/           AuthProvider and useAppAuth: Clerk when configured, the "add the api keys to enable sign-in" dialog when not
  watchlist/      star button, Watchlist query and optimistic toggle, server/ (Drizzle store)
src/components/   shared UI: layout, empty state, shadcn primitives in ui/
src/db/           Drizzle schema and Neon client
src/lib/          feed API client, formatting, query provider
drizzle/          generated SQL migrations
```

Rules (ADR-0004, ADR-0005): server components render only the shell and static Stock names (the shared Market list in `@sarwatch/protocol`, no fetch); anything with a price, change, chart or connection status is a client component with a fixed-width skeleton. Request/response data lives in TanStack Query, Ticks in the Zustand store. A feature exposes its public surface through `index.ts`. The selected Stock, tab and sort are URL state (`?symbol=`, `?tab=watchlist`, `?sort=`).

## Environment

Read from the root `.env` (see `.env.example`; `next.config.ts` loads it). On Vercel they are set in Project Settings.

| Variable | Where | Meaning |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | browser | Feed base URL; the WebSocket URL swaps `http` for `ws` |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | both | Clerk publishable key. Optional, but sign-in is on only when all three of this and the next two are set; otherwise no `ClerkProvider` is mounted and Sign in explains how to enable it |
| `CLERK_SECRET_KEY` | server | Clerk secret key. Optional (see above); unless all three are set the proxy does nothing and `/api/watchlist` answers 503 `auth_not_configured` |
| `DATABASE_URL` | server | Neon connection string for the Watchlist. Optional (see above) |
| `NEXT_DIST_DIR` | build | Next output directory, default `.next`. The `public-no-auth` E2E server sets it so its build does not clash |

Availability is decided in one place, `src/lib/auth-config.ts` (`isAuthConfigured`: all three variables present; the layout, the proxy and the Watchlist routes share it, and only the resulting boolean reaches the browser), and components read auth through `useAppAuth` from `features/auth`, never Clerk's hooks. See the README's "Enable sign-in and watchlists".

## Scripts

`pnpm dev`, `pnpm build`, `pnpm start`, `pnpm typecheck` (`next typegen && tsc --noEmit`) and `pnpm test` (Vitest with jsdom and Testing Library), each also available from the repo root through Turborepo. `pnpm db:generate` and `pnpm db:migrate` run from the repo root.

## Sign-in and the Watchlist

Sign-in is Clerk, the Watchlist is a Neon Postgres table (`watchlist_items`) read and written through `/api/watchlist` Route Handlers (ADR-0003). Browsing stays public; only `/api/*` goes through Clerk's `proxy.ts`.

Database scripts, run from the repo root:

- `pnpm db:generate` writes a migration into `apps/web/drizzle/` after you change `src/db/schema.ts`.
- `pnpm db:migrate` applies the migrations to `DATABASE_URL`.

## Look and feel

The Martistel tokens (`bg`, `ink`, `mute`, `faint`, `line`, `fill`, `blue`, `on-blue`, `star`, `accent`, `up`, `down`, `sky`, `coral`, `sun`, `on-panel`, `separator`) live in `src/app/globals.css` for light (`:root`) and dark (`.dark`) and are mapped into Tailwind and shadcn's semantic variables; components use token classes, never hex values. Fonts are Sora (display, `font-display`) and Figtree (body), loaded in `src/app/layout.tsx` with `next/font/google`. Design source: [`docs/design/martistel/MARTISTEL-HANDOFF.md`](../../docs/design/martistel/MARTISTEL-HANDOFF.md), which supersedes decision 2 of the original handoff.

## Accessibility

Handoff sections 9 and 10 are enforced by automated checks, all run by `pnpm check` or `pnpm e2e`:

- Biome's a11y lint rules (`pnpm lint`).
- axe (`@axe-core/playwright`, WCAG 2.0/2.1 A and AA) in `e2e/public/accessibility.spec.ts`: zero serious or critical violations on `/markets` (default, search, no match, sort menu open, desktop with a row selected), `/markets/AAPL` (line, candles, 1W), `/markets/ZZZZ`, the signed-out Watchlist tab and the reconnecting state, `/` (the marketing page, with motion at rest), and `/`, `/markets` and `/markets/AAPL` in the dark theme, on phone and desktop.
- `e2e/public/keyboard.spec.ts`: Tab order with a visible focus ring, sort menu keys, tablist and radiogroup arrows, focus retained by virtualised rows, Escape closing the sign-in modal.
- `e2e/public/roles.spec.ts`: roles, names, landmarks and one `h1` per page in the real DOM, plus the chart's error `alert` and loading `status`.
- `e2e/public/motion.spec.ts`: with `prefers-reduced-motion: reduce`, no animation or transition runs on `/markets` or `/` (the mascot, its chips and the ticker strip are at rest and fully visible), and the logo dot and skeleton sweep are static.
- `src/app/tokens.test.ts`: `ink`, `mute`, `up` and `down` reach 4.5:1 on `bg` and `fill` in both themes, `on-blue` on `blue` and `on-panel` on `sky`, `coral` and `sun` too, `accent` reaches 3:1 (large display text only), and the dark `star` focus ring reaches 3:1 on `bg` and `fill`. `faint` is exempt because it is only for disabled and "coming soon" content.

Accepted exception: figures dim to 50% opacity while the feed is offline or stale (handoff 5.4). That is a temporary state and is not held to the contrast minimum; axe flags those figures, so the reconnecting-state audit excludes only the dimmed figures and the Movers, never the rule.
