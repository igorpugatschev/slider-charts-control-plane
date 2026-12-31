import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
const modulePath = path.join(repoRoot, 'scripts/shared-checkout/workspace.mjs');
const moduleURL = pathToFileURL(modulePath).href;
const fixtureBase = path.join(repoRoot, '.reports/environment-unification-orchestration/shared-checkout-sc1/fixtures');

async function fixture(t) {
  await fs.mkdir(fixtureBase, { recursive: true });
  const root = await fs.mkdtemp(path.join(fixtureBase, 'race-'));
  await fs.mkdir(path.join(root, 'work'), { recursive: true });
  const stateRoot = path.join(root, '.reports/shared-checkout/v1');
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  return { root, stateRoot };
}

async function api() { return import(moduleURL); }
function workspace(createWorkspace, root, stateRoot, sessionID, taskID) {
  return createWorkspace({ root, stateRoot, sessionID, taskID, allowedRoots: [root] });
}

function child(script, t) {
  const proc = spawn(process.execPath, ['--input-type=module', '-e', script], {
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'], windowsHide: true,
  });
  let stderr = '';
  proc.stderr.setEncoding('utf8'); proc.stderr.on('data', chunk => { stderr += chunk; });
  t.after(() => { if (proc.exitCode === null) proc.kill(); });
  return { proc, stderr: () => stderr };
}

function onceMessage(proc) {
  return new Promise((resolve, reject) => {
    proc.once('message', resolve);
    proc.once('error', reject);
    proc.once('exit', code => { if (code !== null && code !== 0) reject(new Error(`child exit ${code}`)); });
  });
}

async function register(ws, report) {
  return ws.register({ scope: ['work/**'], report, ttlMs: 60_000 });
}

function writerScript({ root, stateRoot, sessionID, taskID, target, expected, content, gate }) {
  return `import fs from 'node:fs'; import {createWorkspace} from ${JSON.stringify(moduleURL)};
const ws=createWorkspace(${JSON.stringify({ root, stateRoot, sessionID, taskID, allowedRoots: [root] })});
process.send({ready:true});
while(!fs.existsSync(${JSON.stringify(gate)})) await new Promise(r=>setTimeout(r,5));
try{const value=await ws.write(${JSON.stringify(target)},{expectedRevision:${JSON.stringify(expected)},bytes:Buffer.from(${JSON.stringify(content)})});process.send({ok:true,value});}
catch(error){process.send({ok:false,code:error.code});}
process.disconnect();`;
}

test('два child writers меняют разные файлы, третий reader видит обе uncommitted версии', async t => {
  const { createWorkspace } = await api();
  const { root, stateRoot } = await fixture(t);
  const a = workspace(createWorkspace, root, stateRoot, 'ses_sc1_a', 'task-a');
  const b = workspace(createWorkspace, root, stateRoot, 'ses_sc1_b', 'task-b');
  const c = workspace(createWorkspace, root, stateRoot, 'ses_sc1_c', 'task-c');
  await Promise.all([register(a, '.reports/a.md'), register(b, '.reports/b.md'), register(c, '.reports/c.md')]);
  const gate = path.join(root, 'go');
  const first = child(writerScript({ root, stateRoot, sessionID: 'ses_sc1_a', taskID: 'task-a', target: 'work/a.txt', expected: 'ABSENT', content: 'A', gate }), t);
  const second = child(writerScript({ root, stateRoot, sessionID: 'ses_sc1_b', taskID: 'task-b', target: 'work/b.txt', expected: 'ABSENT', content: 'B', gate }), t);
  await Promise.all([onceMessage(first.proc), onceMessage(second.proc)]);
  await fs.writeFile(gate, 'go');
  const [left, right] = await Promise.all([onceMessage(first.proc), onceMessage(second.proc)]);
  assert.equal(left.ok, true, left.code ?? first.stderr());
  assert.equal(right.ok, true, right.code ?? second.stderr());
  const [readA, readB] = await Promise.all([c.read('work/a.txt'), c.read('work/b.txt')]);
  assert.equal(readA.bytes.toString(), 'A');
  assert.equal(readB.bytes.toString(), 'B');
  const status = await c.status();
  assert.deepEqual(status.tasks.map(item => item.owner.sessionID).sort(), ['ses_sc1_a', 'ses_sc1_b', 'ses_sc1_c']);
});

