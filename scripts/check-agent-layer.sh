#!/bin/sh
set -eu

cd "$(dirname "$0")/.."

node scripts/check-codex-skills.js
node scripts/check-agent-prompt-regression.js
git diff --check
python3 -m pytest \
  scripts/tests/test_slider_ai_qa_memory.py \
  scripts/tests/test_qa_harness_config_policy.py \
  scripts/tests/test_agent_prompt_regression.py \
  scripts/tests/test_unified_api_tests_gate.py \
  -q
scripts/check-slider-api-tests.sh
