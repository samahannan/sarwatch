# @sarwatch/protocol

The Price Feed contract shared by the web app and the feed server: Zod schemas and inferred types for Symbol, Stock, the `GET /stocks` response, client messages (`subscribe`, `unsubscribe`), server messages (`snapshot`, `tick`, `error`, `ping`/`pong`), plus the Period and Candle types used by the history endpoint. `parseClientMessage` and `parseServerMessage` are `safeParse` wrappers.

Rule: this package must stay pure TypeScript with Zod as its only runtime dependency. No React, no DOM, no Node-only APIs, so a future React Native client can reuse it.

## The Market list

`MARKET_STOCKS` is the Market: the Symbol and name of the 100 Stocks, and `findMarketStock(symbol)` looks one up. It is plain data, so the web app imports it to render names with no request to the feed, and the feed imports it and adds its own prices and volatilities (a feed test checks both cover the same Symbols).

## Period config

`PERIOD_CONFIG` maps each Period to a Candle resolution in minutes and a span; `periodRange(period, nowMs)` returns `{from, to, resolution}` (unix ms) for `GET /candles`, used by both the web app and the feed.

| Period | Resolution (min) | Span |
|---|---|---|
| 1D | 5 | from the start of the current Trading Day (00:00 UTC) |
| 1W | 60 | 7 days |
| 1M | 240 | 30 days |
| 1Y | 1440 | 365 days |
| 5Y | 10080 | 5 x 365 days |

`CandlesQuerySchema` takes `resolution` as minutes (canonical) or Finnhub `D`/`W`, and `from`/`to` as unix milliseconds. `CandlesResponseSchema` is `{symbol, resolution, candles}` with Candle `ts` the bucket start in ms.

## Consumers

The feed server validates every client message and builds its responses with these schemas; the web app and `@sarwatch/feed-client` validate everything they receive. The package ships TypeScript source (no build step): Next transpiles it (`transpilePackages`), and the feed bundles it with tsup.
