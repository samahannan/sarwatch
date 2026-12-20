---
status: accepted
---

# Live Ticks live in a Zustand store fed by a pure TypeScript feed client

Two kinds of data reach the browser: request/response data (stock list, Candles, Watchlist) and a continuous stream of Ticks. We keep them in different stores. TanStack Query owns request/response data. Ticks go through `packages/feed-client`, a dependency-free TypeScript module that owns the single WebSocket (connect, reconnect with backoff, resubscribe, ref-counted subscriptions per Symbol, coalescing to one flush per animation frame), into a Zustand store keyed by Symbol. Components read one Symbol through a selector, so a Tick re-renders only the rows that show it.

Writing Ticks into the TanStack Query cache was considered and rejected: the cache is built for request lifecycles, not high-frequency writes, and a tick-per-symbol-per-second across a long list would notify observers through machinery designed for refetches. A React context holding a prices map was rejected because any Tick re-renders every consumer.

## Consequences

- The feed client has no React or DOM dependency, so a React Native client can reuse it unchanged.
- Connection status (connecting, live, reconnecting, offline) is state in the same store and is always shown in the UI; the app never silently displays stale prices.
- Prices swap in place with no flash or animation (a design decision); direction is shown only on the change figure.
- Where Candles (query state) and Ticks (stream state) meet, the chart's last point, is a single dedicated hook.
