#!/usr/bin/env bash
# Create the triage labels the workflow uses. Idempotent. Run inside a clone with a GitHub remote and `gh auth login` done.
set -e
gh label create needs-triage     --color e99695 --description "Maintainer needs to evaluate this issue" --force
gh label create needs-info       --color fbca04 --description "Waiting on reporter for more information" --force
gh label create ready-for-agent  --color 0e8a16 --description "Fully specified, ready for an AFK agent" --force
gh label create ready-for-human  --color 1d76db --description "Requires human implementation" --force
gh label create wontfix          --color ffffff --description "This will not be worked on" --force
echo "labels ready"
