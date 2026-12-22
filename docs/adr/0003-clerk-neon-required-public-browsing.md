---
status: accepted
---

# Clerk + Neon for the Watchlist, required env, public browsing

The Watchlist is the only user-owned data. We considered keeping it device-local (zero setup, no accounts) and a dual mode that falls back to local storage when env vars are absent. We chose a single real setup instead: Clerk for identity, Neon (Postgres) for persistence, both required. Dual mode was rejected because it doubles every watchlist code path and test, Clerk's provider and hooks are not designed to be optional, and it raises a merge-on-sign-in question nobody needs to answer for a demo.

The cost is a `.env.local` on every machine. We keep it to a committed `.env.example` with a handful of values; teammates receive the keys privately rather than creating their own accounts. On Vercel the Clerk and Neon Marketplace integrations inject the variables.

Browsing (stock list, stock detail, live prices) is public. Only starring and the Watchlist require sign-in; the Watchlist is a tab on the list page that shows a sign-in prompt when signed out, so Clerk's middleware protects API routes only. This keeps the demo instant to evaluate, keeps most E2E tests secret-free, and matches how consumer finance apps behave.

## Consequences

- Watchlist is server state (TanStack Query, optimistic star toggle with rollback). Zustand is reserved for client-only UI state.
- Watchlist E2E tests need Clerk testing tokens and database access in CI; they live in a separate project from the public-page tests so the latter run without secrets.

## Amendment 2026-12-21

Two details above changed in practice; the decision itself (Clerk and Neon required, browsing public) did not.

- On Vercel the Clerk and Neon values are pasted into the project settings by hand. The Marketplace integrations are not used.
- Locally there is a single `.env` at the repo root, read by both apps, rather than a `.env.local` per app.

## Amendment 2026-12-21 (optional keys)

The decision above stands: Clerk and Neon are the one real setup for the Watchlist, with no device-local fallback. What changes is that the app no longer refuses to start without them. A teammate can clone the repo, run `pnpm dev` with no `.env` and browse everything; only sign-in and the Watchlist are unavailable.

- Sign-in is on only when the app is fully configured: `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` and `DATABASE_URL` are all present (empty counts as absent). One function, `isAuthConfigured`, decides; the root layout (a server component) calls it and passes only the boolean to the browser, so no secret reaches the client.
- When it is false the root layout mounts no `ClerkProvider`. The app bar still shows **Sign in**; it, a star click and the Watchlist tab's Sign in each open a dialog, "Add the API keys to enable sign-in", that names the three variables and links to the README. Components read auth through one hook (`useAppAuth`), so none of them call Clerk's hooks directly.
- When it is false, `proxy.ts` does not call `clerkMiddleware`, and the Watchlist Route Handlers answer `503 {"code":"auth_not_configured"}` before they reach `auth()` (so a missing `DATABASE_URL` is a 503, not a 500).
- The decision is baked into statically rendered pages at build time, so the Turborepo build hashes the root `.env` and these variables.
- With the keys present nothing changes.
- This is not the rejected dual mode: there is still one Watchlist code path (server state in Neon). Without the keys it is simply unavailable, so there is no local storage and no merge-on-sign-in question.
- The `public-no-auth` Playwright project starts its own web server with the Clerk and database variables empty and asserts all of the above.

The decision is read where each route is rendered: prerendered pages (`/` and the stock pages) take it at build time, while `/markets`, the Clerk proxy and the Watchlist API read it per request. The build and runtime environments must therefore hold the same three values. Vercel guarantees that; a local production build that gains keys must be rebuilt, not just restarted, which is what the dialog says.
