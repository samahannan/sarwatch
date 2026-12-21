---
status: accepted
---

# Server-rendered shell, client-only prices

Next.js server components render layout, navigation and static Stock metadata (Symbol, name) from the Market list, a static module in `@sarwatch/protocol` that the feed also imports (see the 2026-12-21 amendment; originally this was fetched from the feed server's `GET /stocks`). Anything that displays a price, change, chart or connection status is a client component that mounts with a fixed-width skeleton and fills in once data arrives. TanStack Query therefore runs only in the browser; there is no server prefetch or `HydrationBoundary`.

We considered the App Router's full pattern (prefetch Candles and a price snapshot on the server, hydrate into the query cache, render real numbers before JavaScript). It gives a richer first paint, but it puts live numbers on both sides of the hydration boundary, and the discipline needed to keep them identical is easy for a team to break. "If it has a price, it is client-rendered" is a rule nobody can misapply.

The first price comes from the Price Feed itself: the server sends a snapshot Tick immediately on `subscribe`. A per-symbol REST quote call was rejected as a request burst on every list load and a second code path for the same number.

## Consequences

- First paint shows names and skeletons, not prices. Skeletons are fixed-width so there is no layout shift.
- The chart has no server-rendered fallback; it is a client component that fetches Candles on mount.

## Amendment 2026-12-21 (static Market list)

The Market's Symbols and names are no longer fetched from the feed on each render. They live in `@sarwatch/protocol` (`MARKET_STOCKS`), imported by the web app and by the feed, which keeps only its prices and volatilities. `/` and `/markets/[symbol]` (via `generateStaticParams`) are prerendered at build with no request to the feed. `/markets` renders per request (`force-dynamic`) so the server HTML already shows the view `?tab=`, `?sort=` and `?symbol=` ask for, with no flash from the default view; it makes no fetch either. A feed outage therefore no longer takes the pages down: names render and prices show their reconnecting state. The rule is unchanged: nothing that has a price is rendered on the server. `GET /stocks` is still served for other clients.
