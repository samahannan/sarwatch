# sarwatch

## 1. What it is

Sarwatch is a mini trading app with a marketing page at `/` and the app itself at `/markets`: browse a Market of 100 stocks, watch their prices move live, inspect a stock's history on a chart and star favourites into a Watchlist. Prices are simulated, but a standalone feed server delivers them over a WebSocket modelled on a real market-data provider, so swapping in real data later is a boundary change rather than a rewrite. It is a pnpm + Turborepo monorepo with a Next.js web app and a plain Node feed server; the domain words (Stock, Symbol, Tick, Candle, Period, Trading Day and so on) are defined in [`CONTEXT.md`](CONTEXT.md).

Features:

- **Marketing page** at `/`: what the app does and what is not built yet, a mascot whose two chips show live AAPL and TSLA prices, and a ticker strip of the whole Market (the number of Stocks and the strip are left out if the feed cannot be reached).
- **Stock list** at `/markets`: all 100 Stocks with live price and Change, search, sort, Top movers, and a Watchlist tab. From 720px it is a split view: the page scrolls, the list stays pinned under the app bar on the left (its rows scroll inside it), and the selected Stock sits on the right with the Top movers and Indices as a sidebar.
- **Stock detail** at `/markets/[symbol]`: live price, line or candlestick chart over five Periods, today's figures.
- **Watchlist**: star a Stock after signing in with Clerk; it is saved in Neon and shown on the Watchlist tab.
- Light and dark themes, keyboard and screen-reader support, and reduced-motion support throughout.

The screenshot below shows the app at `/markets`.

