# AI setup

Everything Claude Code needs to work on this repo, committed with the project. `CLAUDE.md` at the root is the entry point the model reads; this directory holds the agents, hooks and skill it refers to. The prompts that drive the project are logged in `PROMPT.md` at the root.

## What is here

| Path | Role |
|---|---|
| `agents/implementer.md` | Sonnet. Implements one `ready-for-agent` GitHub ticket test-first on the current branch and commits. |
| `agents/reviewer.md` | Opus. Reviews the branch diff against the ticket and spec. Read-only. |
| `agents/verifier.md` | Haiku. Runs `check` and `build`, reports PASS or FAIL. Read-only. |
| `skills/grilling`, `skills/grill-with-docs`, `skills/domain-modeling` | Planning: relentless one-question-at-a-time interview that writes `CONTEXT.md` and ADRs as decisions land. |
| `skills/to-spec`, `skills/to-tickets` | Turn the conversation into a spec issue, then into `ready-for-agent` tracer-bullet tickets. |
| `skills/wayfinder` | Plan work too big for one session as a map of decision tickets. |
| `skills/triage` | Move issues through `needs-triage` → `ready-for-agent` etc. and write agent briefs. |
| `skills/research`, `skills/prototype` | Helpers `wayfinder` reaches for: background research notes; throwaway prototypes. |
| `skills/work-tickets/SKILL.md` | `/work-tickets`: orchestrates tickets → implementer → reviewer → verifier → PR. The human merges. |
| `hooks/*.sh` | Quality gates, wired in `settings.json` (below). |
| `settings.json` | Project settings: the hook wiring. |

Model routing in one line: Opus decides, Sonnet builds, Haiku checks.

## Hooks

- **PreToolUse on `git push`** (`guard-git.sh`): denies pushes to the default branch and force-pushes. Changes reach `main` through a PR with green CI. `.githooks/pre-push` does the same for humans.
- **PostToolUse on Edit/Write** (`post-edit.sh`): for a JS/TS source file inside the project, runs `pnpm lint:file <file>` then `pnpm test:related <file>`. Failures are fed straight back to the model to fix now.
- **Stop / SubagentStop** (`quality-gate.sh`): if anything other than docs or agent config differs from `origin/main`, runs `pnpm check`. Neither the main session nor a subagent can finish while it fails.

The scripts only call `package.json` scripts named `check`, `lint:file` and `test:related`, and need `jq` and `git`. They detect the package manager from the lockfile.

## Where the planning skills come from

`/grill-with-docs`, `/wayfinder`, `/to-spec`, `/to-tickets` and `/triage` are the planning stage and run in the main session. They are vendored in `skills/` from [mattpocock/skills](https://github.com/mattpocock/skills) (MIT — see `skills/THIRD-PARTY-NOTICES.md`), with their tracker lookups pointed at `docs/agents/`. Nothing has to be installed on your machine. Their output is what lives in `CONTEXT.md`, `docs/adr/`, the spec issue and the ticket issues.

## Provenance

The agents, hooks and `work-tickets` skill were developed as a reusable Claude Code plugin (`agentic-workflow`, from the `samahannan-plugins` marketplace) and are vendored here verbatim so the repo is self-contained: clone it and Claude Code picks everything up. On the maintainer's machine, which still has the plugin installed, a git-ignored `.claude/settings.local.json` turns the marketplace copy off for this project so the hooks do not run twice; a fresh clone needs nothing.