test('concurrent register одного task принимает одного owner и не перезаписывает winner', async t => {
  const { createWorkspace } = await api();
  const { root, stateRoot } = await fixture(t);
  const a = workspace(createWorkspace, root, stateRoot, 'ses_sc1_register_a', 'same-task');
  const b = workspace(createWorkspace, root, stateRoot, 'ses_sc1_register_b', 'same-task');
  const attempts = await Promise.allSettled([
    a.register({ scope: ['work/a/**'], report: '.reports/a.md', ttlMs: 60_000 }),
    b.register({ scope: ['work/b/**'], report: '.reports/b.md', ttlMs: 60_000 }),
  ]);
  const accepted = attempts.filter(item => item.status === 'fulfilled');
  const rejected = attempts.filter(item => item.status === 'rejected');
  assert.equal(accepted.length, 1);
  assert.equal(rejected.length, 1);
  assert.equal(rejected[0].reason.code, 'TASK_OWNER_MISMATCH');
  const winner = accepted[0].value;
  const record = (await a.status()).tasks.find(item => item.taskID === 'same-task');
  assert.equal(record.owner.sessionID, winner.owner.sessionID);
  assert.deepEqual(record.scope, winner.scope);
  assert.equal(record.report, winner.report);

  const winnerWorkspace = winner.owner.sessionID === 'ses_sc1_register_a' ? a : b;
  const updated = await winnerWorkspace.register({ scope: winner.scope, report: winner.report, ttlMs: 60_000 });
  assert.equal(updated.owner.sessionID, winner.owner.sessionID);
});

test('два writers одного revision: один выигрывает, stale writer не меняет новую версию', async t => {
  const { createWorkspace } = await api();
  const { root, stateRoot } = await fixture(t);
  const a = workspace(createWorkspace, root, stateRoot, 'ses_sc1_a', 'task-a');
  const b = workspace(createWorkspace, root, stateRoot, 'ses_sc1_b', 'task-b');
  await Promise.all([register(a, '.reports/a.md'), register(b, '.reports/b.md')]);
  const initial = await a.write('work/shared.txt', { expectedRevision: 'ABSENT', bytes: Buffer.from('H0') });
  const gate = path.join(root, 'go');
  const writers = [
    child(writerScript({ root, stateRoot, sessionID: 'ses_sc1_a', taskID: 'task-a', target: 'work/shared.txt', expected: initial.revision, content: 'H1-A', gate }), t),
    child(writerScript({ root, stateRoot, sessionID: 'ses_sc1_b', taskID: 'task-b', target: 'work/shared.txt', expected: initial.revision, content: 'H1-B', gate }), t),
  ];
  await Promise.all(writers.map(item => onceMessage(item.proc)));
  await fs.writeFile(gate, 'go');
  const results = await Promise.all(writers.map(item => onceMessage(item.proc)));
  assert.equal(results.filter(item => item.ok).length, 1);
  assert.deepEqual(results.filter(item => !item.ok).map(item => item.code), ['STALE_BASE']);
  const final = await a.read('work/shared.txt');
  assert.ok(['H1-A', 'H1-B'].includes(final.bytes.toString()));
  assert.notEqual(final.revision, initial.revision);
  const leaseFiles = await fs.readdir(path.join(stateRoot, 'leases/files'));
  assert.deepEqual(leaseFiles, []);
});

function holderScript({ root, stateRoot, sessionID, taskID, target }) {
  return `import {createWorkspace} from ${JSON.stringify(moduleURL)};
const ws=createWorkspace(${JSON.stringify({ root, stateRoot, sessionID, taskID, allowedRoots: [root] })});
const lease=await ws.acquireFileLease(${JSON.stringify(target)},{waitMs:0,recoveryGraceMs:0});
process.send({ready:true,leasePath:lease.leasePath});
process.on('message',async message=>{if(message==='release'){try{await lease.release();process.send({released:true});}catch(error){process.send({released:false,code:error.code});}process.disconnect();}});`;
}

function pausedRecoveryScript({ root, stateRoot, sessionID, taskID, target }) {
  return `import fs from 'node:fs/promises';
const rename=fs.rename.bind(fs);
const wait=()=>new Promise(resolve=>process.once('message',resolve));
fs.rename=async(from,to)=>{
  if(String(to).endsWith('.orphan')){
    process.send({phase:'before-rename'}); await wait();
    await rename(from,to);
    process.send({phase:'after-rename'}); await wait();
  } else await rename(from,to);
};
const {createWorkspace}=await import(${JSON.stringify(moduleURL)});
const ws=createWorkspace(${JSON.stringify({ root, stateRoot, sessionID, taskID, allowedRoots: [root] })});
try{
  const lease=await ws.acquireFileLease(${JSON.stringify(target)},{waitMs:1000,recoveryGraceMs:0});
  process.send({phase:'acquired',token:lease.owner.owner.token});
  process.on('message',async message=>{if(message==='release'){await lease.release();process.send({phase:'released'});process.disconnect();}});
}catch(error){process.send({phase:'error',code:error.code});process.disconnect();}`;
}

