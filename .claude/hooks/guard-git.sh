#!/usr/bin/env bash
# PreToolUse (Bash): never push to the default branch, never force-push.
# Changes reach the default branch through a PR with green CI.
input=$(cat)
cmd=$(echo "$input" | jq -r '.tool_input.command // empty')
echo "$cmd" | grep -q 'git push' || exit 0

cd "$CLAUDE_PROJECT_DIR" 2>/dev/null || exit 0
. "$(dirname "$0")/lib.sh"
main=$(default_branch)
branch=$(git branch --show-current 2>/dev/null)

deny() {
  jq -n --arg r "$1" '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: $r}}'
  exit 0
}

echo "$cmd" | grep -Eq 'git push.*(--force|-f( |$)|--force-with-lease)' \
  && deny "Force-push is blocked. Make a new commit instead."
echo "$cmd" | grep -Eq "git push.*([ :]|refs/heads/)($main|main|master)( |$)" \
  && deny "Pushing to $main is blocked. Push a feature branch and open a PR."
if [ "$branch" = "$main" ] && echo "$cmd" | grep -Eq 'git push( +(-u|--set-upstream))?( +origin)? *($|;|&&)'; then
  deny "You are on $main; a bare push would update it. Create a feature branch first."
fi
exit 0
