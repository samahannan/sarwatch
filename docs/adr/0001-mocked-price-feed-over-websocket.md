---
status: accepted
---

# Mocked market data, served over a real WebSocket

sarwatch is a demo that must clone and run with zero setup, and must show prices moving at any hour. Free market-data providers need API keys (a `.env` to share), rate-limit, and go quiet when markets are closed. We therefore generate prices ourselves in a small standalone feed server, but expose them over a WebSocket whose protocol is modelled on a real provider (Finnhub: `subscribe`/`unsubscribe` per symbol, server pushes trade messages). The web app consumes it through a `PriceFeed` boundary so swapping in a real provider later is a URL and parser change, not a rewrite.

## Considered options

- **Free third-party provider (Finnhub, Twelve Data, Alpaca)** — rejected: API key setup for every clone, dead demo outside trading hours, free-tier limits.
- **Server-Sent Events from a Next.js route handler** — would keep everything on Vercel, but is not a socket and makes subscribe/unsubscribe a reconnect. Kept as the documented fallback if the second deployable ever becomes a burden.
- **In-browser simulation only** — simplest, but no network boundary, so nothing about it resembles a real integration.

## Consequences

- Vercel cannot host long-lived sockets, so the feed server is a second deployable (Railway). Locally both start from one command and the web app defaults to `ws://localhost`, so the feed itself needs no configuration (Clerk and Neon still need `.env.local`; see ADR-0003).
- UI components subscribe only to the symbols currently on screen and unsubscribe on unmount, as real feeds are consumed.
- The same server exposes an HTTP candles endpoint (also Finnhub-shaped) generated from the same simulation, so chart history and the live price never disagree.

## Amendment 2026-12-21

The local file mentioned under Consequences is a single `.env` at the repo root (read by both apps), not `.env.local`; see the amendment to ADR-0003.

## Amendment 2026-12-21: what "on screen" means

The Consequences line above, that components subscribe only to the Symbols on screen, holds for the market list (virtualised, so only the visible rows plus a small overscan) and the detail pages. It is not true on `/markets`: the Top movers row and the Top gainers / Top losers sorts rank the whole Market on the client, so that page subscribes every Symbol (the list's 100 Stocks) while it is mounted. That is acceptable at this size, but it sits exactly at the feed's limit of 100 subscriptions per connection, so adding a 101st Stock requires server-side movers or a higher limit. It is not re-architected here. The scaling step is server-side movers: the feed ranks Symbols by Change and pushes only the top few, so the client subscribes to what it shows.

Separately, a Symbol stays subscribed for 5 seconds after its last component leaves, and its last quote is kept in the store marked stale rather than deleted. A row that scrolls out of the virtualised list and back then shows its last price dimmed instead of unsubscribing, resubscribing and flashing a skeleton.