test('live/unknown owner не вытесняется, cancel не меняет foreign lease', async t => {
  const { createWorkspace } = await api();
  const { root, stateRoot } = await fixture(t);
  const owner = workspace(createWorkspace, root, stateRoot, 'ses_sc1_owner', 'task-owner');
  const contender = workspace(createWorkspace, root, stateRoot, 'ses_sc1_other', 'task-other');
  await Promise.all([register(owner, '.reports/owner.md'), register(contender, '.reports/other.md')]);
  const holder = child(holderScript({ root, stateRoot, sessionID: 'ses_sc1_owner', taskID: 'task-owner', target: 'work/live.txt' }), t);
  const ready = await onceMessage(holder.proc);
  const original = await fs.readFile(ready.leasePath, 'utf8');
  await assert.rejects(
    contender.write('work/live.txt', { expectedRevision: 'ABSENT', bytes: Buffer.from('x'), waitMs: 20, recoveryGraceMs: 0 }),
    error => error.code === 'LEASE_BUSY',
  );
  assert.equal(await fs.readFile(ready.leasePath, 'utf8'), original);
  const controller = new AbortController(); controller.abort();
  await assert.rejects(
    contender.write('work/live.txt', { expectedRevision: 'ABSENT', bytes: Buffer.from('x'), signal: controller.signal }),
    error => error.code === 'CANCELLED',
  );
  assert.equal(await fs.readFile(ready.leasePath, 'utf8'), original);

  await fs.writeFile(ready.leasePath, '{"owner":"UNKNOWN"}\n');
  await assert.rejects(
    contender.write('work/live.txt', { expectedRevision: 'ABSENT', bytes: Buffer.from('x'), waitMs: 0, recoveryGraceMs: 0 }),
    error => error.code === 'LEASE_RECOVERY_UNKNOWN',
  );
  assert.equal(await fs.readFile(ready.leasePath, 'utf8'), '{"owner":"UNKNOWN"}\n');
  holder.proc.kill();
});

test('crashed child оставляет scoped lease, подтверждённо dead owner восстанавливается после grace', async t => {
  const { createWorkspace } = await api();
  const { root, stateRoot } = await fixture(t);
  const owner = workspace(createWorkspace, root, stateRoot, 'ses_sc1_owner', 'task-owner');
  const recovery = workspace(createWorkspace, root, stateRoot, 'ses_sc1_recovery', 'task-recovery');
  await Promise.all([register(owner, '.reports/owner.md'), register(recovery, '.reports/recovery.md')]);
  const holder = child(holderScript({ root, stateRoot, sessionID: 'ses_sc1_owner', taskID: 'task-owner', target: 'work/crash.txt' }), t);
  const ready = await onceMessage(holder.proc);
  holder.proc.kill();
  await new Promise(resolve => holder.proc.once('exit', resolve));
  await fs.access(ready.leasePath);
  const written = await recovery.write('work/crash.txt', { expectedRevision: 'ABSENT', bytes: Buffer.from('recovered'), waitMs: 100, recoveryGraceMs: 0 });
  assert.match(written.revision, /^sha256:/);
  assert.equal((await recovery.read('work/crash.txt')).bytes.toString(), 'recovered');
  await assert.rejects(fs.access(ready.leasePath));
});

