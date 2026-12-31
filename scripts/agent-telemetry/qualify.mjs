import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {performance} from 'node:perf_hooks';
import {randomUUID} from 'node:crypto';
import {ensureRuntime} from '../slider-context/runtime.mjs';
import {backup} from '../slider-context/backup.mjs';
import {verify} from '../slider-context/verify.mjs';
import {restore} from '../slider-context/restore.mjs';
import {createTelemetryObserver} from './observer.mjs';
import {openTelemetry, setEnabled, alias} from './telemetry.mjs';
import {drainOutbox, resolveReference} from './outbox.mjs';

// Пороги установлены до прогона. Это бюджет standalone Node, НЕ hooks клиента.
export const QUALIFICATION_LIMITS = Object.freeze({
  coldStartMs: 5000, disabledP95Ms: 5, enabledP95Ms: 25, enabledMaxMs: 250
});
const base = fileURLToPath(new URL('../../.reports/agent-telemetry/qualification/', import.meta.url));
const failureCode = error => /^[A-Z][A-Z0-9_]+$/.test(error?.code ?? '') ? error.code : 'QUALIFICATION_CHECK_FAILED';

function stats(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return {samples: values.length, p50Ms: sorted[Math.ceil(sorted.length * 0.5) - 1], p95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1], maxMs: sorted.at(-1)};
}

async function memoryCheck(root) {
  const home = path.join(root, 'memory');
  let runtime;
  try {
    const started = performance.now();
    runtime = await ensureRuntime({home});
    const coldStartMs = performance.now() - started;
    assert.equal(runtime.status, 'STARTED');
    assert.ok(coldStartMs < QUALIFICATION_LIMITS.coldStartMs);
    const attached = await ensureRuntime({home, start: false});
    assert.equal(attached.status, 'ATTACHED');
    assert.equal(attached.service, null);
    const input = {operationId: randomUUID(), sessionId: 'qualification', scopeId: 'qualification:memory', itemId: 'qualification:requirement', kind: 'NOTE', provenance: 'qualification', content: 'локальная проверка памяти', expectedRevision: 0};
    const receipt = await runtime.client.append(input);
    const competitors = await Promise.allSettled([0, 1].map(index => runtime.client.append({
      ...input, operationId: randomUUID(), itemId: `qualification:concurrent:${index}`, expectedRevision: 1
    })));
    assert.equal(competitors.filter(item => item.status === 'fulfilled').length, 1);
    const rejected = competitors.find(item => item.status === 'rejected').reason.code;
    assert.equal(rejected, 'REVISION_CONFLICT');
    await runtime.service.close(); runtime = null;
    await assert.rejects(() => ensureRuntime({home, start: false}), {code: 'CONTEXT_SERVICE_UNREACHABLE'});
    runtime = await ensureRuntime({home});
    const replay = await runtime.client.append(input);
    assert.equal(replay.replayed, true);
    assert.equal(replay.revisionId, receipt.revisionId);
    assert.equal((await runtime.client.health()).items, 2);
    const target = path.join(root, 'backup');
    await backup({home, target});
    assert.equal((await verify({target})).verified, true);
    const restored = await restore({target, home: path.join(root, 'restored')});
    assert.equal(restored.storeId, receipt.storeId);
    assert.equal(restored.health.items, 2);
    const telemetryHome = path.join(root, 'references');
    setEnabled(true, telemetryHome);
    const telemetry = await openTelemetry({home: telemetryHome});
    let delivered;
    try {
      const pending = await runtime.client.pendingTelemetry({});
      delivered = await drainOutbox({client: runtime.client, telemetry});
      assert.equal(delivered.status, 'DELIVERED');
      assert.equal(telemetry.health().references, pending.references.length);
      assert.equal((await runtime.client.pendingTelemetry({})).references.length, 0);
    } finally { telemetry.close(); }
    assert.equal((await resolveReference({client: null, reference: {storeId: receipt.storeId, eventId: randomUUID()}})).status, 'UNAVAILABLE');
    if (process.platform !== 'win32') {
      assert.equal(fs.statSync(home).mode & 0o777, 0o700);
      assert.equal(fs.statSync(path.join(home, 'context.sqlite3')).mode & 0o777, 0o600);
    }
    return {status: 'PASS', coldStartMs, concurrentRejected: rejected, restartedReceipt: true, backupVerified: true, restoredItems: restored.health.items, references: delivered.delivered, permissions: process.platform === 'win32' ? 'ACL_NOT_QUALIFIED' : 'POSIX_700_600'};
  } finally { if (runtime?.service) await runtime.service.close(); }
}

