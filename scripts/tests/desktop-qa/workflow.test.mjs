import test from 'node:test';
import assert from 'node:assert/strict';
import { checkWorkflow } from '../../desktop-qa/check-workflow.mjs';

test('рабочий цикл и инструменты согласованы', () => assert.deepEqual(checkWorkflow(), []));
test('отсутствие обязательной команды обнаруживается', () => {
  const text = 'context-review testing retest source_id sha256 --summary один владелец сеанса Р-7';
  const issues = checkWorkflow(() => text);
  assert.ok(issues.some(issue => issue.includes('run-tests.mjs')));
});
