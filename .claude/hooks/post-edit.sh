#!/usr/bin/env bash
# PostToolUse (Edit|Write): lint the edited source file and run the tests related to it.
# Uses the project's `lint:file` and `test:related` scripts (each receives the file path).
# A missing script skips that step. Exit 2 feeds the failure back to Claude to fix now.
input=$(cat)
f=$(echo "$input" | jq -r '.tool_input.file_path // .tool_response.filePath // empty')
[ -n "$f" ] && [ -f "$f" ] || exit 0
case "$f" in
  "$CLAUDE_PROJECT_DIR"/*) ;;
  *) exit 0 ;;
esac
case "$f" in
  */node_modules/*|*/dist/*|*/build/*|*/.claude/*) exit 0 ;;
esac
case "$f" in
  *.ts|*.tsx|*.mts|*.cts|*.js|*.jsx|*.mjs|*.cjs) ;;
  *) exit 0 ;;
esac
cd "$CLAUDE_PROJECT_DIR" || exit 0
. "$(dirname "$0")/lib.sh"
rel=${f#"$CLAUDE_PROJECT_DIR"/}

if has_script lint:file; then
  if ! out=$(run_script lint:file "$rel" 2>&1); then
    { echo "Lint failed for $rel:"; echo "$out" | tail -30; } >&2
    exit 2
  fi
fi
if has_script test:related; then
  if ! out=$(run_script test:related "$rel" 2>&1); then
    { echo "Tests related to $rel failed:"; echo "$out" | tail -40; } >&2
    exit 2
  fi
fi
exit 0
