import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
const workspaceURL = pathToFileURL(path.join(repoRoot, 'scripts/shared-checkout/workspace.mjs')).href;
const provenanceURL = pathToFileURL(path.join(repoRoot, 'scripts/shared-checkout/provenance.mjs')).href;
const fixtureBase = path.join(repoRoot, '.reports/environment-unification-orchestration/shared-checkout-sc2/fixtures');

async function fixture(t) {
  await fs.mkdir(fixtureBase, { recursive: true });
  const root = await fs.mkdtemp(path.join(fixtureBase, 'run-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  await fs.mkdir(path.join(root, 'work'));
  await fs.writeFile(path.join(root, 'work/input.txt'), 'V1\n');
  const [{ createWorkspace }, { runWithProvenance }] = await Promise.all([import(workspaceURL), import(provenanceURL)]);
  const workspace = createWorkspace({ root, sessionID: 'run-session', taskID: 'run-task', allowedRoots: [root] });
  await workspace.register({ scope: ['work/**'], report: '.reports/run.md', ttlMs: 60_000 });
  return { root, workspace, runWithProvenance };
}

async function waitFor(file, timeoutMs = 3000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try { await fs.access(file); return; }
    catch { if (Date.now() >= deadline) throw new Error('condition timeout'); }
    await new Promise(resolve => setTimeout(resolve, 10));
  }
}

test('exit 0 с неизменными explicit inputs создаёт уникальный PASS receipt', async t => {
  const { workspace, runWithProvenance } = await fixture(t);
  const input = await workspace.read('work/input.txt');
  const options = {
    inputs: [{ path: 'work/input.txt', revision: input.revision }],
    executable: process.execPath, args: ['-e', "process.stdout.write('ok')"],
  };
  const first = await runWithProvenance(workspace, options);
  const second = await runWithProvenance(workspace, options);
  assert.equal(first.status, 'PASS');
  assert.equal(first.exitCode, 0);
  assert.equal(first.inputScope, 'EXPLICIT_INPUTS_ONLY');
  assert.notEqual(first.runID, second.runID);
  assert.notEqual(first.runDirectory, second.runDirectory);
  assert.equal(await fs.readFile(first.stdoutPath, 'utf8'), 'ok');
  assert.deepEqual(JSON.parse(await fs.readFile(first.receiptPath, 'utf8')).inputs, first.inputs);
});

test('изменившийся input во время exit 0 даёт INVALIDATED, не PASS', async t => {
  const { root, workspace, runWithProvenance } = await fixture(t);
  const input = await workspace.read('work/input.txt');
  const ready = path.join(root, 'work/ready');
  const go = path.join(root, 'work/go');
  const script = `const fs=require('node:fs');fs.writeFileSync(${JSON.stringify(ready)},'ready');const timer=setInterval(()=>{if(fs.existsSync(${JSON.stringify(go)})){clearInterval(timer);process.exit(0)}},5);`;
  const running = runWithProvenance(workspace, {
    inputs: [{ path: 'work/input.txt', revision: input.revision }], executable: process.execPath, args: ['-e', script],
  });
  await waitFor(ready);
  await workspace.write('work/input.txt', { expectedRevision: input.revision, bytes: Buffer.from('V2\n') });
  await fs.writeFile(go, 'go');
  const result = await running;
  assert.equal(result.exitCode, 0);
  assert.equal(result.status, 'INVALIDATED');
  assert.deepEqual(result.changedInputs.map(item => item.path), ['work/input.txt']);
});

test('cooperative ABA A→B→A во время exit 0 даёт INVALIDATED', async t => {
  const { root, workspace, runWithProvenance } = await fixture(t);
  const initialFile = await workspace.read('work/input.txt');
  const a = await workspace.write('work/input.txt', {
    expectedRevision: initialFile.revision,
    bytes: Buffer.from('A'),
  });
  const moduleURL = pathToFileURL(path.join(repoRoot, 'scripts/shared-checkout/workspace.mjs')).href;
  const script = `
    import { createWorkspace } from ${JSON.stringify(moduleURL)};
    const workspace = createWorkspace(${JSON.stringify({
      root, sessionID: 'run-session', taskID: 'run-task', allowedRoots: [root],
    })});
    const before = await workspace.read('work/input.txt');
    const b = await workspace.write('work/input.txt', { expectedRevision: before.revision, bytes: 'B' });
    process.stdout.write((await workspace.read('work/input.txt')).bytes.toString());
    await workspace.write('work/input.txt', { expectedRevision: b.revision, bytes: 'A' });
  `;

  const result = await runWithProvenance(workspace, {
    inputs: [{ path: 'work/input.txt', revision: a.revision }],
    executable: process.execPath,
    args: ['--input-type=module', '-e', script],
  });

  assert.equal(result.exitCode, 0);
  assert.equal(await fs.readFile(result.stdoutPath, 'utf8'), 'B');
  assert.equal((await workspace.read('work/input.txt')).revision, a.revision);
  assert.equal(result.status, 'INVALIDATED');
  assert.deepEqual(result.changedInputs.map(item => item.path), ['work/input.txt']);
  assert.equal(result.changedInputs[0].expectedRevision, result.changedInputs[0].actualRevision);
  assert.notEqual(result.changedInputs[0].expectedGeneration, result.changedInputs[0].actualGeneration);
});

test('недоступный generation journal отклоняет write/delete до изменения bytes', async t => {
  const sc3aBase = path.join(repoRoot, '.reports/environment-unification-orchestration/shared-checkout-sc3a/fixtures');
  await fs.mkdir(sc3aBase, { recursive: true });
  const root = await fs.mkdtemp(path.join(sc3aBase, 'journal-failure-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  await fs.mkdir(path.join(root, 'work'));
  await fs.writeFile(path.join(root, 'work/input.txt'), 'A');
  const { createWorkspace } = await import(workspaceURL);
  const workspace = createWorkspace({
    root,
    stateRoot: path.join(root, '.reports/shared-checkout/v1'),
    sessionID: 'journal-session',
    taskID: 'journal-task',
    allowedRoots: [root],
  });
  await workspace.register({ scope: ['work/**'], report: '.reports/journal.md' });
  const before = await workspace.readTracked('work/input.txt');
  const eventsPath = path.join(workspace.stateRoot, 'mutations/events');
  await fs.mkdir(path.dirname(eventsPath), { recursive: true });
  await fs.writeFile(eventsPath, 'fixture-not-a-directory');

  await assert.rejects(
    workspace.write('work/input.txt', { expectedRevision: before.revision, bytes: Buffer.from('B') }),
    error => error.code === 'ENOTDIR',
  );
  const afterWrite = await workspace.read('work/input.txt');
  assert.equal(afterWrite.bytes.toString(), 'A');
  await fs.rm(eventsPath, { force: true });
  await fs.mkdir(eventsPath);
  assert.equal((await workspace.readTracked('work/input.txt')).generation, before.generation);

  await fs.rm(eventsPath, { recursive: true, force: true });
  await fs.writeFile(eventsPath, 'fixture-not-a-directory');
  await assert.rejects(
    workspace.delete('work/input.txt', { expectedRevision: before.revision }),
    error => error.code === 'ENOTDIR',
  );
  const afterDelete = await workspace.read('work/input.txt');
  assert.equal(afterDelete.bytes.toString(), 'A');
  await fs.rm(eventsPath, { force: true });
  await fs.mkdir(eventsPath);
  assert.equal((await workspace.readTracked('work/input.txt')).generation, before.generation);
});

test('nonzero сохраняет FAIL receipt, AbortSignal сохраняет CANCELLED receipt', async t => {
  const { workspace, runWithProvenance } = await fixture(t);
  const input = await workspace.read('work/input.txt');
  const common = { inputs: [{ path: 'work/input.txt', revision: input.revision }], executable: process.execPath };
  const failed = await runWithProvenance(workspace, { ...common, args: ['-e', 'process.exit(7)'] });
  assert.equal(failed.status, 'FAIL');
  assert.equal(failed.exitCode, 7);
  assert.equal(JSON.parse(await fs.readFile(failed.receiptPath, 'utf8')).status, 'FAIL');

  const controller = new AbortController();
  const running = runWithProvenance(workspace, { ...common, args: ['-e', 'setInterval(()=>{},1000)'], signal: controller.signal });
  setTimeout(() => controller.abort(), 50);
  const cancelled = await running;
  assert.equal(cancelled.status, 'CANCELLED');
  assert.equal(cancelled.cancelled, true);
  assert.equal(JSON.parse(await fs.readFile(cancelled.receiptPath, 'utf8')).status, 'CANCELLED');
});
