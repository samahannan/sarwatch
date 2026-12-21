# Prompt log

A chronological record of the prompts used to drive this project with Claude Code. Each entry notes the date and the stage of the workflow it belongs to.

How to read it:

- Quoted lines (`>`) are my prompts. "(screenshot)" marks where I attached an image, and bracketed text in a quote summarises a long pasted prompt.
- Plain text after a prompt is a short summary of what came out of it, with links to the issues and PRs.
- The grilling Q&A answers are summaries of each decision, not transcripts.
- The stages follow the workflow in [`CLAUDE.md`](CLAUDE.md): plan (grilling), spec, tickets, implementation in waves by agents, review, and a human merge.

---

## 2026-12-20 — Plan (`/grill-with-docs`)

> I'm building a mini trading app. Let's use /grill-with-docs to plan it. I want to keep track of the prompts/questions of this session so let's log them in a PROMPT.md starting from this one.
>
> Main features:
> - Stock list. A list of stocks, each showing its name and current price. Prices update live over a socket connection.
> - Stock detail. Opening a stock shows its live price and a chart of its historical performance across different periods (1D, 1W, 1Y, and so on).
> - Watchlist. The user can star their favourite stocks and see that reflected in the app.
>
> We can add more features that feel like a natural addition to make the app feel ready for prod but nothing that bloats it.
>
> I will provide you with initial designs. You can decide if it's better to see them before or after the grilling session. I don't want the designs to influence any technical decisions. They are flexible.
>
> Keep in mind that a team will keep building on the code so it should be maintainable, scalable, and well documented from the start.
> Let's use README as the docs and put some importance to it. It should not be too long but it should be comprehensive. An engineering manager should be able to read it and fully understand the structure/architecture of the project + the decisions we made along the way.
>
> We will use the AI workflow already in this repo (.claude agents, hooks, work-tickets skill). Agents implement tickets, review and verify and I will merge.
>
> The app will be cloned by someone to run in their own machine so let's make sure it doesn't require too much setup. I want to avoid having to share a .env file but let me know if you see no way out without over complicating things.
>
> In the grilling part I want to focus more on the FE side. Don't ignore backend but I also want us to more clearly voice out the FE decisions.
>
> First thoughts I have about the app, feel free to suggest otherwise:
>
> - Stack: Typescript - Next.js - Tailwind - shadcn - clerk(?) and neon (?) as a BE/database service. Should be deployed on vercel.
> - Tanstack Query for server state management
> - Zustand for global state
> - Zod for type validation
> - We should cover all loading, empty, and error states. App should provide good UX.
> - Accessibility should be covered by default with the shadcn components but let's make sure we keep that in mind for the whole app.
> - We should have unit and E2E testing
> - Suggest how to handle the stock prices. We can either mock them or use a free third party service. Whatever is better for a demo.

### Grilling Q&A

_Each question the session asked, with the answer that was settled on. Appended as we go._

In short: prices are simulated by a standalone Node feed server over a real WebSocket, with a Finnhub-shaped protocol so real data is a later swap (Q1, Q2, Q6, Q12). The repo is a pnpm + Turborepo monorepo whose shared packages stay free of React and DOM for a future React Native client (Q3, Q15). The Watchlist uses Clerk and Neon behind plain HTTP Route Handlers (Q4, Q5, Q10). On the front end, the server renders the shell and names while every price is client-rendered (Q8). Live Ticks go into a Zustand store and request data into TanStack Query (Q7). Recharts draws the charts (Q9), the code is organised in feature folders (Q14), and testing runs from unit tests to Playwright (Q11).

**Q1. Where do live prices come from?** Mocked vs free third-party provider vs hybrid.
**A:** Mocked, behind a swappable `PriceFeed` boundary. The mock should behave as closely as possible to a real market-data API (same shape of protocol, realistic ticks and history). Reasons: no API keys to share, markets are closed outside trading hours, deterministic for tests.

