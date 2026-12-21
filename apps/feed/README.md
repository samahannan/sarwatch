# @sarwatch/feed

The Price Feed server: a plain Node + TypeScript process (no framework; `ws` for WebSockets on the same port as HTTP), deployed to Railway. It serves the Market and Candles over HTTP and simulated Ticks over WebSocket. Run it with `pnpm dev` from the repo root (`tsx watch`, port 4000).

## Scripts

| Script | What it does |
|---|---|
| `pnpm dev` | `tsx watch src/main.ts`, reading the root `.env`; `NODE_ENV` is unset, i.e. development |
| `pnpm build` | `tsup` bundles `src/main.ts` into `dist/main.js` (ESM, Node 22). `@sarwatch/protocol` ships TypeScript source, so it is bundled in; `ws` stays an installed runtime dependency |
| `pnpm start` | `NODE_ENV=production node dist/main.js` (build first); this is what Railway runs, so production mode comes from the script |
| `pnpm typecheck`, `pnpm test` | `tsc --noEmit`, Vitest |

`tsx` is a dev dependency only: it serves `pnpm dev` and the Playwright run, never production.

## Environment

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `4000` | Port for HTTP and WebSocket |
| `FEED_SIMULATION_SEED` | `sarwatch` | Seed of the price simulation; same seed gives the same prices |
| `ALLOWED_ORIGINS` | empty | Comma-separated browser origins allowed (plus localhost in development), used for CORS and the WebSocket upgrade Origin check. See below |
| `NODE_ENV` | unset | `production` rejects localhost origins; anything else (development, Playwright, tests) allows them. `pnpm start` sets `production` |
| `TRUST_PROXY` | unset | `1` takes the client IP from the `X-Real-IP` header, which Railway's proxy sets (see Railway's public networking specs), falling back to the socket address when it is absent. Set it on Railway; leave it off when the feed is directly exposed, where the header is spoofable |
| `FEED_RATE_LIMIT_DISABLED`, `FEED_CONNECTIONS_PER_IP` | unset | Overrides for tests: `1` switches off both HTTP rate limits (general and `/candles`); a number replaces the per-IP WebSocket connection limit. Playwright sets both for its own feed, since its parallel workers share one IP. Leave them unset in production |

### Allowed origins

Localhost origins (`localhost`, `127.0.0.1`, `[::1]`, any port) are allowed only when `NODE_ENV` is not `production`. Requests with **no** `Origin` header (curl, scripts, server-side fetches) are always served. The Origin check limits what other sites' pages can do in a visitor's browser (CORS and the WebSocket upgrade); it is not access control, and it does not stop scraping.

