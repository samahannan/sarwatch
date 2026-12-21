# sarwatch

A mini trading app: browse stocks, watch their prices move live, inspect history and star favourites, built as a pnpm + Turborepo monorepo (Next.js web app and a Node price-feed server).

## Working on this repo with Claude Code

The whole AI workflow is committed here and works standalone: clone the repo, open it in Claude Code, and the agents, hooks and skills in `.claude/` load automatically. Start with `CLAUDE.md`; `.claude/README.md` explains each piece.

Workflow in one line: `/grill-with-docs` → `/to-spec` → `/to-tickets` → `/work-tickets` → PR → human merges. For work too big for one session, `/wayfinder` first; `/triage` for incoming issues.

### One-time setup

Requirements on your machine: Claude Code, `git`, `jq`, and the GitHub CLI `gh` (logged in).

```sh
git clone https://github.com/samahannan/sarwatch.git && cd sarwatch
git config core.hooksPath .githooks   # blocks direct pushes to main for humans
```

The `prepare` script sets `core.hooksPath` on every `pnpm install`, after which the manual `git config` line above is unnecessary. The hooks call the root `check`, `lint:file <file>` and `test:related <file>` scripts.

GitHub side (already done for this repo, idempotent to re-run):

- `bash scripts/create-labels.sh` creates the triage labels.
- Add `CLAUDE_CODE_OAUTH_TOKEN` as a repository secret (run `/install-github-app` in Claude Code, or create one with `claude setup-token`) so `.github/workflows/claude.yml` and `claude-code-review.yml` work. Delete those two files if you do not want the GitHub integration.

## Environment variables

Copy `.env.example` to `.env` at the repo root; both apps read it. Only the Clerk keys (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`) and the Neon `DATABASE_URL` are empty and must be filled in; run `pnpm db:migrate` once to create the Watchlist table. Everything else has a working default. The full README is a later ticket.

## End-to-end tests

Playwright runs from the repo root and boots its own servers: the feed on port 4100 (seed `e2e-fixed`) and `next dev` on port 3100, with fixed ports and feed URLs. Existing servers are reused outside CI.

```sh
pnpm e2e:install   # once: Chromium and its system dependencies
pnpm e2e           # runs every project headless; report in playwright-report/
```

Clerk keys: the web server needs `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` to boot, from the root `.env` or the environment (the public projects never call `/api`, so they need no secret key or database). The `authed` project additionally needs `CLERK_SECRET_KEY`, `DATABASE_URL` and a Clerk test user (`E2E_CLERK_USER_EMAIL`, `E2E_CLERK_USER_PASSWORD`); without them it is skipped with a message. Setup is in [`e2e/authed/README.md`](e2e/authed/README.md).

Projects: `public` (desktop Chrome) and `public-mobile` (390px wide) run `e2e/public/*.spec.ts`; `authed` runs `e2e/authed/*.spec.ts` signed in as the test user. `pnpm check` does not run E2E; CI runs the public projects in the `e2e` job and `authed` in its own `e2e-authed` job.
