import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, rm, readFile, writeFile, stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {alias, openTelemetry, setEnabled} from '../../agent-telemetry/telemetry.mjs';

const exec = promisify(execFile);
const root = fileURLToPath(new URL('../../../', import.meta.url));
const script = name => path.join(root, 'scripts', 'agent-telemetry', `${name}.mjs`);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

async function withHome(run) {
  const base = path.join(root, '.reports', 'agent-telemetry', 'tests');
  await mkdir(base, {recursive: true});
  const home = await mkdtemp(path.join(base, 'analysis-'));
  try { await run(home); } finally { await rm(home, {recursive: true, force: true}); }
}

async function analyze(home, session = 'ses-integration') {
  const {stdout} = await exec(process.execPath, [script('analyze'), '--home', home, '--session', session, '--days', '7'], {cwd: root});
  return JSON.parse(stdout);
}

async function artifact(home, name, value) {
  const file = path.join(home, name);
  const bytes = JSON.stringify(value);
  await writeFile(file, bytes);
  return {id: name, path: file, sha256: hash(bytes)};
}

async function seed(home) {
  const storeHome = path.join(home, 'store');
  setEnabled(true, storeHome);
  const store = await openTelemetry({home: storeHome});
  try {
    store.bind({sessionHash: alias('ses-integration'), taskId: '28554', phase: 'analysis', evidenceRef: 'test:explicit-user-binding'});
    store.record({sessionId: 'ses-integration', kind: 'tool', category: 'read', status: 'ok'});
  } finally { store.close(); }
  setEnabled(false, storeHome);
  return storeHome;
}

test('analyze читает SQLite после disable, не включает сбор и не меняет базу', async () => withHome(async home => {
  const storeHome = await seed(home);
  const database = path.join(storeHome, 'events.sqlite3');
  const before = hash(await readFile(database));
  const analysis = await analyze(storeHome);
  assert.equal(analysis.association, 'VERIFIED_STAGE');
  assert.equal(analysis.source_status, 'READ_ONLY');
  assert.equal(analysis.observations.events_total, 1);
  assert.equal(analysis.stage_binding.taskId, '28554');
  assert.equal(hash(await readFile(database)), before);
  assert.equal(JSON.parse(await readFile(path.join(storeHome, 'config.json'), 'utf8')).enabled, false);
}));

test('отсутствующая база даёт EMPTY без создания home, диапазон CLI ограничен 30 днями', async () => withHome(async home => {
  const missing = path.join(home, 'not-created');
  const analysis = await analyze(missing);
  assert.equal(analysis.association, 'EMPTY');
  assert.equal(analysis.source_status, 'NO_DATABASE');
  await assert.rejects(stat(missing), {code: 'ENOENT'});
  for (const days of ['31', '1.5']) {
    await assert.rejects(exec(process.execPath, [script('analyze'), '--home', missing, '--session', 's', '--days', days]), error => {
      assert.equal(error.code, 2);
      assert.match(error.stderr, /ANALYSIS_DAYS_INVALID/);
      return true;
    });
  }
}));

test('evaluate сверяет настоящие файлы и SHA, отсутствующее/изменённое evidence не сохраняет карточку', async () => withHome(async home => {
  const storeHome = await seed(home);
  const analysis = await analyze(storeHome);
  const input = await artifact(home, 'analysis.json', analysis);
  const evidence = await artifact(home, 'run.json', {scope: 'contract', passed: 1});
  const facts = await artifact(home, 'facts.json', [{criterion_id: 'result-facts', status: 'FULFILLED', owner: 'agent', fact: 'контракт проверен', action: '', evidence}]);
  const review = path.join(home, 'review.json');
  await exec(process.execPath, [script('evaluate'), '--analysis', input.path, '--review', review, '--facts', facts.path], {cwd: root});
  assert.equal(JSON.parse(await readFile(review, 'utf8')).criteria.find(item => item.id === 'result-facts').status, 'FULFILLED');
  for (const [change, code] of [['tampered', 'EVIDENCE_HASH_MISMATCH'], ['missing', 'EVIDENCE_UNAVAILABLE']]) {
    if (change === 'tampered') await writeFile(evidence.path, 'изменено');
    else await rm(evidence.path);
    const target = path.join(home, change, 'review.json');
    await assert.rejects(exec(process.execPath, [script('evaluate'), '--analysis', input.path, '--review', target, '--facts', facts.path]), error => {
      assert.equal(error.code, 2);
      assert.match(error.stderr, new RegExp(code));
      return true;
    });
    await assert.rejects(stat(path.dirname(target)), {code: 'ENOENT'});
  }
}));

test('FINAL проверяет три файла основания; review не может затереть своё evidence', async () => withHome(async home => {
  const storeHome = await seed(home);
  const input = await artifact(home, 'analysis.json', await analyze(storeHome));
  const basis = {};
  for (const name of ['tests', 'docs', 'cleanup']) basis[name] = await artifact(home, `${name}.json`, {kind: name, scope: 'fixture'});
  const basisFile = await artifact(home, 'basis.json', basis);
  const target = path.join(home, 'final.json');
  const args = [script('evaluate'), '--analysis', input.path, '--review', target, '--finality', 'final', '--final-basis', basisFile.path];
  await exec(process.execPath, args);
  assert.equal(JSON.parse(await readFile(target, 'utf8')).finality, 'FINAL');
  await rm(target);
  await writeFile(basis.cleanup.path, 'нарушен cleanup receipt');
  await assert.rejects(exec(process.execPath, args), error => error.code === 2 && /EVIDENCE_HASH_MISMATCH/.test(error.stderr));
  await assert.rejects(stat(target), {code: 'ENOENT'});
  await assert.rejects(exec(process.execPath, [script('evaluate'), '--analysis', input.path, '--review', input.path]), error => error.code === 2 && /OUTPUT_OVERWRITES_EVIDENCE/.test(error.stderr));
  assert.equal(hash(await readFile(input.path)), input.sha256);
}));

