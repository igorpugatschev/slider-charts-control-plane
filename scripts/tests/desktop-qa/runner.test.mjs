import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { prepare, summarize } from '../../desktop-qa/run-tests.mjs';

test('Запуск ограничен выбранными GUI-тестами и одним исполнителем', () => {
  const root = mkdtempSync(path.join(os.tmpdir(),'desktop-runner-'));
  try {
    mkdirSync(path.join(root,'node_modules/@playwright/test'),{recursive:true});
    mkdirSync(path.join(root,'tests/r7-desktop'),{recursive:true});
    writeFileSync(path.join(root,'node_modules/@playwright/test/cli.js'),'');
    writeFileSync(path.join(root,'tests/r7-desktop/example.spec.ts'),'');
    const plan = {task_id:'example', framework:root, tests:['tests/r7-desktop/example.spec.ts']};
    const prepared = prepare(plan,true);
    assert.ok(prepared.args.includes('--workers=1'));
    assert.ok(prepared.args.includes('--retries=0'));
    assert.ok(prepared.args.includes('--list'));
    for (const tests of [[], ['../secret'], ['--workers=8'], ['tests/unit/example.spec.ts']]) {
      assert.throws(()=>prepare({...plan,tests}));
    }
    assert.throws(()=>prepare({...plan,task_id:'../outside'}));
  } finally { rmSync(root,{recursive:true,force:true}); }
});

test('Ожидаемое падение и пропуск не превращаются в успешную проверку', () => {
  const report = {suites:[{specs:[{tests:[
    {status:'expected',expectedStatus:'passed'},
    {status:'expected',expectedStatus:'failed'},
    {status:'unexpected',expectedStatus:'failed'},
    {status:'skipped',expectedStatus:'skipped'}
  ]}]}]};
  assert.deepEqual(summarize(report),{passed:1,failed:1,expected_failure:1,skipped:1,total:4});
});