**Q2. How do live ticks reach the browser, given Vercel?** Standalone WebSocket server vs SSE from a Next route handler vs in-browser simulation.
**A:** Real WebSocket from a standalone Node feed server in the repo, protocol modelled on Finnhub (`subscribe`/`unsubscribe` per symbol, server pushes trades). Deployed to Railway; Next on Vercel. Components subscribe only to symbols on screen.

**Q3. Repo shape: how do the web app and feed server live together?** pnpm monorepo vs single Next project vs two repos.
**A:** pnpm workspaces monorepo (`apps/web`, `apps/feed`, `packages/*`). Extra motive: a React Native app may be added in phase 2, so shared packages must stay platform-agnostic (no React, no DOM).

**Q4. Where does the Watchlist live; do we need Clerk and Neon?** Clerk + Neon vs device-local vs device-local behind a boundary.
**A:** Clerk + Neon. Claude recommended device-local for phase 1 (zero setup, one tiny list, dual-mode cost); user chose a real auth + database setup. A "fall back to local when env vars are absent" idea was raised by the user and argued against (two code paths, Clerk not optional-friendly, merge semantics).

**Q5. Clone-and-run story and who needs an account?** Required `.env.local` vs env-absent fallback; public browsing vs whole app behind sign-in.
**A:** Required env, committed `.env.example`, keys shared privately with teammates (no one creates their own). Stock list and detail are public; starring prompts Clerk sign-in; the watchlist view is protected. Watchlist is server state (TanStack Query, optimistic toggle); Zustand holds client-only UI state.

**Q6. Where does chart history come from?** Feed server HTTP endpoint vs Next route handler vs Neon.
**A:** The feed server exposes a Finnhub-shaped candles endpoint generated from the same simulation as the ticks, so the last candle always matches the live price. Candles are TanStack Query state keyed by symbol + period; one hook merges them with live ticks.

**Q7. How do live ticks flow through the React app?** Pure TS feed client + Zustand store vs TanStack Query cache writes vs React context.
**A:** One app-wide socket owned by a pure TypeScript `feed-client` package (reconnect, resubscribe, ref-counted subscriptions, per-frame coalescing). A `useLivePrice(symbol)` hook reads from a Zustand store keyed by Symbol via selectors. Connection status is in the store and visible in the UI. TanStack Query stays for request/response data only.

