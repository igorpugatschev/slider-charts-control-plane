const test = require("node:test");
const assert = require("node:assert/strict");
const { createReport, hasFailures, renderReport } = require("../../codex-hooks/lib/report");

test("renderReport печатает PASS WARN FAIL строки", () => {
  const report = createReport("pre-task");
  report.pass("context", "Обязательные context files найдены");
  report.warn("docs", "Команда требует документации");
  report.fail("secrets", "В staged files найден запрещенный секретный путь");

  assert.equal(hasFailures(report), true);

  const text = renderReport(report);
  assert.match(text, /Codex Hook phase: pre-task/);
  assert.match(text, /PASS context/);
  assert.match(text, /WARN docs/);
  assert.match(text, /FAIL secrets/);
});

test("hasFailures возвращает false без FAIL", () => {
  const report = createReport("post-task");
  report.pass("summary", "Проверки выполнены");

  assert.equal(hasFailures(report), false);
});
