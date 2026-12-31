#!/bin/sh
set -eu

CODEXCLI_ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
API_TESTS_DIR=${API_TESTS_DIR:-/home/qa/slider/api-tests}
ALLURE_DIR=${API_TESTS_ALLURE_DIR:-/private/tmp/api-tests-unified-gate-allure}
COLLECT_LOG="$ALLURE_DIR/collect-only.log"

if [ ! -d "$API_TESTS_DIR" ]; then
  echo "api-tests не найден: $API_TESTS_DIR" >&2
  exit 1
fi

if [ -x "$API_TESTS_DIR/.venv/bin/python" ]; then
  PYTHON_BIN="$API_TESTS_DIR/.venv/bin/python"
else
  PYTHON_BIN=${PYTHON_BIN:-python3}
fi

cd "$API_TESTS_DIR"
mkdir -p "$ALLURE_DIR"


git diff --check
"$PYTHON_BIN" scripts/build_impact_mapping.py --check
"$PYTHON_BIN" scripts/test_inventory.py --check-docs --codexcli-root "$CODEXCLI_ROOT"
"$PYTHON_BIN" -m pytest tests/test_build_impact_mapping.py tests/test_test_inventory.py \
  -q -p no:cacheprovider --alluredir="$ALLURE_DIR"
if ! "$PYTHON_BIN" -m pytest tests/ --collect-only -q \
  -p no:cacheprovider --alluredir="$ALLURE_DIR" > "$COLLECT_LOG" 2>&1; then
  tail -n 80 "$COLLECT_LOG" >&2
  exit 1
fi
tail -n 1 "$COLLECT_LOG"
