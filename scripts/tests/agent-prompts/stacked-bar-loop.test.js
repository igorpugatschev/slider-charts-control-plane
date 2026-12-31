const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const repoRoot = path.resolve(__dirname, "..", "..", "..");
const canonical = fs.readFileSync(
  path.join(repoRoot, "agents/slider-diagram-autotests/prompts/stacked-bar-source-derived-coverage.md"),
  "utf8",
);
const launcher = fs.readFileSync(
  path.join(repoRoot, "agents/slider-diagram-autotests/prompts/run-stacked-bar-coverage-goal.md"),
  "utf8",
);

test("continuous loop не ставится на паузу после промежуточного checkpoint", () => {
  for (const prompt of [canonical, launcher]) {
    assert.match(prompt, /continuous-goal-loop/);
    assert.match(prompt, /CHECKPOINT_EACH_CYCLE_TERMINAL_ONLY_FINAL/);
    assert.match(prompt, /TERMINAL_ONLY/);
    assert.match(prompt, /Промежуточный checkpoint[\s\S]{0,160}не является паузой|Checkpoint является внутренней границей цикла/);
    assert.match(prompt, /РАБОТА ПО ЦЕЛИ ПОСТАВЛЕНА НА ПАУЗУ\. СЛЕДУЮЩИЙ БЛОК НЕ ЗАПУЩЕН\./);
  }

  assert.doesNotMatch(launcher, /РАБОТА ПОСЛЕ ЭТАПА ПОСТАВЛЕНА НА ПАУЗУ/);
  assert.match(canonical, /Финальный terminal-отчёт сформируй только/);
  assert.match(canonical, /продолжи работу в том же запуске/);
  assert.match(launcher, /не завершает активный turn/);
  assert.match(canonical, /STACKED_BAR_SOURCE_DERIVED_READY_100/);
  assert.match(canonical, /STACKED_BAR_PRIMARY_BLOCKED: internal\|external/);
});
