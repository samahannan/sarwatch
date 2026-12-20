#!/usr/bin/env bash
# Shared helpers for agentic-workflow hooks. Source this; do not run it.
# Requires jq (for parsing hook input and package.json).

# Package manager, from the lockfile present in the project root.
pm() {
  if   [ -f pnpm-lock.yaml ]; then echo pnpm
  elif [ -f yarn.lock ];      then echo yarn
  elif [ -f bun.lockb ] || [ -f bun.lock ]; then echo bun
  else echo npm; fi
}

# True when package.json defines the named script.
has_script() {
  [ -f package.json ] && jq -e --arg n "$1" '.scripts[$n] // empty' package.json >/dev/null 2>&1
}

# Run a package.json script, forwarding extra args the way each PM expects.
run_script() {
  local name=$1; shift
  case "$(pm)" in
    npm)  npm run --silent "$name" -- "$@" ;;
    yarn) yarn --silent run "$name" "$@" ;;
    bun)  bun run --silent "$name" "$@" ;;
    *)    pnpm --silent run "$name" "$@" ;;
  esac
}

# Default branch: origin/HEAD if known, else main/master if present on origin, else main.
default_branch() {
  local ref
  ref=$(git symbolic-ref --short refs/remotes/origin/HEAD 2>/dev/null) && { echo "${ref#origin/}"; return; }
  git show-ref --verify --quiet refs/remotes/origin/main   && { echo main;   return; }
  git show-ref --verify --quiet refs/remotes/origin/master && { echo master; return; }
  echo main
}
