# sarwatch

A mini trading app with simulated live stock prices, built as a take-home for Sarwa.

- **Live demo:** <https://sarwatch.vercel.app> (the app itself is at [/markets](https://sarwatch.vercel.app/markets); sign up with an email code or Google to try the Watchlist).
- **Run it locally:** `pnpm install && pnpm dev`, no keys needed ([Quick start](#2-quick-start)).
- **How it was built:** with Claude Code, from a planning session to tickets worked by agents and reviewed before I merged ([section 10](#10-how-it-was-built-with-ai)). Every prompt is in [`PROMPT.md`](PROMPT.md).

## 1. What it is

Sarwatch is a mini trading app with a marketing page at `/` and the app itself at `/markets`: browse a Market of 100 stocks, watch their prices move live, inspect a stock's history on a chart and star favourites into a Watchlist. Prices are simulated, but a standalone feed server delivers them over a WebSocket modelled on a real market-data provider, so swapping in real data later is a boundary change rather than a rewrite. It is a pnpm + Turborepo monorepo with a Next.js web app and a plain Node feed server; the domain words (Stock, Symbol, Tick, Candle, Period, Trading Day and so on) are defined in [`CONTEXT.md`](CONTEXT.md).

Features:

- **Marketing page** at `/`: what the app does and what is not built yet, a mascot whose two chips show live AAPL and TSLA prices, and a ticker strip of the whole Market (the number of Stocks and the strip come from the static Market list, so they never depend on the feed).
- **Stock list** at `/markets`: all 100 Stocks with live price and Change, search, sort, Top movers, and a Watchlist tab. From 720px it is a split view: the page scrolls, the list stays pinned under the app bar on the left (its rows scroll inside it), and the selected Stock sits on the right with the Top movers as a sidebar.
- **Stock detail** at `/markets/[symbol]`: live price, line or candlestick chart over five Periods, today's figures.
- **Watchlist**: star a Stock after signing in with Clerk; it is saved in Neon and shown on the Watchlist tab.
- Light and dark themes, keyboard and screen-reader support, and reduced-motion support throughout.

Buying and selling are out of scope: the brief asks for prices, charts and a Watchlist, so the stock page shows Buy, Sell and Set alert disabled, with a note that the app is watch-only for now (see [Not in phase 1](#9-not-in-phase-1)).

The screenshot below shows the app at `/markets`.

![The Markets page at 1280px: the stock list on the left, the selected stock's price and chart on the right](docs/screenshots/markets.png)

## 2. Quick start

Requirements: Node 22 or later (`.nvmrc` pins 22; it also runs on Node 24) and pnpm 10. If `pnpm --version` does not print 10.x, run `corepack enable pnpm` once, or `npm i -g pnpm@10`.

```sh
pnpm install
pnpm dev                    # feed on :4000, web on :3000
```

Open <http://localhost:3000/markets>. The app runs with zero secrets: you can browse the Market, watch live prices and open any stock's chart. Starring a stock and the Watchlist need the keys below; without them, **Sign in** and the star buttons open a dialog that says so.

### Enable sign-in and watchlists

Starring needs Clerk (identity) and Neon (storage). Copy the example file and fill in the three values; if you were sent them, they point at the already-migrated demo database.

```sh
cp .env.example .env        # a single .env at the repo root, read by both apps
pnpm dev                    # restart after editing .env
```

| Variable | What it enables |
|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk's sign-in modal and the Sign in button |
| `CLERK_SECRET_KEY` | verifying the session (Clerk's proxy and `auth()`) |
| `DATABASE_URL` | the Neon table that stores the Watchlist |

Sign-in turns on only when all three are set. With any one missing, the app mounts no `ClerkProvider` and `/api/watchlist` answers `503 {"code":"auth_not_configured"}`. With your own fresh Neon database, run `pnpm db:migrate` once to create the `watchlist_items` table. For a production build (`pnpm build`), rebuild after changing `.env`: `NEXT_PUBLIC_*` values and the sign-in switch are fixed at build time.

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
  B -- "sign-in" --> C
  N -- "verify session" --> C
  N -- "SQL" --> D
```

- **Browser.** Renders the app and holds two kinds of state (see section 4). It opens one WebSocket to the feed for live Ticks and calls the feed over HTTP for Candles.
- **Next.js on Vercel.** Renders the shell (layout, navigation, the Market's names and Symbols) and hosts the Watchlist as plain HTTP Route Handlers under `/api/watchlist` (ADR-0006). The Market list is a static module in `packages/protocol` that both the web app and the feed import, so `/` and `/markets/[symbol]` are prerendered at build and `/markets` renders per request (so the URL's tab, sort and selection are in the server HTML), all with no request to the feed: a feed outage leaves the names on screen and only the prices show their reconnecting state (ADR-0005). The feed still serves `GET /stocks` for other clients. Only `/api/*` goes through Clerk's proxy; browsing is public. With no Clerk keys the app boots without Clerk at all (ADR-0003, amended).
- **Feed server on Railway.** A framework-free Node process serving `GET /stocks`, `GET /candles`, `GET /health` and the WebSocket on one port. Prices come from a pure seeded simulation, so two servers with the same seed agree to the cent and chart history never disagrees with the live price (ADR-0001, ADR-0007).
- **Clerk.** Identity and sign-in. It has no part in browsing, and is optional to run the app.
- **Neon.** One table, `watchlist_items (user_id, symbol, created_at)`, accessed with Drizzle. There is no users table; Clerk owns identity.

The Price Feed contract (Zod schemas for messages, Candles and Periods) lives in `packages/protocol` and is validated on both ends.

## 4. Front-end design

- **Server shell, client-only prices** ([ADR-0005](docs/adr/0005-ssr-shell-client-only-prices.md)). Server components render layout, navigation and static Stock metadata. Anything showing a price, change, chart or connection status is a client component that mounts with a fixed-width skeleton. "If it has a price, it is client-rendered."
- **Two kinds of state** ([ADR-0004](docs/adr/0004-live-ticks-in-zustand-not-query-cache.md)). TanStack Query owns request/response data (the Market, Candles, the Watchlist). Ticks flow through `packages/feed-client` into a Zustand store keyed by Symbol, so a Tick re-renders only the rows that show it. Ticks never go into the query cache.
- **The `PriceFeed` boundary** ([ADR-0001](docs/adr/0001-mocked-price-feed-over-websocket.md)). Components subscribe through the feed client and unsubscribe on unmount (a Symbol is released 5 seconds after its last component leaves, and its last quote is kept, dimmed). The market list subscribes only the Symbols on screen, but on `/markets` the whole Market is subscribed, because the Top movers and the Top gainers / Top losers sorts rank every Symbol on the client; server-side movers are the scaling step (ADR-0001, amended). The client speaks a Finnhub-shaped protocol, so a real provider is a URL and parser change.
- **Feature folders and import rules.** `apps/web/src/features/<feature>/` (`feed`, `market`, `marketing`, `stock`, `watchlist`) holds everything for one slice. A feature exposes its public surface through `index.ts`; other code imports from the folder, never from its files. Server-only code sits in `features/<feature>/server/` and is imported only by Route Handlers. `app/` composes features, `components/` holds shared UI, `lib/` shared helpers. Packages in `packages/` stay free of React and DOM (ADR-0002).
- **Martistel look.** "Martistel" is the name of the visual style I switched to after the first build felt generic, taken from a set of redesign boards ([handoff](docs/design/martistel/MARTISTEL-HANDOFF.md), which supersedes decision 2 of the [original handoff](docs/design/SARWATCH-HANDOFF.md)). Warm neutrals, an orange accent and a yellow primary button, defined as CSS variables for light and dark in `apps/web/src/app/globals.css` and mapped into Tailwind (`bg-fill`, `text-accent`, `bg-sky`, `bg-sun`, `text-on-panel`, `border-separator`). Type is Sora for lowercase display headings and prices, Figtree for everything else, both loaded through `next/font/google`. Radii are 6px (4px for chips, pills stay round).
- **Theme.** The theme defaults to light and remembers the toggle; the OS preference is not consulted.
- **URL state.** The selected Stock (`?symbol=`), the tab (`?tab=watchlist`) and the sort (`?sort=`) live in the URL, so a view can be linked, reloaded and navigated with the back button. Defaults are omitted from the URL.
- **Loading, empty and error states are a requirement.** Every list, chart and detail view ships a skeleton, an empty state and an error state; connection status (connecting, live, reconnecting, offline) is always visible and stale prices are dimmed, never silently shown as current. The feed client reconnects at once when the browser comes back online or the tab is shown again; after 8 failed attempts it goes offline and retries only once a minute, or at once when one of those happens or the user presses Retry now in the banner. A connection that is still opening when the tab is shown again is left to finish.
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
    src/               server, config, simulation and the per-Stock pricing data (names come from the shared Market list)
packages/
  protocol/            Zod schemas and types for the feed contract, Periods and Candles, and the static Market list (Symbol and name of the 100 Stocks)
  feed-client/         framework-free WebSocket client: reconnect, ref counting, coalescing
  config/              shared TypeScript and Biome presets
e2e/
  public/              Playwright specs that need no sign-in
  public-no-auth/      Playwright specs against a web server started with no Clerk or database keys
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
| Playwright `public-no-auth` | The app started with the Clerk and database variables empty: the list renders, Sign in and a star click open the "Sign-in isn't set up" dialog, `/api/watchlist` answers 503 `auth_not_configured` | `e2e/public-no-auth/` | `pnpm e2e --project=public-no-auth` |
| Playwright `authed` | Star, Watchlist tab, unstar, persistence, signed in as a Clerk test user against the real database | `e2e/authed/` ([setup](e2e/authed/README.md)) | `pnpm e2e --project=authed` |

`pnpm check` runs the format check, lint (Biome), typecheck (including `e2e/`) and every Vitest test through Turborepo. It does not run Playwright. CI (`.github/workflows/ci.yml`) runs `check` and `build` in one job, the `public`, `public-mobile` and `public-no-auth` projects in an `e2e` job, and `authed` in a separate `e2e-authed` job that is skipped with a notice when the Clerk and database secrets are missing (pull requests from forks). One-time browser install: `pnpm e2e:install`. How Playwright starts its own feed and web servers, and which ports it uses, is in [`e2e/README.md`](e2e/README.md).

## 7. Deployment

Two deployables: the web app on Vercel (<https://sarwatch.vercel.app>, with a preview per pull request) and the feed server on Railway (<https://sarwatchfeed-production.up.railway.app>, `GET /health`). Production and previews share one feed and one Neon database. The feed only accepts browsers from the origins in its `ALLOWED_ORIGINS`, and it rate-limits HTTP requests, WebSocket connections and subscriptions per client IP. The full setup of both services, their environment variables and the origins rule are in [`docs/deployment.md`](docs/deployment.md).

## 8. Decisions

| ADR | Title | In one line |
|---|---|---|
| [0001](docs/adr/0001-mocked-price-feed-over-websocket.md) | Mocked market data, served over a real WebSocket | Simulated prices behind a Finnhub-shaped protocol, so real data is a boundary swap. |
| [0002](docs/adr/0002-pnpm-monorepo.md) | pnpm workspaces monorepo | Web, feed and shared packages in one repo so the protocol is written once. |
| [0003](docs/adr/0003-clerk-neon-required-public-browsing.md) | Clerk + Neon for the Watchlist, required env, public browsing | One real setup, no fallback mode; only starring needs sign-in. The keys are optional to run the app (amended). |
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
- A device-local or env-absent fallback for the Watchlist: without Clerk and Neon the app browses fine but the Watchlist is unavailable.
- Separate Neon branches or feed instances per environment.

Phase 2 intent: a React Native client. It is why `packages/` stays free of React and DOM, the Watchlist is an HTTP API rather than Server Actions, and chart data merges through a pure hook.

Open items:

- The name Sarwatch is close to Sarwa; the similarity is known and accepted.
- Right-to-left layout and translation have not been considered.
- Market-closed behaviour does not apply by design (ADR-0007).

Known limitations, and what I would change first:

- On `/markets`, the Top movers and the gainers/losers sorts rank every Stock in the browser, so the whole Market is subscribed. That is fine for 100 Stocks; at thousands, the feed should push the movers and the sorted order.
- Each Tick is its own store update. Ticks are already batched per animation frame, but a frame's Ticks could be applied in one update.
- The feed's origin check guards visitors' browsers, not the data: requests without an `Origin` header are served, and its rate limits live in one process's memory.
- Production and previews share one feed and one database, so a preview can change real Watchlists.
- The theme ignores the OS dark-mode setting, on purpose: the design is light first.

## 10. How it was built with AI

The brief asks to commit the AI setup, so everything is in the repo: clone it, open it in Claude Code, and the agents, hooks and skills in `.claude/` load on their own. [`CLAUDE.md`](CLAUDE.md) is the entry point and [`.claude/README.md`](.claude/README.md) explains each piece. [`PROMPT.md`](PROMPT.md) has every prompt I gave, in order, with what came out of it.

The workflow, in the order it ran:

1. **Plan.** A grilling session (`/grill-with-docs`) asked me 18 design questions before any code. The answers became the ADRs in `docs/adr/` and the glossary in `CONTEXT.md`.
2. **Spec and tickets.** `/to-spec` wrote one spec ([#2](https://github.com/samahannan/sarwatch/issues/2)). `/to-tickets` split it into 17 small tickets with their dependencies.
3. **Implement.** `/work-tickets` worked the tickets in four waves, one pull request per wave. An `implementer` agent (Sonnet) built each ticket test-first.
4. **Review and verify.** A `reviewer` agent (Opus) checked each wave against the spec and a `verifier` agent (Haiku) ran lint, types, tests and the build. Findings were fixed before I reviewed and merged. On GitHub, an Opus review also runs on every pull request from this repo that changes code.
5. **Iterate.** A redesign, two rounds of manual QA, and a final review pass came through the same loop, with `/prototype` for the layout and colour choices.

Guardrails: hooks lint and test every edited file and run the full `check` before an agent can stop. Another hook blocks pushes to `main`, and a human merges every pull request.

You need Claude Code, `git`, `jq` and `gh` to use it. `pnpm install` points `core.hooksPath` at `.githooks`, which also blocks direct pushes to `main` for people.
