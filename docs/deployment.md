# Deployment

Two deployables, one feed and one database for everything: the web app on Vercel and the feed server on Railway. Production and every Vercel preview deployment share the same Railway feed and the same Neon database ([ADR-0003](adr/0003-clerk-neon-required-public-browsing.md)).

| | URL |
|---|---|
| Web (Vercel, root directory `apps/web`) | <https://sarwatch.vercel.app>; previews at `https://sarwatch-git-<branch>-samahannans-projects.vercel.app` |
| Feed (Railway) | <https://sarwatchfeed-production.up.railway.app> (`GET /health` returns `{"ok":true}`) |

## The origins rule (read this first)

In development the feed accepts browsers from `localhost` and from origins listed in `ALLOWED_ORIGINS`; in production (`NODE_ENV=production`) only the listed origins, so a page served from a visitor's own machine cannot read the production feed. Anything else gets a 403 on the WebSocket upgrade and no CORS headers: the site then shows "Reconnecting...", skeleton prices and "Couldn't load the 1D chart". Set this on the Railway service:

```
ALLOWED_ORIGINS=https://sarwatch.vercel.app,https://sarwatch-*-samahannans-projects.vercel.app
```

`samahannans-projects` is the team slug Vercel appends to this project's preview URLs (`https://sarwatch-git-main-samahannans-projects.vercel.app`); a different team would use its own slug. The broader `https://sarwatch-*.vercel.app` is discouraged: anyone can create a Vercel project named `sarwatch-x` and its URL would match, which would let their pages read the feed from visitors' browsers. Pinning the team slug limits the wildcard to your own previews.

Entries are comma-separated, scheme included, no path. A `*` matches one or more letters, digits or hyphens within a single host label (never a dot), so `https://sarwatch-*-samahannans-projects.vercel.app` covers preview URLs such as `https://sarwatch-git-feat-x-samahannans-projects.vercel.app` but not `https://sarwatch-a.b-samahannans-projects.vercel.app`, and the scheme must match. Matching is case-insensitive. A pattern whose last two labels contain `*` (such as `https://*.com`) is ignored. At startup the feed logs the list it loaded, and it logs each rejected origin once, so a wrong value is visible in the Railway logs.

The check limits other sites' pages in browsers; it is not access control. Requests with no `Origin` header (curl, scripts) are still served, so the data can be scraped.

## Feed on Railway

The feed bundles to `dist/main.js` with tsup. `@sarwatch/protocol` ships TypeScript source, so tsup bundles it in and the runtime needs only `ws`; `tsx` is a dev dependency used by `pnpm dev` and Playwright, never in production.

The service is configured in the Railway dashboard, not from a config file: Railway's config-as-code is deprecated and closed to services that never used it, and a `railway.json` under `apps/feed` would in any case be read relative to the repo root, where `pnpm run build` means `turbo run build`. The live service is set up as follows.

1. New service from this GitHub repo. Leave Root Directory at the repo root, so the pnpm workspace (lockfile, `packages/protocol`) is part of the build.
2. Settings, Build: build command `pnpm --filter @sarwatch/feed build`. Railpack runs `pnpm install --frozen-lockfile` first on its own.
3. Settings, Deploy: start command `pnpm --filter @sarwatch/feed start`, health check path `/health`.
4. Settings, Build, Watch Paths: `/apps/feed/**`, `/packages/protocol/**` and `/pnpm-lock.yaml`, so web-only changes do not redeploy the feed.
5. Set the variables below, then Networking: generate a public domain.

The feed limits abuse per client IP: HTTP requests are rate limited (20 requests/s, burst 40, then 429 with `Retry-After`; `GET /candles` has a stricter 4 requests/s, burst 10 on top), `GET /candles` is capped at 400 Candles per request and 5 years of lookback, and each IP may hold 10 WebSocket connections, each with at most 100 subscriptions and 50 messages/s (burst 300, real unsubscribes free; beyond that the socket is closed with code 1008). The full list is in [`apps/feed/README.md`](../apps/feed/README.md).

A good deploy log shows the install, tsup's `ESM Build success`, then `node dist/main.js` starting, `feed listening on http://localhost:4000`, the `allowed origins:` line, and `healthcheck succeeded`.

| Variable (Railway) | Value |
|---|---|
| `ALLOWED_ORIGINS` | `https://sarwatch.vercel.app,https://sarwatch-*-samahannans-projects.vercel.app` |
| `PORT` | `4000`. Railway maps the public domain to it |
| `NODE_ENV` | `production`. `pnpm --filter @sarwatch/feed start` already sets it, so the dashboard needs nothing extra; it turns off the localhost origin allowance |
| `TRUST_PROXY` | `1`. Railway's proxy sets the client IP in `X-Real-IP`, which the feed then uses; without this every visitor shares the proxy's IP and one rate-limit bucket and one connection quota |
| `FEED_SIMULATION_SEED` | optional; defaults to `sarwatch`. Same seed, same prices |

## Web on Vercel

1. Import the repo as a Vercel project; Root Directory: `apps/web`; Framework Preset: Next.js (detected). No `vercel.json` is needed.
2. Enable "Include files outside of the Root Directory in the Build Step" so the workspace packages and the root lockfile are available. The repo does not pin an exact pnpm version, so Vercel picks one from the lockfile format; pnpm 9 to 12 all install it. If you override the install command, use `pnpm install --frozen-lockfile`.
3. Production deploys from `main`, and every pull request gets a preview deployment.
4. Paste the variables below into Project Settings, Environment Variables, for Production and Preview. The values are entered by hand; the Clerk and Neon Marketplace integrations are not used.
5. Run `pnpm db:migrate` once against the Neon `DATABASE_URL` from a machine with the repo; the migration is not part of the build.

| Variable (Vercel) | Value | Used by |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `https://sarwatchfeed-production.up.railway.app` | the browser; the WebSocket URL is derived by swapping `https` for `wss` |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | from the Clerk dashboard | browser and server; optional; sign-in needs all three |
| `CLERK_SECRET_KEY` | from the Clerk dashboard | server; optional; sign-in needs all three |
| `DATABASE_URL` | Neon connection string | server; optional; sign-in needs all three |

`NEXT_PUBLIC_*` values are inlined at build time, so redeploy after changing them.