test('recovery блокирует acquisition того же файла до завершения compare-and-replace', async t => {
  const { createWorkspace } = await api();
  const { root, stateRoot } = await fixture(t);
  const dead = workspace(createWorkspace, root, stateRoot, 'ses_sc1_dead', 'task-dead');
  const recovery = workspace(createWorkspace, root, stateRoot, 'ses_sc1_recovery', 'task-recovery');
  const contenderA = workspace(createWorkspace, root, stateRoot, 'ses_sc1_a', 'task-a');
  const contenderC = workspace(createWorkspace, root, stateRoot, 'ses_sc1_c', 'task-c');
  await Promise.all([
    register(dead, '.reports/dead.md'), register(recovery, '.reports/recovery.md'),
    register(contenderA, '.reports/a.md'), register(contenderC, '.reports/c.md'),
  ]);
  const holder = child(holderScript({ root, stateRoot, sessionID: 'ses_sc1_dead', taskID: 'task-dead', target: 'work/recovery-race.txt' }), t);
  await onceMessage(holder.proc);
  holder.proc.kill();
  await new Promise(resolve => holder.proc.once('exit', resolve));

  const recovering = child(pausedRecoveryScript({
    root, stateRoot, sessionID: 'ses_sc1_recovery', taskID: 'task-recovery', target: 'work/recovery-race.txt',
  }), t);
  assert.deepEqual(await onceMessage(recovering.proc), { phase: 'before-rename' });
  await assert.rejects(
    contenderA.acquireFileLease('work/recovery-race.txt', { waitMs: 0, recoveryGraceMs: 0 }),
    error => error.code === 'LEASE_BUSY',
  );

  const afterRename = onceMessage(recovering.proc); recovering.proc.send('continue');
  assert.deepEqual(await afterRename, { phase: 'after-rename' });
  await assert.rejects(
    contenderC.acquireFileLease('work/recovery-race.txt', { waitMs: 0, recoveryGraceMs: 0 }),
    error => error.code === 'LEASE_BUSY',
  );

  const acquired = onceMessage(recovering.proc); recovering.proc.send('continue');
  assert.equal((await acquired).phase, 'acquired');
  const released = onceMessage(recovering.proc); recovering.proc.send('release');
  assert.deepEqual(await released, { phase: 'released' });
});

test('истёкший task становится STALE, но не удерживает файл; delete требует current revision', async t => {
  const { createWorkspace } = await api();
  const { root, stateRoot } = await fixture(t);
  const ws = workspace(createWorkspace, root, stateRoot, 'ses_sc1_stale', 'task-stale');
  await ws.register({ scope: ['work/**'], report: '.reports/stale.md', ttlMs: 1 });
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal((await ws.status()).tasks[0].effectiveStatus, 'STALE');
  const written = await ws.write('work/a.txt', { expectedRevision: 'ABSENT', bytes: Buffer.from('value') });
  await assert.rejects(ws.delete('work/a.txt', { expectedRevision: 'ABSENT' }), error => error.code === 'DELETE_REQUIRES_REVISION');
  assert.equal((await ws.read('work/a.txt')).revision, written.revision);
  const removed = await ws.delete('work/a.txt', { expectedRevision: written.revision });
  assert.equal(removed.revision, 'ABSENT');
});

test('stateRoot через alias вне root отклоняется до записи registry', async t => {
  const { createWorkspace } = await api();
  const { root } = await fixture(t);
  const outside = await fs.mkdtemp(path.join(fixtureBase, 'state-outside-'));
  t.after(() => fs.rm(outside, { recursive: true, force: true }));
  await fs.mkdir(path.join(root, '.reports'), { recursive: true });
  await fs.symlink(outside, path.join(root, '.reports/alias'), process.platform === 'win32' ? 'junction' : 'dir');
  assert.throws(
    () => createWorkspace({ root, stateRoot: path.join(root, '.reports/alias/state'), sessionID: 'ses_sc1_a', taskID: 'task-a', allowedRoots: [root] }),
    error => error.code === 'STATE_PATH_BLOCKED',
  );
  assert.deepEqual(await fs.readdir(outside), []);
});

test('dead lease с несовпадающим target остаётся UNKNOWN и не удаляется', async t => {
  const { createWorkspace } = await api();
  const { root, stateRoot } = await fixture(t);
  const owner = workspace(createWorkspace, root, stateRoot, 'ses_sc1_owner', 'task-owner');
  const recovery = workspace(createWorkspace, root, stateRoot, 'ses_sc1_recovery', 'task-recovery');
  await Promise.all([register(owner, '.reports/owner.md'), register(recovery, '.reports/recovery.md')]);
  const holder = child(holderScript({ root, stateRoot, sessionID: 'ses_sc1_owner', taskID: 'task-owner', target: 'work/mismatch.txt' }), t);
  const ready = await onceMessage(holder.proc);
  holder.proc.kill();
  await new Promise(resolve => holder.proc.once('exit', resolve));
  const lease = JSON.parse(await fs.readFile(ready.leasePath, 'utf8'));
  lease.target = 'work/other.txt';
  const changed = `${JSON.stringify(lease)}\n`;
  await fs.writeFile(ready.leasePath, changed);
  await assert.rejects(
    recovery.write('work/mismatch.txt', { expectedRevision: 'ABSENT', bytes: Buffer.from('x'), waitMs: 0, recoveryGraceMs: 0 }),
    error => error.code === 'LEASE_RECOVERY_UNKNOWN',
  );
  assert.equal(await fs.readFile(ready.leasePath, 'utf8'), changed);
  await assert.rejects(fs.access(path.join(root, 'work/mismatch.txt')));
});
