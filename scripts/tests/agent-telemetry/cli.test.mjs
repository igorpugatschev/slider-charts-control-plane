import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, rmSync, existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {runCli} from '../../agent-telemetry/cli.mjs';
import {openTelemetry, alias} from '../../agent-telemetry/telemetry.mjs';

async function fixture(run) {
  const base = new URL('../../../.reports/agent-telemetry/tests/', import.meta.url);
  mkdirSync(base, {recursive: true});
  const root = mkdtempSync(path.join(fileURLToPath(base), 'cli-')), home = path.join(root, 'home');
  try { await run(home); } finally { rmSync(root, {recursive: true, force: true}); }
}

test('status не создаёт home; enable отдельный, disable сохраняет данные', async () => {
  await fixture(async home => {
    assert.equal((await runCli(['status', '--home', home])).enabled, false);
    assert.equal(existsSync(home), false);
    await runCli(['enable', '--home', home]);
    const store = await openTelemetry({home});
    store.record({sessionId: 's', kind: 'tool'}); store.close();
    await runCli(['disable', '--home', home]);
    assert.equal((await runCli(['status', '--home', home])).enabled, false);
    assert.equal((await runCli(['report', '--home', home])).totals.events, 1);
    assert.equal((await runCli(['prune', '--home', home])).dryRun, true);
  });
});

test('bind CLI требует evidence, не перепривязывает сессию; неизвестные flags отвергаются', async () => {
  await fixture(async home => {
    await runCli(['enable', '--home', home]);
    await assert.rejects(runCli(['bind', '--home', home, '--session', 's', '--task', '28554', '--phase', 'analysis']), error => error.code === 'BIND_EVIDENCE_MISSING');
    const args = ['bind', '--home', home, '--session', 's', '--task', '28554', '--phase', 'analysis', '--evidence-ref', 'explicit-user-test'];
    const bound = await runCli(args);
    assert.equal(bound.sessionHash, alias('s'));
    await assert.rejects(runCli(args), error => error.code === 'BIND_ALREADY_DONE');
    await assert.rejects(runCli(['status', '--home', home, '--force']), error => error.code === 'CLI_ARGUMENT_INVALID');
    const result = await runCli(['sync-context', '--home', home, '--memory-home', path.join(home, 'absent')]);
    assert.equal(result.status, 'UNAVAILABLE');
  });
});
