# @sarwatch/feed

The Price Feed server: a plain Node + TypeScript process (no framework; `ws` for WebSockets on the same port as HTTP), deployed to Railway. It serves the Market over HTTP and simulated Ticks over WebSocket. Run it with `pnpm dev` from the repo root.

## Environment

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `4000` | Port for HTTP and WebSocket |
| `FEED_SIMULATION_SEED` | `sarwatch` | Seed of the price simulation; same seed gives the same prices |
| `ALLOWED_ORIGINS` | empty | Comma-separated browser origins allowed in addition to localhost, used for CORS and the WebSocket upgrade Origin check |

## HTTP

- `GET /health` returns `{"ok":true}`.
- `GET /stocks` returns `{"stocks":[{"symbol":"AAPL","name":"Apple Inc."}, ...]}`, the whole Market (the data lives in `src/market-data.ts`).

## WebSocket protocol

Connect to `ws://localhost:4000`. Every message is a JSON object with a `type`. The schemas live in `@sarwatch/protocol`.

Client to server:

```json
{ "type": "subscribe", "symbol": "AAPL" }
{ "type": "unsubscribe", "symbol": "AAPL" }
{ "type": "pong" }
```

Server to client:

```json
{ "type": "snapshot", "symbol": "AAPL", "price": 228.41, "ts": 1781524800000, "open": 227.9, "high": 229.1, "low": 227.2, "prevClose": 227.9 }
{ "type": "tick", "symbol": "AAPL", "price": 228.44, "ts": 1781524801234 }
{ "type": "error", "code": "unknown_symbol", "message": "Unknown symbol ZZZZ", "symbol": "ZZZZ" }
{ "type": "error", "code": "invalid_message", "message": "Message is not valid JSON" }
{ "type": "ping" }
```

`subscribe` is answered immediately with a `snapshot` (current price, Trading Day open/high/low and Previous Close), followed by `tick` messages until `unsubscribe`. Each Symbol has one shared scheduler, so everyone subscribed to a Symbol receives the same Ticks. Ticks arrive at random intervals averaging about one second, with occasional bursts of three to five. Unknown Symbols and malformed messages produce an `error` and leave the socket open. The server sends `{"type":"ping"}` (and a protocol-level ping) every 10 s; any reply (`{"type":"pong"}`, a pong frame, or any message) counts, and a connection that misses two is terminated.

## Simulation model

`priceAt(seed, symbol, tMs)` in `src/simulation.ts` is a pure function with no state and no wall-clock reads. Each Symbol's log price is a sum of 23 octaves of seeded noise: octave k draws a Gaussian from a hash of (seed, Symbol, k, lattice index) at every 2^k seconds and interpolates smoothly between lattice points, with amplitude proportional to the square root of the period (random-walk scaling) times the Symbol's volatility. A small per-Symbol annual drift is added, the result is scaled by the Symbol's base price, and rounded to cents. Because any instant can be evaluated directly, two servers with the same seed agree to the cent, and history (ticket #11) comes from the same function. A Trading Day starts at 00:00 UTC; Previous Close (and day open) is the price at that boundary; day high and low are taken over one-minute samples since then plus the current price.

## Tests

`pnpm --filter @sarwatch/feed test` runs the simulation unit tests and integration tests against an in-process server (real `ws` client and `fetch`).
