# @sarwatch/protocol

The Price Feed contract shared by the web app and the feed server: Zod schemas and inferred types for Symbol, Stock, the `GET /stocks` response, client messages (`subscribe`, `unsubscribe`), server messages (`snapshot`, `tick`, `error`, `ping`/`pong`), plus the Period and Candle types used by the history endpoint. `parseClientMessage` and `parseServerMessage` are `safeParse` wrappers.

Rule: this package must stay pure TypeScript with Zod as its only runtime dependency. No React, no DOM, no Node-only APIs, so a future React Native client can reuse it.