**Q8. Next.js rendering: how much happens on the server?** RSC + server prefetch into TanStack Query vs fully client-rendered vs static list. User raised the hydration-mismatch risk and proposed SSR shell + client-only pricing.
**A:** Server components render the shell and static Stock metadata (from the feed server's `GET /stocks`). Everything that shows a price (prices, change %, flash, chart, connection indicator, star) is a client component that renders a fixed-width skeleton until data arrives. TanStack Query runs only in the browser (Candles, Watchlist); no `HydrationBoundary`. The feed server sends a snapshot Tick immediately on `subscribe` so no per-symbol REST quote call is needed.

**Q9. Which charting library?** Recharts via shadcn vs TradingView lightweight-charts vs visx/d3.
**A:** Recharts via shadcn/ui chart components, isolated in a `PriceChart` component that only receives Candles and a live Tick. visx or raw d3 are candidates for phase 2. (Note: no web chart library runs in React Native; portability comes from the isolated component and the pure TS merge hook, not from Recharts.)

**Q10. How does the browser talk to the database for the Watchlist?** Route Handlers vs Server Actions; Drizzle vs Prisma.
**A:** Next.js Route Handlers (`/api/watchlist`), Zod-validated with schemas in `packages/protocol`, Clerk `auth()` per request. Drizzle ORM with the Neon serverless driver; one table `watchlist_items (user_id, symbol, created_at)`, no users table.

**Q11. Testing strategy.** Unit (Vitest) for simulation, feed client with fake WebSocket, protocol schemas, merge hook, route handlers; component tests with Testing Library by accessible role; Playwright E2E in two projects: `public` (no secrets, real seeded feed server) and `authed` (Clerk testing token + Neon, skipped when env is absent). Coverage reported, not gated.
**Follow-up:** user asked what "authed E2E depending on CI secrets" means; explained Clerk testing token, Neon URL as GitHub repository secrets, dedicated test user, skip when absent.
**A:** Accepted. E2E runs in CI only (not in the hooks' `check` script); authed project uses GitHub secrets.

**Q12. How realistic is the simulation?** Curated list of ~25 vs bigger; always-open vs real market hours.
**A:** Always open (a main reason for mocking). Seeded random walk per Symbol with per-symbol volatility; price fully determined by seed + Symbol + clock, so history is reproducible and restarts are stateless. ~1 tick/s/symbol with bursts. Snapshot on subscribe carries price, previous close, timestamp. User asked for an alternative to "universe": settled on **Market**. Market of ~100 Stocks with list virtualisation (TanStack Virtual) from the start; virtualised rows mounting/unmounting gives visible-only subscriptions for free. Accessibility of the virtualised list is an explicit requirement.

**Q13. Which prod-ready features are in phase 1?** 
**A:** In: search (client-side, debounced), sorting (alphabetical, top gainers, top losers; gainers/losers re-sorted on a throttle, not per tick), connection status indicator + stale-price dimming, change vs previous close with direction flash, not-found page and per-page error boundaries, sign-in prompt on star, empty states, dark mode (system), keyboard navigation and focus management incl. virtualised list, `Intl` formatting. Out (named in README): pagination, portfolios/holdings, trading, alerts, notifications, multiple watchlists, settings, i18n copy, PWA/offline, analytics.

**Q14. Code organisation inside `apps/web`?** Feature folders vs layer folders.
**A:** Feature folders (`src/features/{market,stock,watchlist,feed}`), thin `src/app` routes, `src/components/ui` for untouched shadcn primitives, `src/lib` for cross-cutting utilities. Features import from `lib`, `components/ui` and packages, never from each other except through a public `index.ts`. Tests live next to the file they test. Monorepo tree: `apps/web`, `apps/feed`, `packages/protocol`, `packages/feed-client`, `packages/config`.

**Q15. Toolchain across the monorepo.** Turborepo vs plain `pnpm -r`; oxlint + Prettier vs user's suggestion of Biome.
**A:** Turborepo for `check`/`build`/`dev` with caching; one root `pnpm dev` starts feed + web. Biome replaces oxlint and Prettier (single tool, built-in a11y/React/Next rules; Prettier config files removed). Latest stable Next/React/Tailwind v4/shadcn pinned at scaffold time; Node 22, pnpm 10. `drizzle-kit` scripts with committed migrations.

**Q16. README shape?**
**A:** Ten short sections: what it is, quick start, architecture (Mermaid diagram), front-end design rules linking to ADRs, repository layout, testing, deployment, decisions table (ADR index), not in phase 1 + phase 2 intent, working with Claude Code. ADRs remain the source of *why*; README summarises *what*. `CONTEXT.md` linked as the glossary. Per-app/package READMEs for detail.

**Q17. Deployment and environments?**
**A:** Vercel project rooted at `apps/web` (prod on `main`, preview per PR). Railway service rooted at `apps/feed` with `/health`. One feed server and one Neon database shared by production and previews. Env vars: public feed WS URL (browser), feed HTTP URL + Clerk secret + `DATABASE_URL` (Next server), Clerk publishable key (both); feed URLs default to localhost. Feed server CORS allows localhost + Vercel origins via env. CI: `turbo run check build` job + Playwright job.

> You can find the design handoff documents in the following folder: /Users/samahannan/Downloads/sarwatch-design

Reviewed `SARWATCH-HANDOFF.md` (design spec, tokens, states, motion, a11y, open questions) against the decisions above.

**Q18. Design deltas (16 items) against the decisions.**
**A:** All recommendations accepted. Highlights: no price flash (supersedes the flash in Q7/Q13); Watchlist is a tab on the list page, not a route (Clerk protects API routes only); light default theme with persisted toggle; selected symbol, tab and sort live in URL search params; routes `/` (marketing), `/markets`, `/markets/[symbol]`; Market modelled as a 24/7 exchange with Trading Days starting 00:00 UTC so the 1D chart keeps the design's empty right side; Recharts kept, candlesticks as a custom shape; snapshot carries day open/high/low/prev close; movers' sparklines from downsampled 1D candles; Market of 100 with dynamic copy; marketing page + mascot are in scope, built last, not to be cut, with a subagent reviewing the copy for a natural, serious tone and no catchphrases; "Soon" placeholders ship static; per-row stale dimming after 30 s; Clerk `UserButton` styled via appearance; touch tooltip via press-and-drag; Sarwa name conflict is not an issue.

> Confirmed, commit the docs and run /to-spec

## 2026-12-20 — Spec (`/to-spec`)

> Seams match, go ahead and write the spec

Four test seams agreed: Price Feed protocol (socket + candles HTTP), Watchlist HTTP API, feature components via Testing Library, browser via Playwright. Spec published as [#2](https://github.com/samahannan/sarwatch/issues/2) with `ready-for-agent`.

## 2026-12-21 — Tickets (`/to-tickets`)

> Push the branch, open the PR, then run /to-tickets
>
> for the design docs feel free to copy the handoff md and the four svgs

Copied `SARWATCH-HANDOFF.md` and the four logo SVGs into `docs/design/` (the 13 MB canvas export stays out of git).

> Approved, publish the tickets

17 tracer-bullet tickets published as sub-issues of #2 with native blocked-by edges: #4 scaffold → #5 shell, #6 protocol + feed → #7 feed client → #8 Market list → #9 search/sort, #10 Playwright public, #11 candles → #12 detail → #13 candle mode, #14 movers → #15 split view, #16 Clerk + Watchlist API + star → #17 Watchlist tab + authed E2E → #18 a11y audit → #19 deploy + README → #20 marketing + mascot (last, with copy-review subagent). Frontier: #4.

## 2026-12-21 — Implement (`/work-tickets 2`)

> Secrets added, run /work-tickets 2

Working the frontier in waves, one PR per wave. Wave 1: #4 scaffold, #5 shell, #6 protocol + feed, #7 feed client, #8 Market list with live prices.

Wave 1 shipped as [PR #22](https://github.com/samahannan/sarwatch/pull/22) (#4–#8). Review round fixed 16 findings; verifier PASS (79 tests); live list confirmed in Chrome. One setup fix along the way: `next.config` reloads the root `.env`, which Next otherwise ignores.

> PR merged, let's continue ticket work

Wave 2 on `feat/search-sort-detail`: #9 search + sort, #10 Playwright public project, #11 candles endpoint, #12 Stock detail with line chart, #13 candle mode + placeholders.

Wave 2 shipped (#9–#13). Review found 1 blocker (candle mode showed a slice of the Period) + 9 should-fixes (chart refetch/bucket rollover, gainers/losers subscription churn, locale-aware UTC times, shadows, deep imports, 44 px menu items, radiogroup keys, real chart render in tests, E2E hardening); all fixed. Verifier PASS: 183 unit tests, build, 17 E2E passed. Detail page, 1W candles and tooltip confirmed in Chrome.

> PR merged, let's continue with wave 3

Wave 3 on `feat/movers-splitview-watchlist`: #14 top movers, #15 desktop split view + URL state, #16 Clerk + Watchlist API + star, #17 Watchlist tab + authed E2E.

Wave 3 shipped (#14–#17). Review found no blockers; fixed 4 should-fixes of substance (user-scoped Watchlist cache, sticky pane selection written to the URL once, left pane shrinks below ~990px so the right pane keeps ≥300px — recorded on #15, per-Symbol star rollback with guarded invalidation) plus URL updates via the History API (push for selection, replace for tab/sort), authed E2E in its own CI job with a concurrency group, public E2E needing only the publishable key, tabpanel semantics, copy and token nits, 404 for Symbols outside the Market. Also fixed a flaky reconnect E2E by showing "Reconnecting…" even before the first price. Follow-up ticket #24 (CSS-first desktop shell). Verifier PASS: 262 unit tests, build, 29 E2E incl. 3 authed.

> PR reviewed and merged. Let's start wave 4

Wave 4 on `feat/polish-docs-marketing`: #24 CSS-first desktop shell, #18 accessibility + motion audit, #19 deployment config + README, #20 marketing page + mascot (last, with the copy-review subagent).

> Railway root directory is apps/feed, preview URLs are https://sarwatch-git-main-samahannans-projects.vercel.app/

Wave 4 shipped (#24, #18, #19, #20). Copy review done by a separate agent (10 findings, applied, summary on #20). Branch review: no blockers; fixed the sr-only overflow that made the split view taller than the viewport (the flaky no-scroll test), live mascot chips (ADR-0005), phone row format regression, marketing page resilience with hourly revalidation, ADR amendments instead of rewrites, Railway setups documented (A is live), narrower preview-origin wildcard with the real team slug, audit coverage additions. Verifier PASS: 316 unit tests, 106 E2E incl. 3 authed, bundled feed healthy.

## 2026-12-21 — Redesign (Martistel look)

> I'm not very happy with the design it feels generic, can we apply this redesign /Users/samahannan/Downloads/Trade redesign (1).html
> Martistel-style look for both marketing landing page and the app. Nothing in the functionality should change, only the theme, look and feel, and font
> Ask me if anything is not straightforward

Asked: dark theme (answer: derive a dark palette in the same warm family, keep the toggle) and marketing copy (answer: keep the reviewed copy). Unpacked the boards into `docs/design/martistel/` with a derived handoff. Parent #28 with tickets for tokens/fonts/shared components, app screens, and marketing + mascot.

Martistel look shipped (#29–#31). Review: no behavioural change found; fixed 44px touch targets on the nav link and chart-type toggle, Soon tag case inside Sora headings, one-column Coming later on phone with an accent H2, mascot shadow, badge stroke, ring-token test, Figtree price-column measurement. Deviations recorded in `docs/design/martistel/DEVIATIONS.md`. Verifier PASS: 333 unit tests, forced build, 107 E2E incl. 3 authed, no Geist references left.

> Let's throw that change away, keep the design we currently have on main but let's come up with a better light yellow than this one, it doesnt work in the marketing app or the app itself, it doesnt contrast well with the things around it
> I didn't mean the bg but the #dfd1b9 fill
> let's go with B

Ledger PR #34 closed unmerged; Martistel stays. Prototype on branch `proto/yellow` (3224a5f): five candidates for the cream `fill`, with text-contrast measurements. Verdict: B Sand `#F7EBD6`; light `up` darkened to `#097640` to keep 4.5:1 on it. Applied to the tokens on `main` via PR; the Price list card on the yellow band is unchanged for now.

> Some thoughts while testing manually:
>
> Marketing page:
>
> 1- what isn’t here: add mobile app + add relevant icons next to the numbers
>
> 2- clicking on a menu item should animate scroll not just jump to the section
>
> 3- make the stock ticker slower
>
> app:
>
> - logo should take me to marketing page
>
> - there should be a visual separation between the header and the content below it, they’re too crowded
>
> - make sure app and marketing page always default to light mode until user changes it
>
> Let's use the following assets instead of the numbers/icons in the What isn't here yet section also lets add short text like in the image

QA round 1 (#36) and illustrated Soon items (#37) on `feat/qa-round-1`. Review caught that global smooth scrolling animated Next route transitions (detail page landed 56px down on phones); scoped to the marketing page with Next's `data-scroll-behavior` guard. Soon items use the maintainer's four illustrations (tokenised inline SVG) plus an in-house Mobile app one; copy review applied two accuracy fixes. Verifier PASS: 334 unit tests, 111 E2E incl. 3 authed.

> let's update the logo to this, the S sits in an orange square so it reads as an app icon, not a letter.

Logo: the S now sits in a coral rounded tile with a sand glyph and dark dot; wordmark in `ink`; matching SVG favicon. Screenshots retaken.

> I dont like how the right section is, it has an unnecessary horizontal scroll and the user has to scroll down to the bottom to see the top gainers/movers. Can you come up with some variations of this section, use the /prototype skill. One option can be the top gainers can be to the top of the chart, and the top of the stock details section aligns with the start of the list to its left
> let's go with C but I dont want that right section to have it's own scrollbar, i want it to scroll with the whole body as i scroll. Only the left section should be fixed. It's okay if the whole page is scrollable

Prototype on branch `proto/pane-layout` (4815b40): four right-pane layouts. Verdict: C (movers as a vertical sidebar beside the detail, indices under it) with the page scrolling and only the left list pinned (#40). Review caught the footer pushing the pinned list under the app bar at the end of the page; the pinned section is now sized to stay put at every scroll position.


> (screenshot) the yellow color doesnt work well with clerk's account settings pane

Clerk also used the yellow primary for text, so the account panel's active item and links were unreadable on its light grey. Clerk's primary colour is now `ink`; its primary button is styled directly as our yellow button (#41).

> (screenshot) i want to avoid this outline highlight when i click on the chart

Recharts focused an internal layer on click, and the browser drew its outline around the plot. That layer is not keyboard-reachable and the chart is a labelled image, so the outline is now removed; keyboard focus rings elsewhere are unchanged (#42).

> claude's comment makes sense here let's fix it: https://github.com/samahannan/sarwatch/pull/42

The automated review pointed out that the sticky app bar could hide a focused control (WCAG 2.4.11). App pages now pad scrolling by the app bar's height, so focus always lands in view; the marketing page is unchanged (#44).

## 2026-12-21 — Final review

> [Final review, sections D (feed and deployment), E (rendering and resilience) and F (frontend quality), with three items marked "Ask me"]
> D1: amend adr-0003, keep the sign in button and when the user tries to sign in we show a message that asks them to add the keys
> F9: Keep light by default
> F10: Drop Indices, keep the rest

Split into three tickets: #45 feed limits, #46 market list without the feed plus optional Clerk keys, #47 frontend quality.

> TRUST_PROXY set on Railway, merged #48
> I ended up merging, fix them in a separate PR

#45 shipped as #48 (candle cap, rate limits, connection and subscription caps, frame size, proxy-aware client IP), its review fixes as #49. Checked against production after deploy: Vercel origin upgrades, other origins get 403, oversized candle ranges get 400.

#46 shipped as #50: the 100 Symbols live in `packages/protocol`, so `/` and the stock pages are prerendered and no page asks the feed for anything on the server. Without all three of the Clerk and database values the app runs keyless and Sign in explains how to turn it on (ADR-0003 amended). Indices removed. Review fixes: one server-side switch over all three values, CI runs the real sign-in modal, the dialog says to rebuild production builds, and a test fails if a page starts fetching from the feed on the server.

#47 shipped as #51: direction read as "up", "down" or "unchanged" by screen readers, zero change neutral everywhere (supersedes handoff §12), immediate reconnect on `online` and tab focus, offline after 8 attempts with a Retry now button and a slow retry every 60 s, subscriptions kept 5 s with dimmed stale quotes, Period and chart type in the stock page URL, one shared staleness clock. Review found a flaky Retry now test (rewritten on a fake clock) and a detail page that could stay offline for good (banner added there). The route loading skeletons were removed again, reversing E3: the pages no longer wait for data, and the skeleton was what visitors without JavaScript saw.
