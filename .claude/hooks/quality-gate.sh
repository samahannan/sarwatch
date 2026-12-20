#!/usr/bin/env bash
# Stop / SubagentStop: Claude (or a subagent) cannot finish while the project's `check` script fails.
# Only runs when something other than docs / agent config differs from the default branch
# (working tree or branch commits), so plain chat turns on a clean checkout stay instant.
input=$(cat)
# Already blocked once this turn: let it stop rather than loop forever.
[ "$(echo "$input" | jq -r '.stop_hook_active // false')" = "true" ] && exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 0
. "$(dirname "$0")/lib.sh"
has_script check || exit 0

main=$(default_branch)
changed=$( { git status --porcelain | cut -c4- | sed 's/.* -> //'; git diff --name-only "origin/$main...HEAD" 2>/dev/null; } \
  | grep -Ev '(^|/)\.claude/|^docs/|^\.github/|^\.githooks/|\.md$|^$' )
[ -z "$changed" ] && exit 0

if ! out=$(run_script check 2>&1); then
  { echo "Quality gate: the project's \`check\` script fails. Fix it before finishing:"; echo "$out" | tail -40; } >&2
  exit 2
fi
exit 0