async function telemetryCheck(root, samples) {
  const disabledHome = path.join(root, 'disabled');
  const disabled = createTelemetryObserver({home: disabledHome});
  const disabledTimes = [];
  try {
    for (let index = 0; index < samples; index++) {
      const started = performance.now();
      const input = {sessionID: 'qualification', callID: String(index), tool: 'read'};
      await disabled.before(input); await disabled.after(input);
      disabledTimes.push(performance.now() - started);
    }
  } finally { await disabled.close(); }
  assert.equal(fs.existsSync(disabledHome), false);
  const home = path.join(root, 'telemetry');
  setEnabled(true, home);
  const observer = createTelemetryObserver({home});
  const enabledTimes = [], marker = `forbidden-${randomUUID()}`;
  try {
    for (let index = 0; index < samples; index++) {
      const started = performance.now();
      const input = {sessionID: 'qualification', callID: String(index), tool: 'read', status: index === 0 ? 'error' : 'completed'};
      // Getter делает чтение args наблюдателем проверяемой ошибкой: с планом v1.2
      // чтение args для хэширования допустимо, но обязано быть отказоустойчивым —
      // событие записывается, содержимое не попадает ни в store, ни в отчёт.
      Object.defineProperty(input, 'args', {get() { throw new Error(marker); }});
      await observer.before(input); await observer.after(input);
      enabledTimes.push(performance.now() - started);
    }
  } finally { await observer.close(); }
  assert.deepEqual(observer.health(), {written: samples, failed: 0, dropped: 0, pending: 0, modelPending: 0, queued: 0});
  const store = await openTelemetry({home});
  let observed;
  try {
    observed = store.observations({sessionHash: alias('qualification'), days: 1});
    assert.equal(observed.events.length, samples);
    assert.ok(observed.events.every(event => event.pairing === 'COMPLETE' && event.measurement === 'hook_observed_interval'));
    assert.equal(observed.events[0].status, 'error');
    assert.throws(() => store.record({sessionId: 'qualification', prompt: marker}), {code: 'EVENT_FORBIDDEN_FIELDS'});
    const failed = createTelemetryObserver({enabled: () => true, open: async () => { throw new Error(marker); }});
    const input = {sessionID: 'qualification', callID: 'failure', tool: 'read'};
    await failed.before(input); await failed.after(input); await failed.close();
    assert.equal(failed.health().failed, 1);
    assert.equal(store.health().events, samples);
    // Реальная retention-партия, не только расчёт cutoff.
    store.db.prepare("UPDATE events SET created_at = '2020-01-01T00:00:00.000Z' WHERE event_id = 1").run();
    assert.equal(store.prune().eligible, 1);
    assert.equal(store.health().events, samples);
    assert.equal(store.maintain().removed, 1);
  } finally { store.close(); }
  const forbiddenMarkerFound = fs.readdirSync(home).some(name => fs.statSync(path.join(home, name)).isFile() && fs.readFileSync(path.join(home, name)).includes(Buffer.from(marker)));
  assert.equal(forbiddenMarkerFound, false);
  const off = stats(disabledTimes), on = stats(enabledTimes);
  // Превышение лимита — типизированный результат с измерениями, а не «немая»
  // ошибка assert: платформенная квалификация должна показывать числа.
  const exceeded = [
    ['disabledP95Ms', off.p95Ms, QUALIFICATION_LIMITS.disabledP95Ms],
    ['enabledP95Ms', on.p95Ms, QUALIFICATION_LIMITS.enabledP95Ms],
    ['enabledMaxMs', on.maxMs, QUALIFICATION_LIMITS.enabledMaxMs],
  ].filter(([, actual, limit]) => !(actual < limit));
  if (exceeded.length) {
    const error = new Error(`QUALIFICATION_LIMIT_EXCEEDED: ${exceeded.map(([name, actual, limit]) => `${name}=${actual}>${limit}`).join(', ')}`);
    error.code = 'QUALIFICATION_LIMIT_EXCEEDED';
    error.measurements = { disabled: off, enabled: on, exceeded: exceeded.map(([name, actual, limit]) => ({ name, actual, limit })) };
    throw error;
  }
  return {status: 'PASS', samples, recorded: observed.events.length, disabledCreatedHome: false, forbiddenMarkerFound, disabled: off, enabled: on, measurement: 'standalone_node_observer_wall_interval', realClientOverhead: 'NOT_RUN'};
}

export async function runQualification({samples = 120} = {}) {
  if (!Number.isInteger(samples) || samples < 10 || samples > 1000) throw Object.assign(new Error('QUALIFICATION_SAMPLES_INVALID'), {code: 'QUALIFICATION_SAMPLES_INVALID'});
  fs.mkdirSync(base, {recursive: true});
  const root = fs.mkdtempSync(path.join(base, 'run-'));
  const report = {
    contract: 'slider-diagram-local-qualification-v1', capturedAt: new Date().toISOString(), status: 'SCOPED',
    scope: 'LOCAL_NODE_CONTROL_PLANE', runtime: 'node', node: process.version, sqlite: process.versions.sqlite,
    platform: process.platform, arch: process.arch, limits: QUALIFICATION_LIMITS, checks: {},
    notRun: {realClient: 'NOT_RUN', nativeHosts: 'NOT_RUN', liveBitrix: 'NOT_RUN', actualPhaseChain: 'NOT_RUN', windowsLinux: 'NOT_RUN', environmentParity: 'NOT_RUN'}
  };
  try {
    for (const [name, run] of [['memory', () => memoryCheck(root)], ['telemetry', () => telemetryCheck(root, samples)]]) {
      try { report.checks[name] = await run(); }
      catch (error) { report.checks[name] = {status: 'FAIL', code: failureCode(error), ...(error.measurements ? {measurements: error.measurements} : {})}; report.status = 'FAIL'; }
    }
  } finally {
    try { fs.rmSync(root, {recursive: true, force: true}); report.checks.cleanup = {status: 'PASS', directoryExists: fs.existsSync(root)}; }
    catch { report.checks.cleanup = {status: 'FAIL', code: 'CLEANUP_FAILED'}; report.status = 'FAIL'; }
  }
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const {values} = parseArgs({options: {output: {type: 'string'}, samples: {type: 'string'}}, strict: true});
    const report = await runQualification({samples: values.samples ? Number(values.samples) : undefined});
    const text = JSON.stringify(report, null, 2) + '\n';
    if (values.output) fs.writeFileSync(values.output, text, {mode: 0o600});
    console.log(text.trim());
    if (report.status === 'FAIL') process.exitCode = 2;
  } catch (error) { console.error(JSON.stringify({status: 'ERROR', code: failureCode(error)})); process.exitCode = 2; }
}
