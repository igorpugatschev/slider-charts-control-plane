import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { createAdmissionController } from '../../shared-checkout/admission.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const prototypeRoot = path.join(root, 'scripts/shared-checkout/opencode-candidate');
const liveFiles = ['.opencode/plugins/charts-qa.js', 'scripts/opencode/plugin-compat.mjs', 'opencode.json'];
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

test('tracked prototype не зависит от ignored reports и не выдаёт factory за plugin entry', async t => {
  const before = new Map(await Promise.all(liveFiles.map(async file => [file, sha(await fs.readFile(path.join(root, file)))])));
  const fixtureRoot = path.join(root, '.reports/environment-unification-orchestration/shared-checkout-sc3a');
  await fs.mkdir(fixtureRoot, { recursive: true });
  const stateRoot = await fs.mkdtemp(path.join(fixtureRoot, 'candidate-state-'));
  t.after(() => fs.rm(stateRoot, { recursive: true, force: true }));
  const prototypeURL = pathToFileURL(path.join(prototypeRoot, 'charts-qa.prototype.mjs')).href;
  const prototype = await import(prototypeURL);
  assert.equal(prototype.default, undefined);
  const registrations = [];
  const calls = { model: 0, config: 0, instructions: [] };
  const context = {
    location: { directory: root, project: { id: 'fixture', directory: root, canonical: root } },
    tool: { async transform(callback) { registrations.push({ kind: 'tool', callback, disposed: false }); return { dispose: async () => { registrations[0].disposed = true; } }; } },
    session: {
      async hook(name, callback) { const item = { kind: `hook:${name}`, callback, disposed: false }; registrations.push(item); return { dispose: async () => { item.disposed = true; } }; },
      instructions: { entry: { put: async input => calls.instructions.push(input), remove: async input => calls.instructions.push({ ...input, removed: true }) } },
    },
    permission: { assert: async () => {} },
    model: { transform: async () => { calls.model += 1; } },
    config: { transform: async () => { calls.config += 1; } },
  };
  const plugin = prototype.createChartsPluginPrototype({
    policy: { root, stateRoot, allowedRoots: [root], taskForSession: () => ({ taskID: 'candidate-task', scope: ['docs/**'], report: '.reports/candidate.md' }) },
    requiredGate: async () => ({ status: 'PASS' }),
    refreshGate: async () => ({ status: 'WARN', reason: 'index-stale' }),
  });
  const dispose = await plugin.setup(context);
  assert.ok(registrations.some(item => item.kind === 'tool'));
  assert.ok(registrations.some(item => item.kind === 'hook:prompt'));
  assert.equal(calls.model, 0); assert.equal(calls.config, 0);
  await registrations.find(item => item.kind === 'hook:prompt').callback({ sessionID: 'ses_candidate' });
  assert.equal(calls.instructions.length, 1);
  assert.equal(calls.instructions[0].key, 'shared_checkout/context');
  const digest = JSON.parse(calls.instructions[0].value);
  assert.equal(digest.contract, 'shared-checkout-digest-v1');
  await dispose(); await dispose();
  assert.ok(registrations.every(item => item.disposed));
  assert.equal(calls.instructions.at(-1).removed, true);
  for (const [file, digest] of before) assert.equal(sha(await fs.readFile(path.join(root, file))), digest);
});

test('admission awaits required FAIL, backgrounds refresh, and disposal aborts owner without an earlier hard kill', async () => {
  const events = [];
  const controller = createAdmissionController({
    requiredGate: async () => { events.push('required'); return { status: 'PASS' }; },
    refreshGate: async ({ signal, ownerBudgetMs, outerBudgetMs }) => {
      events.push({ signal, ownerBudgetMs, outerBudgetMs });
      await new Promise(resolve => signal.addEventListener('abort', resolve, { once: true }));
      return { status: 'WARN' };
    },
    ownerBudgetMs: 187_000,
    outerBudgetMs: 190_000,
  });
  const admitted = await controller.admit({ sessionID: 'ses_candidate' });
  assert.equal(admitted.status, 'PASS'); assert.equal(events[0], 'required');
  assert.ok(events[1].outerBudgetMs > events[1].ownerBudgetMs);
  assert.equal(events[1].signal.aborted, false);
  await controller.dispose();
  assert.equal(events[1].signal.aborted, true);

  const denied = createAdmissionController({
    requiredGate: async () => { throw new Error('SECRET_OR_REQUIRED_CONTEXT_FAIL'); },
    refreshGate: async () => assert.fail('refresh must not start after required failure'),
  });
  await assert.rejects(denied.admit({ sessionID: 'ses_denied' }), /SECRET_OR_REQUIRED_CONTEXT_FAIL/);
  await denied.dispose();
});

test('admission не запускает refresh, если dispose завершился во время required gate', async () => {
  let enterRequired;
  let releaseRequired;
  const requiredEntered = new Promise(resolve => { enterRequired = resolve; });
  const requiredRelease = new Promise(resolve => { releaseRequired = resolve; });
  let refreshStarts = 0;
  const controller = createAdmissionController({
    requiredGate: async () => { enterRequired(); await requiredRelease; return { status: 'PASS' }; },
    refreshGate: async () => { refreshStarts += 1; return { status: 'WARN' }; },
  });

  const admitting = controller.admit({ sessionID: 'ses_disposed_during_required' });
  await requiredEntered;
  await Promise.all([controller.dispose(), controller.dispose()]);
  releaseRequired();
  await assert.rejects(admitting, error => error.code === 'ADMISSION_DISPOSED');
  assert.equal(refreshStarts, 0);
});

test('candidate unload attempts every registration and reports cleanup failure', async () => {
  const { composeV2Setup } = await import(pathToFileURL(path.join(prototypeRoot, 'plugin-compat.prototype.mjs')).href);
  const calls = [];
  const plugin = composeV2Setup('cleanup-fixture', [
    async () => ({ dispose: async () => { calls.push('first'); throw new Error('cleanup failed'); } }),
    async () => ({ dispose: async () => { calls.push('second'); } }),
  ]);
  const dispose = await plugin.setup({});
  await assert.rejects(dispose(), /cleanup failed/);
  assert.deepEqual(calls, ['second', 'first']);
});
