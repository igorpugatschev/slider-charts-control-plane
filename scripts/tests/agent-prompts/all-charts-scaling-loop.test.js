const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const repoRoot = path.resolve(__dirname, "..", "..", "..");
const launcher = fs.readFileSync(
  path.join(
    repoRoot,
    "agents/slider-diagram-autotests/prompts/run-all-charts-scaling-goal.md",
  ),
  "utf8",
);

test("launcher масштабирует все пользовательские диаграммы непрерывным loop", () => {
  const required = [
    "full-r7-charts-source-derived-scaling",
    "continuous-goal-loop",
    "all-20-user-chart-types",
    "chart-test-scaling-plan.md",
    "chart-capability-reuse-matrix.md",
    "ALL_R7_CHARTS_SOURCE_DERIVED_READY_100",
    "AUTO_COMMIT_PUSH_EACH_CYCLE",
    "CHECKPOINT_EACH_CYCLE_TERMINAL_ONLY_FINAL",
    "TERMINAL_ONLY",
    "EXPECTED_FAILURE",
    "ORACLE_REQUIRED",
    "TESTABILITY_GAP",
  ];

  for (const token of required) {
    assert.match(launcher, new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }

  assert.match(launcher, /этапов 0–3/);
  assert.match(launcher, /100% гистограммы с накоплением/);
  assert.match(launcher, /не является паузой/);
  assert.doesNotMatch(launcher, /STACKED_BAR_SOURCE_DERIVED_READY_100/);
});
