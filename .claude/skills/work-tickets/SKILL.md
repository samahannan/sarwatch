---
name: work-tickets
description: Work through ready-for-agent GitHub tickets with model-routed subagents — Sonnet implements, Haiku verifies, Opus reviews — then open a PR.
disable-model-invocation: true
---

Orchestrate implementation of tickets labelled `ready-for-agent`. You (the main session) coordinate; subagents do the work.

Argument: a spec issue number, or specific ticket numbers. If none given, list open `ready-for-agent` issues and ask which to work.

## Process

1. **Pick the frontier.** List the tickets and their blockers (see `docs/agents/issue-tracker.md`). Work only unblocked tickets, in dependency order.
2. **Branch.** From an up-to-date default branch, create `feat/<short-slug>` (one branch per spec).
3. **For each ticket**, sequentially: spawn the `implementer` agent with the issue number. Hooks enforce quality while it works (lint + related tests after every edit; `check` gate when it stops), so no separate verify step is needed per ticket. If it reports it could not get checks green, stop and report to the user.
4. **Review.** Spawn the `reviewer` agent once on the whole branch. Fix any real findings via the implementer (max 2 rounds).
5. **Verify.** Spawn the `verifier` agent once (`check` + `build` on the final branch). On FAIL, send it back to the implementer once, then stop and report.
6. **Ship.** Push the branch and open a PR with `gh pr create`: summary, `Closes #<n>` for each ticket, and the verifier/reviewer outcome. Then watch CI with `gh pr checks --watch` and report the result.

Never push to the default branch and never merge the PR — the user merges.
