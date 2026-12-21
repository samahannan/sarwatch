# sarwatch

Sarwatch is a small trading app with live, simulated stock prices. I built it as a take-home project for Sarwa.

- **Live demo:** <https://sarwatch.vercel.app>. The app itself is at [/markets](https://sarwatch.vercel.app/markets). To try the Watchlist, sign up with an email code or a Google account.
- **Run it locally:** `pnpm install && pnpm dev` is enough to browse stocks, watch live prices and open charts. To sign in and use the Watchlist, add three keys to a `.env` file first. See the [Quick start](#2-quick-start).
- **How it was built:** with Claude Code. I planned it in a question-and-answer session, agents built and reviewed it ticket by ticket, and I merged every pull request. See [section 10](#10-how-it-was-built-with-ai). Every prompt I used is in [`PROMPT.md`](PROMPT.md).

## 1. What it is

Sarwatch has two parts. The marketing page at `/` explains what the app does. The app itself at `/markets` lets you browse 100 stocks, watch their prices change live, look at each stock's history on a chart, and star the ones you want to keep an eye on.

The prices are not real. A separate feed server makes them up with a simulation and sends them to the browser over a WebSocket. Its messages follow the same shape as a real market-data provider (Finnhub), so real prices could replace the simulation later without rewriting the app.

The code is a pnpm and Turborepo monorepo. It holds a Next.js web app, a small Node feed server, and shared packages. Words like Stock, Symbol, Tick, Candle and Period have exact meanings in this project; they are defined in [`CONTEXT.md`](CONTEXT.md).

Features:

- **Marketing page** at `/`. It explains what the app does and what is not built yet. A mascot holds two chips with live AAPL and TSLA prices, and a ticker strip scrolls through the whole market.
- **Stock list** at `/markets`. It shows all 100 stocks with their live price and daily change, plus search, sorting, a "Top movers" section and a Watchlist tab. On screens 720px and wider it becomes a split view: the list stays pinned on the left, and the selected stock and the top movers show on the right.
- **Stock detail** at `/markets/[symbol]`. It shows the live price, a line or candlestick chart over five time periods, and today's figures.
- **Watchlist.** After signing in with Clerk, you can star a stock. Your stars are saved in a Neon database and listed on the Watchlist tab.
- **Throughout:** light and dark themes, keyboard and screen-reader support, and reduced motion for people who turn animation off.

There is no buying or selling. The brief asks for prices, charts and a watchlist, so the stock page shows Buy, Sell and Set alert as disabled buttons, with a note that the app is watch-only for now. See [Not in phase 1](#9-not-in-phase-1).

This is the app at `/markets`:

![The Markets page at 1280px: the stock list on the left, the selected stock's price and chart on the right](docs/screenshots/markets.png)

## 2. Quick start

You need Node 22 or later and pnpm 10. The `.nvmrc` file pins Node 22, and the app also runs on Node 24. If `pnpm --version` does not print 10.x, run `corepack enable pnpm` once, or install it with `npm i -g pnpm@10`.

```sh
pnpm install
pnpm dev                    # starts the feed on port 4000 and the web app on port 3000
```

Then open <http://localhost:3000/markets>. You don't need any secrets for this. You can browse the stocks, watch the live prices and open any chart. Only starring stocks and the Watchlist need the keys below. Without them, the **Sign in** button and the star buttons open a short message that explains this.

### Enable sign-in and watchlists

Starring needs two services: Clerk for sign-in and Neon to store the stars. Copy the example file and fill in the three values. If I sent you the values, they point at the demo database, which is already set up.

```sh
cp .env.example .env        # one .env file at the repo root, used by both apps
pnpm dev                    # restart after editing .env
```

| Variable | What it is for |
|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | showing Clerk's sign-in window and the Sign in button |
| `CLERK_SECRET_KEY` | checking on the server who is signed in |
| `DATABASE_URL` | the Neon database table that stores the stars |

Sign-in only turns on when all three values are set. If any one is missing, the app runs without Clerk, and the Watchlist API answers with a `503` error and the code `auth_not_configured`.

If you use your own empty Neon database, run `pnpm db:migrate` once to create the `watchlist_items` table. If you run a production build with `pnpm build`, build again after changing `.env`, because Next.js reads these values at build time.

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

- **Browser.** It runs the app and keeps one WebSocket open to the feed server for live prices. It loads chart history (candles) from the feed server over plain HTTP.
- **Next.js on Vercel.** It renders the page layout, the navigation and the list of stock names. It also hosts the Watchlist API at `/api/watchlist` ([ADR-0006](docs/adr/0006-route-handlers-and-drizzle-for-watchlist.md)).
  - The list of 100 stocks is a static file in `packages/protocol` that both the web app and the feed server import, so the web server never has to ask the feed for it.
  - `/` and every stock page are built ahead of time. `/markets` is rendered on each request, so the tab, sort and selected stock from the URL are already in the HTML.
  - If the feed server is down, the stock names still show. Only the prices show that they are reconnecting ([ADR-0005](docs/adr/0005-ssr-shell-client-only-prices.md)).
  - Clerk only runs on `/api/*`, so anyone can browse without signing in. Without the Clerk keys, the app starts without Clerk at all ([ADR-0003](docs/adr/0003-clerk-neon-required-public-browsing.md)).
- **Feed server on Railway.** A small Node server with no framework. On one port, it serves the stock list (`GET /stocks`), chart history (`GET /candles`), a health check (`GET /health`) and the WebSocket. Each price is calculated from a fixed seed, the stock and the time. That means two servers always agree on a price, and the chart history always matches the live price ([ADR-0001](docs/adr/0001-mocked-price-feed-over-websocket.md), [ADR-0007](docs/adr/0007-market-always-open-utc-trading-days.md)).
- **Clerk.** It handles sign-in. Browsing does not need it, and the app runs without it.
- **Neon.** A Postgres database with one table, `watchlist_items (user_id, symbol, created_at)`, accessed through Drizzle. There is no users table, because Clerk owns user accounts.

The message formats between the feed and the browser are defined once, as Zod schemas in `packages/protocol`. Both sides check every message against them.

## 4. Front-end design

- **The server renders the page; the browser renders the prices** ([ADR-0005](docs/adr/0005-ssr-shell-client-only-prices.md)). Server components render the layout, the navigation and the stock names. Anything that shows a price, a change, a chart or the connection status is a client component. It first shows a placeholder of the same size, so nothing jumps when the price arrives. The rule is simple: if it shows a price, it renders in the browser.
- **Two kinds of state** ([ADR-0004](docs/adr/0004-live-ticks-in-zustand-not-query-cache.md)). TanStack Query handles data that is requested once and cached: chart history and the Watchlist. Live price updates are a constant stream, so they go into a Zustand store instead, keyed by stock. Each row reads only its own stock from the store, so a new price re-renders only the rows that show that stock.
- **One connection, shared by every component** ([ADR-0001](docs/adr/0001-mocked-price-feed-over-websocket.md)). Components ask the feed client for the stocks they show and release them when they unmount. The client keeps a stock for 5 more seconds after the last component lets go of it, and keeps showing its last price, dimmed. The stock list only subscribes to the rows on screen. On `/markets`, however, all 100 stocks are subscribed, because the top movers and the gainers and losers sorts need every price to rank them. Moving that ranking to the server is the next step for a bigger market.
- **Feature folders.** Each feature (`feed`, `market`, `marketing`, `stock`, `watchlist`) has its own folder under `apps/web/src/features/`. Other code can only import a feature through its `index.ts` file, never its inner files. Server-only code lives in a `server/` folder inside the feature. The `app/` folder puts features together into pages, `components/` holds shared UI, and `lib/` holds shared helpers. The shared packages contain no React or browser code, so a mobile app could reuse them ([ADR-0002](docs/adr/0002-pnpm-monorepo.md)).
- **Visual style.** I replaced my first design, which felt generic, with a style based on a set of redesign boards called "Martistel" ([design notes](docs/design/martistel/MARTISTEL-HANDOFF.md), which replace part of the [original design notes](docs/design/SARWATCH-HANDOFF.md)). It uses warm neutral colours, an orange accent and a yellow main button. The colours are CSS variables for light and dark mode in `apps/web/src/app/globals.css`, connected to Tailwind. Headings and prices use the Sora font and everything else uses Figtree, both loaded with `next/font/google`.
- **Theme.** The app starts in light mode and remembers when you switch. It does not follow the operating system's setting.
- **The URL holds the view.** The selected stock, the tab and the sort order are kept in the URL, so you can share a link, reload the page or use the back button and see the same view.
- **Every view has loading, empty and error states.** Each list, chart and detail view has a loading placeholder, an empty state and an error state. The connection status (connecting, live, reconnecting or offline) is always visible. Prices that have stopped updating are dimmed, so an old price never looks current.
  - If the connection drops, the app reconnects as soon as the browser is back online or the tab is opened again.
  - After 8 failed tries it shows "offline" and tries again once a minute. A "Retry now" button lets you try right away.
- **Accessibility is a requirement.** Biome checks accessibility rules on every edit. The test suite runs automated accessibility checks (axe), plus keyboard, screen-reader role, reduced-motion and colour-contrast tests. Details are in [`apps/web/README.md`](apps/web/README.md).

## 5. Repository layout

```
apps/
  web/                 Next.js app (App Router, Tailwind v4, shadcn/ui), deployed to Vercel
    src/app/           pages: / (marketing), /markets, /markets/[symbol], and the /api/watchlist API
    src/features/      one folder per feature: feed, market, marketing, stock, watchlist
    src/components/    shared UI: layout, shadcn components, empty state
    src/lib/           shared helpers: feed API client, formatting, query setup
    src/test/          shared setup for the component tests
    src/db/            database schema (Drizzle) and Neon client
    drizzle/           generated SQL migrations
  feed/                price feed server (Node + ws), deployed to Railway
    src/               server, config, price simulation and per-stock pricing data
packages/
  protocol/            Zod schemas and types for the feed messages, plus the list of 100 stocks
  feed-client/         WebSocket client with no framework: reconnecting, shared subscriptions, batching
  config/              shared TypeScript and Biome settings
e2e/
  public/              browser tests that need no sign-in
  public-no-auth/      browser tests against an app started with no keys
  authed/              browser tests that sign in as a Clerk test user
docs/
  adr/                 architecture decision records
  design/              design notes and logo files
  screenshots/         images used in this README
  agents/              how the Claude Code skills find issues, labels and domain docs
scripts/               maintainer scripts (create-labels.sh sets up the GitHub issue labels)
.githooks/             a git hook that blocks pushes to main
.claude/               agents, hooks and skills for Claude Code
.github/workflows/     CI and the Claude review workflows
CONTEXT.md             glossary of the project's terms
```

## 6. Testing

| Layer | What it covers | Where | Run |
|---|---|---|---|
| Unit | Plain functions: the price simulation, candles, daily change, sorting, formatting, chart scales, message schemas | `*.test.ts` files next to the code | `pnpm test` |
| Component | React components with a fake feed and fake requests, found by their role and name as a screen reader would; every loading, empty and error state | `apps/web/src/**/*.test.tsx` (Vitest, Testing Library) | `pnpm --filter @sarwatch/web test` |
| API | The `/api/watchlist` routes with Clerk and the database faked: signed out, list, star, unstar, starring twice, unknown stock | `apps/web/src/app/api/watchlist/` | `pnpm --filter @sarwatch/web test` |
| Feed integration | A real WebSocket client and real HTTP requests against a feed server running in the test, and the feed client against a fake socket | `apps/feed/src/server.test.ts`, `packages/feed-client` | `pnpm --filter @sarwatch/feed test` |
| Browser: `public`, `public-mobile` | Desktop and phone-sized (390px) flows against the real feed with fixed prices, plus accessibility, keyboard and reduced-motion checks | `e2e/public/` | `pnpm e2e --project=public --project=public-mobile` |
| Browser: `public-no-auth` | The app with no keys: the list works, Sign in and the star buttons show the "Sign-in isn't set up" message, and the Watchlist API answers 503 | `e2e/public-no-auth/` | `pnpm e2e --project=public-no-auth` |
| Browser: `authed` | Signed in as a test user against the real database: star, see it on the Watchlist tab, unstar, and reload to check it was saved | `e2e/authed/` ([setup](e2e/authed/README.md)) | `pnpm e2e --project=authed` |

`pnpm check` runs the format check, the linter (Biome), the type checker and every Vitest test. It does not run the browser tests.

CI runs `check` and the build in one job, and the public browser tests in a second job. A third job runs the signed-in tests. It is skipped, with a note, when the Clerk and database secrets are missing, which is the case for pull requests from forks.

Before the first browser test run, install the browser once with `pnpm e2e:install`. How Playwright starts its own feed and web servers, and which ports it uses, is in [`e2e/README.md`](e2e/README.md).

## 7. Deployment

There are two deployed services. The web app runs on Vercel at <https://sarwatch.vercel.app>, with a preview for every pull request. The feed server runs on Railway at <https://sarwatchfeed-production.up.railway.app>, with a health check at `/health`. Production and the previews share one feed server and one Neon database.

The feed server only accepts browsers from the websites listed in its `ALLOWED_ORIGINS` setting. It also limits how many requests, connections and subscriptions each visitor can make. The full setup of both services, their environment variables and the origin rules are in [`docs/deployment.md`](docs/deployment.md).

## 8. Decisions

Each major decision is written up as an architecture decision record (ADR) in `docs/adr/`.

| ADR | Title | In one line |
|---|---|---|
| [0001](docs/adr/0001-mocked-price-feed-over-websocket.md) | Mocked market data, served over a real WebSocket | The prices are simulated, but they arrive in the same format as a real provider's, so real data could be plugged in later. |
| [0002](docs/adr/0002-pnpm-monorepo.md) | pnpm workspaces monorepo | The web app, the feed and the shared packages live in one repo, so the message formats are written once. |
| [0003](docs/adr/0003-clerk-neon-required-public-browsing.md) | Clerk + Neon for the Watchlist, public browsing | A real sign-in and database for the Watchlist. Only starring needs an account, and the app runs without the keys. |
| [0004](docs/adr/0004-live-ticks-in-zustand-not-query-cache.md) | Live Ticks live in a Zustand store fed by a pure TypeScript feed client | Requested data goes in the query cache; the live price stream goes in Zustand. |
| [0005](docs/adr/0005-ssr-shell-client-only-prices.md) | Server-rendered shell, client-only prices | Names render on the server; every price renders in the browser behind a placeholder. |
| [0006](docs/adr/0006-route-handlers-and-drizzle-for-watchlist.md) | Watchlist API as Route Handlers, persisted with Drizzle | A plain HTTP API, so a future mobile app could use it too; one table in Neon. |
| [0007](docs/adr/0007-market-always-open-utc-trading-days.md) | The Market is always open, with Trading Days starting at 00:00 UTC | No opening hours or weekends; "today" is the current day in UTC. |

## 9. Not in phase 1

These were left out on purpose:

- Real market data. The feed's message format is ready for a real provider, but none is connected.
- Pagination, or searching and filtering on the server.
- Portfolios, holdings, buying, selling, price alerts, notifications, multiple watchlists, user settings, market indices, and company figures such as volume, market cap and P/E. Some of these appear in the app as "Soon"; the rest are not shown at all.
- Translations, right-to-left layout, offline mode and analytics.
- A Watchlist that works without an account, for example one saved in the browser. Without Clerk and Neon you can browse, but you cannot star stocks.
- Separate databases or feed servers for each environment.

A mobile app (React Native) is the plan for phase 2. That is why the shared packages have no React or browser code, why the Watchlist is a plain HTTP API instead of Next.js Server Actions, and why the chart's data logic is kept separate from the chart itself.

Open points:

- The name Sarwatch is close to Sarwa. I know, and kept it.
- Right-to-left layout and translation have not been looked at yet.
- The market never closes, so there is no "market closed" behaviour ([ADR-0007](docs/adr/0007-market-always-open-utc-trading-days.md)).

Known limitations, and what I would change first:

- On `/markets`, the top movers and the gainers and losers sorts rank every stock in the browser, so all 100 stocks are subscribed. That is fine for 100 stocks. For thousands, the feed server should work out the movers and the sort order instead.
- Each price update is saved to the store on its own. Updates are already grouped per animation frame, but each frame's updates could be saved in one go.
- The feed's origin check protects visitors' browsers, not the data itself. Scripts that send no `Origin` header still get prices. The rate limits are kept in memory, so they only work with a single feed server.
- Production and the previews share one database, so a preview can change real watchlists.
- The theme ignores the operating system's dark mode setting. This is on purpose, because the design is light first.

## 10. How it was built with AI

The brief asks for the AI setup to be committed, so all of it is in this repo. If you open the repo in Claude Code, the agents, hooks and skills in `.claude/` load automatically. [`CLAUDE.md`](CLAUDE.md) is the starting point, and [`.claude/README.md`](.claude/README.md) explains each piece. [`PROMPT.md`](PROMPT.md) lists every prompt I gave, in order, with what came out of each one.

The steps, in the order they happened:

1. **Plan.** Before any code, Claude asked me 18 design questions in a planning session (`/grill-with-docs`). My answers became the decision records in `docs/adr/` and the glossary in `CONTEXT.md`.
2. **Spec and tickets.** `/to-spec` turned the plan into one spec ([#2](https://github.com/samahannan/sarwatch/issues/2)). `/to-tickets` split it into 17 small tickets and recorded which ones depend on which.
3. **Build.** `/work-tickets` worked through the tickets in four rounds, with one pull request per round. An `implementer` agent (Sonnet) wrote the tests first and then the code for each ticket.
4. **Review and check.** A `reviewer` agent (Opus) compared each round with the spec. A `verifier` agent (Haiku) ran the linter, the type checker, the tests and the build. The problems they found were fixed before I reviewed and merged. On GitHub, Opus also reviews every pull request from this repo that changes code.
5. **Improve.** A redesign, two rounds of my own manual testing and a final review went through the same loop. I used `/prototype` to compare layout and colour options before choosing one.

Safety checks keep this process in line:

- After every file edit, hooks run the linter and the related tests.
- An agent cannot finish until the full `check` passes.
- Another hook blocks pushes to `main`, and I merge every pull request myself.

To use the setup you need Claude Code, `git`, `jq` and `gh`. `pnpm install` also turns on a git hook in `.githooks` that stops people from pushing to `main` directly.