![The Markets page at 1280px: the stock list on the left, the selected stock's price and chart on the right](docs/screenshots/markets.png)

## 2. Quick start

Requirements: Node 22 and pnpm 10. The repo pins `packageManager: pnpm@10.x`, and pnpm 9 refuses to run against it, so make sure `pnpm --version` prints 10.x first. If it does not, run `corepack enable pnpm` once (it needs write access to Node's `bin` directory; where that is read-only, use `corepack enable pnpm --install-directory ~/.local/bin` with that directory on `PATH`, or `npm i -g pnpm@10`):

```sh
corepack enable pnpm        # one time, only if pnpm 10 is not already on PATH
pnpm install
cp .env.example .env        # then fill in the Clerk and Neon values (below)
pnpm db:migrate             # once: creates the watchlist_items table in Neon
pnpm dev                    # feed on :4000, web on :3000
```

Open <http://localhost:3000/markets>.

The file is a single `.env` at the repo root, read by both apps (see the 2026-12-21 amendment to ADR-0003). Ask a teammate for the Clerk keys (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`) and the Neon `DATABASE_URL`; everything else in `.env.example` works as is. The web app does not boot without the Clerk keys (ADR-0003). `.claude/hooks` call `pnpm` from `PATH`, so the corepack shim must be on `PATH` for non-interactive shells too.

## 3. Architecture

```mermaid
flowchart LR
  B["Browser"]
  N["Next.js on Vercel<br/>pages, /api/watchlist"]
  F["Feed server on Railway<br/>Node + ws"]
  C["Clerk"]
  D[("Neon Postgres")]
  B -- "HTTPS: pages, Watchlist API" --> N
  B == "WebSocket: Ticks" ==> F
  B -- "HTTPS: Candles" --> F
  N -- "HTTP: Market (GET /stocks)" --> F
  B -- "sign-in" --> C
  N -- "verify session" --> C
  N -- "SQL" --> D
```

- **Browser.** Renders the app and holds two kinds of state (see section 4). It opens one WebSocket to the feed for live Ticks and calls the feed over HTTP for Candles.
- **Next.js on Vercel.** Server-renders the shell (layout, navigation, the Market's names and Symbols from `GET /stocks`) and hosts the Watchlist as plain HTTP Route Handlers under `/api/watchlist` (ADR-0006). Only `/api/*` goes through Clerk's proxy; browsing is public. Two routes use `GET /stocks` on the server, with different caching. `/` (the marketing page) is prerendered and refreshed hourly (`revalidate = 3600`); it renders no prices, only the number of Stocks, and if the fetch fails (for example at build time with no feed running) it renders without the count and the strip. `/markets` is `force-dynamic`, and in this Next version (16.5) that overrides the per-fetch `next: { revalidate: 3600 }` in `fetchStocks`: the docs define `force-dynamic` as `fetchCache = 'force-no-store'`, which refetches every `fetch` on every request even if it asks for caching. So `/markets` calls the feed's `GET /stocks` on every page request, and the hourly cache only applies to `/`.
- **Feed server on Railway.** A framework-free Node process serving `GET /stocks`, `GET /candles`, `GET /health` and the WebSocket on one port. Prices come from a pure seeded simulation, so two servers with the same seed agree to the cent and chart history never disagrees with the live price (ADR-0001, ADR-0007).
- **Clerk.** Identity and sign-in. It has no part in browsing.
- **Neon.** One table, `watchlist_items (user_id, symbol, created_at)`, accessed with Drizzle. There is no users table; Clerk owns identity.

The Price Feed contract (Zod schemas for messages, Candles and Periods) lives in `packages/protocol` and is validated on both ends.

## 4. Front-end design

- **Server shell, client-only prices** ([ADR-0005](docs/adr/0005-ssr-shell-client-only-prices.md)). Server components render layout, navigation and static Stock metadata. Anything showing a price, change, chart or connection status is a client component that mounts with a fixed-width skeleton. "If it has a price, it is client-rendered."
- **Two kinds of state** ([ADR-0004](docs/adr/0004-live-ticks-in-zustand-not-query-cache.md)). TanStack Query owns request/response data (the Market, Candles, the Watchlist). Ticks flow through `packages/feed-client` into a Zustand store keyed by Symbol, so a Tick re-renders only the rows that show it. Ticks never go into the query cache.
- **The `PriceFeed` boundary** ([ADR-0001](docs/adr/0001-mocked-price-feed-over-websocket.md)). Components subscribe only to the Symbols on screen through the feed client and unsubscribe on unmount. The client speaks a Finnhub-shaped protocol, so a real provider is a URL and parser change.
- **Feature folders and import rules.** `apps/web/src/features/<feature>/` (`feed`, `market`, `marketing`, `stock`, `watchlist`) holds everything for one slice. A feature exposes its public surface through `index.ts`; other code imports from the folder, never from its files. Server-only code sits in `features/<feature>/server/` and is imported only by Route Handlers. `app/` composes features, `components/` holds shared UI, `lib/` shared helpers. Packages in `packages/` stay free of React and DOM (ADR-0002).
- **Martistel look** ([handoff](docs/design/martistel/MARTISTEL-HANDOFF.md), which supersedes decision 2 of the [original handoff](docs/design/SARWATCH-HANDOFF.md)). Warm neutrals, an orange accent and a yellow primary button, defined as CSS variables for light and dark in `apps/web/src/app/globals.css` and mapped into Tailwind (`bg-fill`, `text-accent`, `bg-sky`, `bg-sun`, `text-on-panel`, `border-separator`). Type is Sora for lowercase display headings and prices, Figtree for everything else, both loaded through `next/font/google`. Radii are 6px (4px for chips, pills stay round).
- **Theme.** The theme defaults to light and remembers the toggle; the OS preference is not consulted.
- **URL state.** The selected Stock (`?symbol=`), the tab (`?tab=watchlist`) and the sort (`?sort=`) live in the URL, so a view can be linked, reloaded and navigated with the back button. Defaults are omitted from the URL.
- **Loading, empty and error states are a requirement.** Every list, chart and detail view ships a skeleton, an empty state and an error state; connection status (connecting, live, reconnecting, offline) is always visible and stale prices are dimmed, never silently shown as current.
- **Accessibility is a requirement.** Biome's a11y rules run on every edit, and axe, keyboard, roles, reduced-motion and contrast audits run in the test suite. Details in [`apps/web/README.md`](apps/web/README.md).

## 5. Repository layout

```
apps/
  web/                 Next.js App Router app (Tailwind v4, shadcn/ui), deployed to Vercel
    src/app/           route groups (marketing) for / and (app) for /markets and /markets/[symbol]; /api/watchlist Route Handlers
    src/features/      feed, market, marketing, stock, watchlist: one folder per slice
    src/components/    shared UI (layout, shadcn primitives, empty state)
    src/lib/           feed API client, formatting, query provider, helpers
    src/test/          Vitest setup shared by the component tests
    src/db/            Drizzle schema and Neon client
    drizzle/           generated SQL migrations
  feed/                Price Feed server (Node + ws), deployed to Railway
    src/               server, config, simulation and the Market's stock data
packages/
  protocol/            Zod schemas and types for the feed contract, Periods and Candles
  feed-client/         framework-free WebSocket client: reconnect, ref counting, coalescing
  config/              shared TypeScript and Biome presets
e2e/
  public/              Playwright specs that need no sign-in
  authed/              Playwright specs that sign in as a Clerk test user
docs/
  adr/                 architecture decision records
  design/              design handoff and logo files
  screenshots/         images used by this README
  agents/              how the Claude Code skills find issues, labels and domain docs
scripts/               maintainer scripts (create-labels.sh sets up the GitHub issue labels)
.githooks/             pre-push hook that blocks pushes to main (pnpm install points core.hooksPath here)
.claude/               agents, hooks and skills for Claude Code
.github/workflows/     CI and the Claude review workflows
CONTEXT.md             glossary of domain terms
```

## 6. Testing

| Layer | What it covers | Where | Run |
|---|---|---|---|
| Unit | Pure functions: simulation and Candle aggregation, derived Change, sort, formatting, chart scale, protocol schemas | `*.test.ts` next to the code | `pnpm test` |
| Component | Feature components rendered with a fake feed client and a fetch mock, queried by role and name; every loading, empty and error state | `apps/web/src/**/*.test.tsx` (Vitest, Testing Library) | `pnpm --filter @sarwatch/web test` |
| Route handler | `/api/watchlist` invoked as requests with Clerk and the database faked: 401, list, star, unstar, idempotency, invalid Symbol | `apps/web/src/app/api/watchlist/` | `pnpm --filter @sarwatch/web test` |
| Protocol integration | Real `ws` client and `fetch` against an in-process feed server (snapshots, Ticks, Candles, origins), and the feed client against a fake socket | `apps/feed/src/server.test.ts`, `packages/feed-client` | `pnpm --filter @sarwatch/feed test` |
| Playwright `public`, `public-mobile` | Desktop and 390px browser flows against the real feed with a fixed seed, plus axe, keyboard, roles and reduced-motion audits | `e2e/public/` | `pnpm e2e --project=public --project=public-mobile` |
| Playwright `authed` | Star, Watchlist tab, unstar, persistence, signed in as a Clerk test user against the real database | `e2e/authed/` ([setup](e2e/authed/README.md)) | `pnpm e2e --project=authed` |

`pnpm check` runs the format check, lint (Biome), typecheck (including `e2e/`) and every Vitest test through Turborepo. It does not run Playwright. CI (`.github/workflows/ci.yml`) runs `check` and `build` in one job, the `public` and `public-mobile` projects in an `e2e` job, and `authed` in a separate `e2e-authed` job that is skipped with a notice when the Clerk and database secrets are missing (pull requests from forks). One-time browser install: `pnpm e2e:install`. Playwright boots its own feed (port 4100, seed `e2e-fixed`, development mode so localhost origins are allowed) and web server (port 3100); set `E2E_FEED_PORT` and `E2E_WEB_PORT` to move them (see `e2e/ports.ts`), e.g. to run beside another suite; the web server reads the Clerk keys from the root `.env` or the environment, and the public projects need no database.

## 7. Deployment

Two deployables, one feed and one database for everything: the web app on Vercel and the feed server on Railway. Production and every Vercel preview deployment share the same Railway feed and the same Neon database (ADR-0003).

| | URL |
|---|---|
| Web (Vercel, root directory `apps/web`) | <https://sarwatch.vercel.app>; previews at `https://sarwatch-git-<branch>-samahannans-projects.vercel.app` |
| Feed (Railway) | <https://sarwatchfeed-production.up.railway.app> (`GET /health` returns `{"ok":true}`) |

### The origins rule (read this first)

In development the feed accepts browsers from `localhost` and from origins listed in `ALLOWED_ORIGINS`; in production (`NODE_ENV=production`) only the listed origins, so a page served from a visitor's own machine cannot read the production feed. Anything else gets a 403 on the WebSocket upgrade and no CORS headers: the site then shows "Reconnecting...", skeleton prices and "Couldn't load the 1D chart". Set this on the Railway service:

```
ALLOWED_ORIGINS=https://sarwatch.vercel.app,https://sarwatch-*-samahannans-projects.vercel.app
```

`samahannans-projects` is the team slug Vercel appends to this project's preview URLs (`https://sarwatch-git-main-samahannans-projects.vercel.app`); a different team would use its own slug. The broader `https://sarwatch-*.vercel.app` is discouraged: anyone can create a Vercel project named `sarwatch-x` and its URL would match, which would let their pages read the feed from visitors' browsers. Pinning the team slug limits the wildcard to your own previews.

Entries are comma-separated, scheme included, no path. A `*` matches one or more letters, digits or hyphens within a single host label (never a dot), so `https://sarwatch-*-samahannans-projects.vercel.app` covers preview URLs such as `https://sarwatch-git-feat-x-samahannans-projects.vercel.app` but not `https://sarwatch-a.b-samahannans-projects.vercel.app`, and the scheme must match. Matching is case-insensitive. A pattern whose last two labels contain `*` (such as `https://*.com`) is ignored. At startup the feed logs the list it loaded, and it logs each rejected origin once, so a wrong value is visible in the Railway logs.

The check limits other sites' pages in browsers; it is not access control. Requests with no `Origin` header (curl, scripts) are still served, so the data can be scraped.

### Feed on Railway

The feed bundles to `dist/main.js` with tsup. `@sarwatch/protocol` ships TypeScript source, so tsup bundles it in and the runtime needs only `ws`; `tsx` is a dev dependency used by `pnpm dev` and Playwright, never in production.

The service is configured in the Railway dashboard, not from a config file: Railway's config-as-code is deprecated and closed to services that never used it, and a `railway.json` under `apps/feed` would in any case be read relative to the repo root, where `pnpm run build` means `turbo run build`. The live service is set up as follows.

1. New service from this GitHub repo. Leave Root Directory at the repo root, so the pnpm workspace (lockfile, `packages/protocol`) is part of the build.
2. Settings, Build: build command `pnpm --filter @sarwatch/feed build`. Railpack runs `pnpm install --frozen-lockfile` first on its own.
3. Settings, Deploy: start command `pnpm --filter @sarwatch/feed start`, health check path `/health`.
4. Settings, Build, Watch Paths: `/apps/feed/**`, `/packages/protocol/**` and `/pnpm-lock.yaml`, so web-only changes do not redeploy the feed.
5. Set the variables below, then Networking: generate a public domain.

The feed limits abuse per client IP: HTTP requests are rate limited (20 requests/s, burst 40, then 429 with `Retry-After`; `GET /candles` has a stricter 4 requests/s, burst 10 on top), `GET /candles` is capped at 400 Candles per request and 5 years of lookback, and each IP may hold 10 WebSocket connections, each with at most 100 subscriptions and 50 messages/s (burst 300, real unsubscribes free; beyond that the socket is closed with code 1008). The full list is in `apps/feed/README.md`.

A good deploy log shows the install, tsup's `ESM Build success`, then `node dist/main.js` starting, `feed listening on http://localhost:4000`, the `allowed origins:` line, and `healthcheck succeeded`.

| Variable (Railway) | Value |
|---|---|
| `ALLOWED_ORIGINS` | `https://sarwatch.vercel.app,https://sarwatch-*-samahannans-projects.vercel.app` |
| `PORT` | `4000`. Railway maps the public domain to it |
| `NODE_ENV` | `production`. `pnpm --filter @sarwatch/feed start` already sets it, so the dashboard needs nothing extra; it turns off the localhost origin allowance |
| `TRUST_PROXY` | `1`. Railway's proxy sets the client IP in `X-Real-IP`, which the feed then uses; without this every visitor shares the proxy's IP and one rate-limit bucket and one connection quota |
| `FEED_SIMULATION_SEED` | optional; defaults to `sarwatch`. Same seed, same prices |

### Web on Vercel

1. Import the repo as a Vercel project; Root Directory: `apps/web`; Framework Preset: Next.js (detected). No `vercel.json` is needed.
2. Enable "Include files outside of the Root Directory in the Build Step" so the workspace packages and the root lockfile are available. Vercel reads `packageManager: pnpm@10.34.10` from the root `package.json` through corepack. If you override the install command, use `pnpm install --frozen-lockfile`.
3. Production deploys from `main`, and every pull request gets a preview deployment.
4. Paste the variables below into Project Settings, Environment Variables, for Production and Preview. The values are entered by hand; the Clerk and Neon Marketplace integrations are not used.
5. Run `pnpm db:migrate` once against the Neon `DATABASE_URL` from a machine with the repo; the migration is not part of the build.

| Variable (Vercel) | Value | Used by |
|---|---|---|
| `API_URL` | `https://sarwatchfeed-production.up.railway.app` | server components (`GET /stocks`) |
| `NEXT_PUBLIC_API_URL` | `https://sarwatchfeed-production.up.railway.app` | the browser; the WebSocket URL is derived by swapping `https` for `wss` |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | from the Clerk dashboard | browser and server |
| `CLERK_SECRET_KEY` | from the Clerk dashboard | server |
| `DATABASE_URL` | Neon connection string | server |

`NEXT_PUBLIC_*` values are inlined at build time, so redeploy after changing them.

## 8. Decisions

| ADR | Title | In one line |
|---|---|---|
| [0001](docs/adr/0001-mocked-price-feed-over-websocket.md) | Mocked market data, served over a real WebSocket | Simulated prices behind a Finnhub-shaped protocol, so real data is a boundary swap. |
| [0002](docs/adr/0002-pnpm-monorepo.md) | pnpm workspaces monorepo | Web, feed and shared packages in one repo so the protocol is written once. |
| [0003](docs/adr/0003-clerk-neon-required-public-browsing.md) | Clerk + Neon for the Watchlist, required env, public browsing | One real setup, no fallback mode; only starring needs sign-in. |
| [0004](docs/adr/0004-live-ticks-in-zustand-not-query-cache.md) | Live Ticks live in a Zustand store fed by a pure TypeScript feed client | Query cache for requests, Zustand for the Tick stream. |
| [0005](docs/adr/0005-ssr-shell-client-only-prices.md) | Server-rendered shell, client-only prices | Names render on the server; every number is client-rendered behind a skeleton. |
| [0006](docs/adr/0006-route-handlers-and-drizzle-for-watchlist.md) | Watchlist API as Route Handlers, persisted with Drizzle | Plain HTTP so a React Native client can reuse it; one Drizzle table on Neon. |
| [0007](docs/adr/0007-market-always-open-utc-trading-days.md) | The Market is always open, with Trading Days starting at 00:00 UTC | No sessions or weekends; "Today" is the current UTC day. |

## 9. Not in phase 1

Out of scope on purpose:

- Real market data (the `PriceFeed` boundary and Finnhub-shaped protocol exist for it, but no provider is wired).
- Pagination or server-side filtering of the Market.
- Portfolios, holdings, buying, selling, price alerts, notifications, multiple Watchlists, user settings, index levels and fundamentals (volume, market cap, P/E, 52-week range). These are shown as "Soon" or not at all.
- Internationalised copy, right-to-left layout, offline mode or PWA, analytics.
- A device-local or env-absent fallback for the Watchlist; Clerk and Neon are required.
- Separate Neon branches or feed instances per environment.

Phase 2 intent: a React Native client. It is why `packages/` stays free of React and DOM, the Watchlist is an HTTP API rather than Server Actions, and chart data merges through a pure hook.

Open items:

- The name Sarwatch is close to Sarwa; the similarity is known and accepted.
- Right-to-left layout and translation have not been considered.
- Market-closed behaviour does not apply by design (ADR-0007).

## 10. Working with Claude Code

The whole AI workflow is committed to the repo: clone it, open it in Claude Code, and the agents, hooks and skills in `.claude/` load automatically. [`CLAUDE.md`](CLAUDE.md) is the entry point (stages, scripts the hooks rely on, guardrails) and [`.claude/README.md`](.claude/README.md) explains each piece. In one line: `/grill-with-docs`, `/to-spec`, `/to-tickets`, `/work-tickets`, then a pull request that a human merges. You need Claude Code, `git`, `jq` and `gh`; `pnpm install` points `core.hooksPath` at `.githooks`, which blocks direct pushes to `main`.
