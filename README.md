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