test('v2-метрики: дубли, избыточные чтения, узкие места, ошибки, usage, внешние сервисы, шаги', async () => withHome(async home => {
  const storeHome = path.join(home, 'store');
  setEnabled(true, storeHome);
  const store = await openTelemetry({home: storeHome});
  const trace = alias('ses-v2\0msg_1');
  const readArgs = alias('ses-v2\0read\0{"path":"a.md"}');
  try {
    store.bind({sessionHash: alias('ses-v2'), taskId: '28554', phase: 'analysis', evidenceRef: 'test:v2-metrics'});
    for (let index = 0; index < 3; index++) {
      store.record({sessionId: 'ses-v2', kind: 'tool', category: 'read', status: 'ok', durationMs: 10 + index, callHash: alias('c-read-' + index), pairing: 'COMPLETE',
        traceHash: trace, messageHash: alias('msg_1'), argHash: readArgs, shapeHash: alias('read\0path')});
    }
    store.record({sessionId: 'ses-v2', kind: 'tool', category: 'web', status: 'error', durationMs: 100, callHash: alias('c-web'), pairing: 'COMPLETE',
      traceHash: trace, argHash: alias('ses-v2\0webfetch\0figma'), shapeHash: alias('webfetch\0url'), service: 'figma'});
    store.record({sessionId: 'ses-v2', kind: 'model', category: 'other', status: 'ok', durationMs: 500, callHash: alias('c-m1'), pairing: 'COMPLETE',
      traceHash: trace, messageHash: alias('msg_1'), service: 'llm', tokensIn: 1000, tokensOut: 200, costMicros: 150});
    store.record({sessionId: 'ses-v2', kind: 'model', category: 'other', status: 'ok', durationMs: 1500, callHash: alias('c-m2'), pairing: 'COMPLETE',
      traceHash: alias('ses-v2\0msg_2'), messageHash: alias('msg_2'), service: 'llm', tokensIn: 500, tokensOut: 50, costMicros: 75});
  } finally { store.close(); }
  setEnabled(false, storeHome);
  const analysis = await analyze(storeHome, 'ses-v2');
  const metrics = analysis.observations;
  assert.equal(metrics.duplicates.count, 2);
  assert.equal(metrics.duplicates.byArgHash.length, 1);
  assert.equal(metrics.redundant_reads.count, 2);
  const modelBottleneck = metrics.bottlenecks.find(item => item.key === 'model');
  assert.equal(modelBottleneck.n, 2);
  assert.equal(modelBottleneck.p50, 1000);
  const webErrors = metrics.error_rate.find(item => item.key.startsWith('web:'));
  assert.equal(webErrors.total, 1);
  assert.equal(webErrors.errors, 1);
  assert.equal(metrics.usage_totals.tokens_in, 1500);
  assert.equal(metrics.usage_totals.tokens_out, 250);
  assert.equal(metrics.usage_totals.cost_micros, 225);
  const figma = metrics.external_access.find(item => item.service === 'figma');
  assert.equal(figma.total, 1);
  assert.equal(figma.errors, 1);
  const llm = metrics.external_access.find(item => item.service === 'llm');
  assert.equal(llm.total, 2);
  const steps = metrics.steps_per_task.find(item => item.taskId === '28554');
  assert.equal(steps.steps, 6);
  const chain = metrics.call_chains.find(item => item.traceHash === trace);
  assert.equal(chain.spans, 5);
}));

test('offline-снапшот: usage без model-событий NOT_OBSERVED, усечённый срез помечен', async () => withHome(async home => {
  const {analyzeObservations} = await import('file:///' + path.join(root, 'scripts', 'agent-telemetry', 'analyze.mjs').replace(/\\/g, '/'));
  const snapshot = {
    sessions: [{sessionHash: alias('s1'), taskId: '1', phase: 'analysis', boundAt: null, bindEvidenceSha256: null}],
    events: [
      // Одинаковые args разных сессий дают РАЗНЫЕ arg_hash (соль сессии в observer),
      // поэтому меж-сессионных дублей по конструкции не бывает.
      {sessionHash: alias('s1'), kind: 'tool', category: 'read', status: 'ok', createdAt: new Date().toISOString(), argHash: alias('s1\0read\0same-args')},
      {sessionHash: alias('s2'), kind: 'tool', category: 'read', status: 'ok', createdAt: new Date().toISOString(), argHash: alias('s2\0read\0same-args')}
    ],
    truncated: true
  };
  const analysis = analyzeObservations(snapshot, {days: 1});
  assert.equal(analysis.observations.usage_totals.status, 'NOT_OBSERVED');
  assert.equal(analysis.observations.duplicates.count, 0);
  assert.equal(analysis.observations.truncated, true);
  assert.ok(analysis.notes.some(note => note.includes('усечён')));
}));
