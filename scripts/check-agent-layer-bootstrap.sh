#!/bin/sh
set -eu

cd "$(dirname "$0")/.."

DRY_RUN=false
if [ "${1:-}" = "--dry-run" ]; then
  DRY_RUN=true
fi

check_path() {
  if [ ! -e "$1" ]; then
    echo "FAIL: missing $1" >&2
    exit 1
  fi
  echo "OK: $1"
}

check_path "AGENTS.md"
check_path ".context-artifacts.json"
check_path ".agents/skills"
check_path "agents/slider-ai-qa/codex/README.md"
check_path "agents/slider-ai-qa/codex/skills"
check_path "agents/slider-ai-qa/codex/prompts"
check_path "agents/slider-ai-qa/codex/roles"
check_path "docs/slider-ai/api-tests/mcp-allowlist-policy.md"
check_path "docs/slider-ai/api-tests/qa/agent-evidence-contract.md"
check_path "docs/slider-ai/api-tests/qa/agent-layer-bootstrap.md"
check_path "scripts/check-codex-skills.js"
check_path "scripts/check-agent-prompt-regression.js"

node scripts/check-codex-skills.js
node scripts/check-agent-prompt-regression.js

if [ "$DRY_RUN" = true ]; then
  echo "DRY-RUN: bootstrap structure is ready; no changes applied."
else
  echo "Bootstrap structure is ready."
fi