Entries are `scheme://host[:port]`. Exact entries match exactly. An entry may contain `*`, which matches one or more of `[a-z0-9-]` inside one host label (never a dot), anchored, with the scheme required to match: `https://sarwatch-*-myteam.vercel.app` matches `https://sarwatch-git-feat-x-myteam.vercel.app`, not `https://sarwatch-a.b-myteam.vercel.app` or `http://...`. Everything else in an entry is matched literally, and matching is case-insensitive (entries are lowercased when loaded). Entries that are not origins, or whose last two host labels contain `*` (`https://*.com`), are dropped. Production value: `ALLOWED_ORIGINS=https://sarwatch.vercel.app,https://sarwatch-*-samahannans-projects.vercel.app` (`samahannans-projects` is the team slug Vercel appends to this project's preview URLs). Avoid the broader `https://sarwatch-*.vercel.app`: anyone can create a Vercel project named `sarwatch-x`, and its URL would match.

At startup the feed logs `allowed origins: ...`. A WebSocket upgrade from a disallowed origin gets a 403 and one `rejected WebSocket upgrade from origin ...` warning per origin, so a wrong value shows up in the logs.

## HTTP

- `GET /health` returns `{"ok":true}`.
- `GET /stocks` returns `{"stocks":[{"symbol":"AAPL","name":"Apple Inc."}, ...]}`, the whole Market. Symbols and names come from the shared list in `@sarwatch/protocol` (`MARKET_STOCKS`), which the web app renders without calling this endpoint; base prices and volatilities are this server's own data in `src/market-data.ts`, and a test checks the two cover the same Symbols.

- `GET /candles?symbol=AAPL&resolution=5&from=<ms>&to=<ms>` returns Candles aggregated from the price model.
  - `symbol`: a Market Symbol (404 `{"code":"unknown_symbol"}` otherwise).
  - `resolution`: minutes, canonical values `5`, `60`, `240`, `1440`, `10080`. The Finnhub codes `D` (1440) and `W` (10080) are accepted too. The response always reports minutes.
  - `from`, `to`: unix **milliseconds** (like Tick `ts`; not Finnhub's seconds), `from <= to`. `to` is clamped to the server clock. Use `periodRange(period, now)` from `@sarwatch/protocol` to build the range for a Period (1D starts at the Trading Day start).
  - Invalid or missing params give 400 `{"code":"invalid_query","error":...}`; a range of more than 400 Candles (1D is 288 five-minute Candles, 1Y is 365 daily ones) gives 400 `{"code":"too_many_candles"}`.
  - Buckets sit on the resolution grid (multiples of the resolution since the epoch, so daily Candles start at 00:00 UTC; weekly Candles are shifted so weeks start on Monday 00:00 UTC). `ts` is the bucket start. A Candle's `open` is the price at its start, which equals the previous Candle's `close`; the first 1D Candle opens at the Previous Close; the current partial bucket closes at the live price. High and low come from interior samples (every minute for 5-minute Candles, otherwise 12 evenly spaced points; hourly Candles share the memoised 5-minute samples with `dayStats`). Because 1D Candle wicks sample at one minute while the Today block's High and Low sample every five minutes, a wick can slightly exceed the Today High/Low.
  - Cached with `Cache-Control: public, max-age=N`: 15 s (5 min), 60 s (1 h), 120 s (4 h), 300 s (1 d, 1 w). CORS matches `/stocks`.

```json
{ "symbol": "AAPL", "resolution": 5, "candles": [
  { "ts": 1781481600000, "open": 227.9, "high": 228.3, "low": 227.7, "close": 228.1 } ] }
```

Measured warm on one Symbol: 5Y weekly ~22 ms (262 Candles), 1D 5-minute ~10 ms (288), 1Y daily ~30 ms.

## Limits

All limits are per client IP (see `TRUST_PROXY`) unless noted. IPv6 clients are keyed by their /64 prefix; IPv4 (and IPv4-mapped) addresses as is.

| Limit | Value | Over the limit |
|---|---|---|
| HTTP requests | token bucket, 20/s sustained, burst 40 | 429 `{"code":"rate_limited"}` with `Retry-After` (seconds); CORS headers are kept |
| `GET /candles` requests | an extra, stricter bucket: 4/s, burst 10 | same 429 |
| `/candles` `from` | no further back than 5 years plus a week (bounds the memoisation key space) | 400 `invalid_query` |
| `/candles` range | 400 Candles | 400 `too_many_candles` |
| WebSocket connections | 10 concurrent per IP | upgrade refused with 429 |
| Subscriptions per socket | 100 (the whole Market) | `error` message, code `too_many_subscriptions`; socket stays open |
| Client messages per socket | 50/s sustained, burst 300 (a reconnect or tab switch can unsubscribe and resubscribe all 100 Symbols at once); an `unsubscribe` that removes a real subscription is not charged, any other (unknown or not-subscribed Symbol) is | socket closed with code 1008 |
| Client frame size | 4 KiB | socket closed with code 1009 |

`/candles` memoises closed buckets in an LRU of 20,000 Candles keyed by (seed, Symbol, resolution, bucket ts); only the open bucket is computed per request. Measured on a dev machine for 400 Candles of one Symbol: about 19 ms cold for 5-minute Candles (30-40 ms for the other resolutions), about 0.3 ms warm. Memory use is bounded by the LRU (the per-day sample cache is separate).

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
{ "type": "error", "code": "too_many_subscriptions", "message": "At most 100 subscriptions per connection", "symbol": "AAPL" }
{ "type": "ping" }
```

`subscribe` is answered immediately with a `snapshot` (current price, Trading Day open/high/low and Previous Close), followed by `tick` messages until `unsubscribe`. Each Symbol has one shared scheduler, so everyone subscribed to a Symbol receives the same Ticks. Ticks arrive at random intervals averaging about one second, with occasional bursts of three to five. Unknown Symbols and malformed messages produce an `error` and leave the socket open. The server sends `{"type":"ping"}` (and a protocol-level ping) every 10 s; any reply (`{"type":"pong"}`, a pong frame, or any message) counts, and a connection that misses two is terminated.

## Simulation model

`priceAt(seed, symbol, tMs)` in `src/simulation.ts` is a pure function with no state and no wall-clock reads. Each Symbol's log price is a sum of 23 octaves of seeded noise: octave k draws a Gaussian from a hash of (seed, Symbol, k, lattice index) at every 2^k seconds and interpolates smoothly between lattice points, with amplitude proportional to the square root of the period (random-walk scaling) times the Symbol's volatility. A small per-Symbol annual drift is added, the result is scaled by the Symbol's base price, and rounded to cents. Because any instant can be evaluated directly, two servers with the same seed agree to the cent, and history (`/candles`) comes from the same function. A Trading Day starts at 00:00 UTC; Previous Close (and day open) is the price at that boundary; day high and low are taken over five-minute samples since then plus the current price.

## Tests

`pnpm --filter @sarwatch/feed test` runs the config (origin matching), simulation unit tests and integration tests against an in-process server (real `ws` client and `fetch`).

## Deployment (Railway)

The service is configured in the Railway dashboard (config-as-code is closed to services that never used it): Root Directory at the repo root, build `pnpm --filter @sarwatch/feed build`, start `pnpm --filter @sarwatch/feed start`, health check `GET /health`, watch paths `/apps/feed/**`, `/packages/protocol/**`, `/pnpm-lock.yaml`. `@sarwatch/protocol` is bundled by tsup, so the runtime needs only `ws`. Variables: `PORT`, `ALLOWED_ORIGINS`, `TRUST_PROXY=1` and optionally `FEED_SIMULATION_SEED`; `NODE_ENV=production` comes from the start script. Full steps: [`docs/deployment.md`](../../docs/deployment.md).
