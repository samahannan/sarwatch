# End-to-end tests

Playwright specs, grouped by project:

| Folder | Project | Needs |
|---|---|---|
| `public/` | `public`, `public-mobile` | nothing; the specs that open Clerk's modal skip unless the Clerk keys and `DATABASE_URL` are set |
| `public-no-auth/` | `public-no-auth` | nothing; its web server always starts without Clerk or database keys |
| `authed/` | `authed` | the Clerk keys, `DATABASE_URL` and a Clerk test user ([setup](authed/README.md)) |

One-time browser install: `pnpm e2e:install`. Run everything with `pnpm e2e`, or one project with `pnpm e2e --project=public`.

## Servers and ports

Playwright boots its own feed (port 4100, seed `e2e-fixed`, development mode so localhost origins are allowed) and two web servers: port 3100 reads the Clerk and database values from the root `.env` or the environment (in CI all three values are passed from repository secrets, so the Clerk-modal specs run; on pull requests from forks the secrets are empty and those specs skip), and port 3110 (`public-no-auth`) is started with those variables empty and builds into its own `.next-no-auth` directory. It is started only when that project is selected or no project is. Set `E2E_FEED_PORT` and `E2E_WEB_PORT` to move them all (see `ports.ts`), e.g. to run beside another suite; the no-auth server follows at the web port + 10.
