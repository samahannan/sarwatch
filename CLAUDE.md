# sarwatch

A mini trading app with simulated live stock prices. TypeScript pnpm + Turborepo monorepo (Next.js App Router, Tailwind v4, shadcn/ui, a Node feed server bundled with tsup, Vitest, Biome, Node 22). Any pnpm from 9 to 12 works; the version is not pinned on purpose (ADR-0002).

## Agentic workflow

Plan → spec → tickets → implement → review → PR. Planning skills (`/grill-with-docs`, `/wayfinder`, `/to-spec`, `/to-tickets`, `/triage`) run in the main session; `/work-tickets` orchestrates the rest. Everything is vendored in this repo — agents, hooks and all skills live in `.claude/` (see `.claude/README.md`); nothing needs to be installed on the machine beyond Claude Code, `git`, `jq` and `gh`. The prompt log is `PROMPT.md`.

| Stage | Who | Model |
|---|---|---|
| Plan | main session | Opus |
| Implement one ticket | `implementer` agent | Sonnet |
| Verify (lint/types/tests/build) | `verifier` agent | Haiku |
| Review branch vs spec | `reviewer` agent | Opus |

Rule of thumb: Opus decides, Sonnet builds, Haiku checks. The human merges.

### Scripts the hooks rely on

- `check` — lint + typecheck + tests. **Must pass before any commit**; the Stop hook enforces it.
- `lint:file <file>` — lint one file (run after every edit).
- `test:related <file>` — run the tests related to one file (run after every edit).

### Guardrails

- Never push to the default branch. Work on a branch, open a PR, let CI pass. A hook denies pushes to the default branch and force-pushes; `.githooks/pre-push` does the same for humans.
- Issues and specs live in GitHub Issues (`gh`). See `docs/agents/issue-tracker.md` and `docs/agents/triage-labels.md`.
- Domain docs: `CONTEXT.md` + `docs/adr/`. See `docs/agents/domain.md`.
- CI (`.github/workflows/`): `ci.yml` runs `check` + `build`; `claude-code-review.yml` has Opus review every PR using the `reviewer` criteria; `claude.yml` lets `@claude` act on issue/PR comments. Squash-merge only, when CI is green.
