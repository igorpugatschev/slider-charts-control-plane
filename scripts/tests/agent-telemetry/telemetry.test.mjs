import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync, statSync, existsSync, mkdirSync, symlinkSync, readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {openTelemetry, setEnabled, isEnabled, alias, TELEMETRY_EVENT_LIMIT_BYTES} from '../../agent-telemetry/telemetry.mjs';

async function withHome(run, {enabled = true} = {}) {
  const base = new URL('../../../.reports/agent-telemetry/tests/', import.meta.url);
  mkdirSync(base, {recursive: true});
  const home = mkdtempSync(path.join(fileURLToPath(base), 'store-'));
  if (enabled) setEnabled(true, home);
  try {
    await run(home);
  } finally {
    rmSync(home, {recursive: true, force: true});
  }
}

test('телеметрия выключена по умолчанию и не создаёт базу', async () => {
  await withHome(async home => {
    assert.equal(isEnabled(home), false);
    assert.equal(await openTelemetry({home, create: true}).then(store => store ?? null), null);
    setEnabled(true, home);
    assert.equal(isEnabled(home), true);
    const store = await openTelemetry({home, create: true});
    assert.ok(store);
    try {
      const health = store.health();
      assert.equal(health.enabled, true);
      assert.equal(health.userVersion, 2);
      assert.equal(health.events, 0);
      if (process.platform !== 'win32') assert.equal(statSync(home).mode & 0o777, 0o700);
      else assert.equal(health.permissions, 'ACL_NOT_QUALIFIED');
    } finally {
      store.close();
    }
  }, {enabled: false});
});

test('события хранят псевдонимы и не принимают запрещённые поля', async () => {
  await withHome(async home => {
    setEnabled(true, home);
    const store = await openTelemetry({home, create: true});
    try {
      const recorded = store.record({
        sessionId: 'ses-1', kind: 'tool', category: 'read', status: 'ok',
        durationMs: 12, source: '/repo/scripts/bitrix-context.mjs', detail: 'ok'
      });
      assert.equal(recorded.sessionHash, alias('ses-1'));
      assert.match(recorded.sessionHash, /^[a-f0-9]{64}$/);
      assert.match(recorded.sourceHash, /^[a-f0-9]{64}$/);
      assert.notEqual(recorded.sourceHash, '/repo/scripts/bitrix-context.mjs');

      assert.throws(
        () => store.record({sessionId: 'ses-1', kind: 'tool', category: 'read', status: 'ok', prompt: 'текст задания'}),
        error => error.code === 'EVENT_FORBIDDEN_FIELDS'
      );
      assert.throws(
        () => store.record({sessionId: 'ses-1', kind: 'tool', category: 'read', status: 'ok', detail: 'x'.repeat(TELEMETRY_EVENT_LIMIT_BYTES)}),
        error => error.code === 'EVENT_TOO_LARGE'
      );
    } finally {
      store.close();
    }
  });
});

test('bind сессии одноразовый и требует допустимую фазу', async () => {
  await withHome(async home => {
    setEnabled(true, home);
    const store = await openTelemetry({home, create: true});
    try {
      assert.throws(
        () => store.bind({sessionHash: alias('ses-1'), taskId: '28554', phase: 'random-phase'}),
        error => error.code === 'BIND_PHASE_UNKNOWN'
      );
      const bound = store.bind({sessionHash: alias('ses-1'), taskId: '28554', phase: 'context-review', evidenceRef: 'bitrix:28554'});
      assert.equal(bound.phase, 'context-review');
      assert.match(bound.bindEvidenceSha256, /^[a-f0-9]{64}$/);
      assert.throws(
        () => store.bind({sessionHash: alias('ses-1'), taskId: '28554', phase: 'product-testing', evidenceRef: 'run:2'}),
        error => error.code === 'BIND_ALREADY_DONE'
      );
      assert.throws(() => store.bind({sessionHash: alias('ses-2'), phase: 'analysis'}), error => error.code === 'BIND_TASK_MISSING');
    } finally {
      store.close();
    }
  });
});

test('report разделяет привязанные и непривязанные сессии', async () => {
  await withHome(async home => {
    setEnabled(true, home);
    const store = await openTelemetry({home, create: true});
    try {
      store.bind({sessionHash: alias('ses-bound'), taskId: '28554', phase: 'product-testing', evidenceRef: 'run:1'});
      store.record({sessionId: 'ses-bound', kind: 'tool', category: 'read', status: 'ok', durationMs: 5});
      store.record({sessionId: 'ses-free', kind: 'tool', category: 'read', status: 'ok', durationMs: 7});
      const report = store.report({days: 7});
      const bound = report.sessions.find(item => item.sessionHash === alias('ses-bound'));
      const free = report.sessions.find(item => item.sessionHash === alias('ses-free'));
      assert.equal(bound.association, 'VERIFIED_STAGE');
      assert.equal(bound.phase, 'product-testing');
      assert.equal(free.association, 'UNBOUND');
      assert.equal(report.totals.events, 2);
    } finally {
      store.close();
    }
  });
});

test('maintain удаляет старые события и не трогает свежие', async () => {
  await withHome(async home => {
    setEnabled(true, home);
    const store = await openTelemetry({home, create: true});
    try {
      store.record({sessionId: 'ses-1', kind: 'tool', category: 'read', status: 'ok'});
      store.db.prepare("UPDATE events SET created_at = '2020-01-01T00:00:00.000Z'").run();
      const result = store.maintain();
      assert.equal(result.removed, 1);
      assert.equal(store.health().events, 0);
    } finally {
      store.close();
    }
  });
});

test('каталог-симлинк отклоняется', async t => {
  await withHome(async home => {
    const real = path.join(home, 'real');
    const link = path.join(home, 'link');
    const {mkdirSync, symlinkSync} = await import('node:fs');
    mkdirSync(real);
    try { symlinkSync(real, link); }
    catch (error) {
      // Windows без Developer Mode: symlink недоступен без привилегий.
      if (['EPERM', 'EACCES', 'ENOSYS', 'UNKNOWN'].includes(error.code)) { t.skip(`symlink недоступен: ${error.code}`); return; }
      throw error;
    }
    assert.throws(() => setEnabled(true, link), error => error.code === 'HOME_IS_SYMLINK');
  });
});

test('выключенный observer не создаёт даже каталог, create:false не создаёт базу', async () => {
  await withHome(async home => {
    const absent = path.join(home, 'absent');
    assert.equal(await openTelemetry({home: absent}), null);
    assert.equal(existsSync(absent), false);
    assert.equal(await openTelemetry({home, create: false}), null);
    assert.equal(existsSync(path.join(home, 'events.sqlite3')), false);
  });
});

test('allowlist отклоняет вложенный payload, произвольные категории и пропущенную сессию', async () => {
  await withHome(async home => {
    const store = await openTelemetry({home});
    try {
      for (const event of [
        {sessionId: 's', kind: 'tool', payload: {token: 'secret-canary'}},
        {sessionId: 's', kind: 'tool', category: 'secret-canary'},
        {sessionId: 's', kind: 'secret-canary'},
        {kind: 'tool'},
        {sessionHash: 'not-a-hash', kind: 'tool'}
      ]) assert.throws(() => store.record(event), error => error.code.startsWith('EVENT_'));
      assert.equal(store.health().events, 0);
    } finally { store.close(); }
  });
});

test('prune по умолчанию не меняет ни события, ни файл базы', async () => {
  await withHome(async home => {
    const store = await openTelemetry({home});
    try {
      store.record({sessionId: 's', kind: 'tool'});
      store.db.prepare("UPDATE events SET created_at = '2020-01-01T00:00:00.000Z'").run();
      const before = readFileSync(path.join(home, 'events.sqlite3'));
      const result = store.prune();
      assert.equal(result.dryRun, true);
      assert.equal(result.eligible, 1);
      assert.deepEqual(readFileSync(path.join(home, 'events.sqlite3')), before);
      assert.equal(store.health().events, 1);
      assert.equal(store.prune({apply: true}).removed, 1);
    } finally { store.close(); }
  });
});

test('config и WAL симлинки и synced home отклоняются', async t => {
  await withHome(async home => {
    const target = path.join(home, 'target');
    writeFileSync(target, '{"schema_version":1,"enabled":true}');
    const nested = path.join(home, 'nested');
    mkdirSync(nested);
    // Проверка synced home не зависит от symlink и выполняется всегда.
    assert.throws(() => setEnabled(true, path.join(home, 'OneDrive', 'telemetry')), error => error.code === 'HOME_NOT_LOCAL');
    try {
      symlinkSync(target, path.join(nested, 'config.json'));
      symlinkSync(target, path.join(home, 'events.sqlite3-wal'));
    } catch (error) {
      // Windows без Developer Mode: symlink недоступен без привилегий.
      if (['EPERM', 'EACCES', 'ENOSYS', 'UNKNOWN'].includes(error.code)) { t.skip(`symlink недоступен: ${error.code}`); return; }
      throw error;
    }
    assert.throws(() => setEnabled(true, nested), error => error.code === 'FILE_IS_SYMLINK');
    await assert.rejects(openTelemetry({home}), error => error.code === 'FILE_IS_SYMLINK');
  });
});

test('неизвестная версия schema отвергается без перезаписи базы', async () => {
  await withHome(async home => {
    const database = path.join(home, 'events.sqlite3');
    const db = new DatabaseSync(database);
    try { db.exec('PRAGMA user_version = 99'); } finally { db.close(); }
    const before = readFileSync(database);
    await assert.rejects(openTelemetry({home}), error => error.code === 'SCHEMA_UNSUPPORTED');
    assert.deepEqual(readFileSync(database), before);
    await assert.rejects(openTelemetry({home, readOnly: true}), error => error.code === 'SCHEMA_UNSUPPORTED');
  });
});

test('миграция v1 в v2 поднимает user_version, добавляет колонки и сохраняет строки', async () => {
  await withHome(async home => {
    setEnabled(true, home);
    // Ручная база v1 (схема этапа 12) с одной строкой событий.
    const database = path.join(home, 'events.sqlite3');
    const db = new DatabaseSync(database);
    try {
      db.exec(`CREATE TABLE sessions (session_hash TEXT PRIMARY KEY, task_id TEXT, phase TEXT, bound_at TEXT, bind_evidence_sha256 TEXT);
        CREATE TABLE events (event_id INTEGER PRIMARY KEY AUTOINCREMENT, session_hash TEXT NOT NULL, kind TEXT NOT NULL, category TEXT NOT NULL, status TEXT,
          duration_ms INTEGER, measurement TEXT, call_hash TEXT, pairing TEXT NOT NULL, source_hash TEXT, detail_sha256 TEXT, created_at TEXT NOT NULL);
        CREATE TABLE context_versions (store_id TEXT PRIMARY KEY, format_version INTEGER NOT NULL, registered_at TEXT NOT NULL);
        CREATE TABLE slider_context_references (store_id TEXT NOT NULL, event_id TEXT NOT NULL, PRIMARY KEY (store_id, event_id));
        CREATE TABLE collector_health (id INTEGER PRIMARY KEY CHECK (id = 1), state TEXT NOT NULL, updated_at TEXT NOT NULL);
        CREATE TABLE review_annotations (annotation_id TEXT PRIMARY KEY, session_hash TEXT NOT NULL, review_sha256 TEXT NOT NULL, created_at TEXT NOT NULL);
        CREATE INDEX events_session_idx ON events(session_hash, created_at);
        PRAGMA user_version = 1;`);
      db.prepare(`INSERT INTO events (session_hash, kind, category, status, duration_ms, measurement, call_hash, pairing, created_at)
        VALUES (?, 'tool', 'read', 'ok', 5, 'hook_observed_interval', ?, 'COMPLETE', ?)`).run(alias('ses-old'), alias('call-old'), new Date().toISOString());
    } finally { db.close(); }
    // Read-only v1 открывается и читается без падения.
    const readOnly = await openTelemetry({home, readOnly: true, allowDisabled: true});
    assert.ok(readOnly);
    try { assert.equal(readOnly.health().events, 1); } finally { readOnly.close(); }
    // Writable-open выполняет миграцию.
    const store = await openTelemetry({home});
    try {
      assert.equal(store.health().userVersion, 2);
      assert.equal(store.health().events, 1);
      const columns = store.db.prepare('PRAGMA table_info(events)').all().map(row => row.name);
      for (const column of ['trace_hash','service','message_hash','agent_hash','arg_hash','shape_hash','tokens_in','tokens_out','cost_micros','model_hash'])
        assert.ok(columns.includes(column), 'колонка ' + column);
      const row = store.db.prepare('SELECT duration_ms, trace_hash FROM events').get();
      assert.equal(row.duration_ms, 5);
      assert.equal(row.trace_hash, null);
    } finally { store.close(); }
    // Повторное открытие идемпотентно.
    const again = await openTelemetry({home});
    try { assert.equal(again.health().userVersion, 2); } finally { again.close(); }
  });
});

test('v2 события model: service, корреляция, токены и стоимость; usage-kind нет', async () => {
  await withHome(async home => {
    setEnabled(true, home);
    const store = await openTelemetry({home});
    try {
      assert.equal(store.health().userVersion, 2);
      store.record({
        sessionId: 'ses-m', kind: 'model', category: 'other', status: 'ok', durationMs: 850,
        callHash: alias('call-m'), traceHash: alias('trace-1'), service: 'llm',
        messageHash: alias('msg-1'), agentHash: alias('build'), shapeHash: alias('shape-m'),
        tokensIn: 1840, tokensOut: 108, costMicros: 452, modelHash: alias('glm-5.3')
      });
      const row = store.db.prepare('SELECT * FROM events').get();
      assert.equal(row.kind, 'model');
      assert.equal(row.service, 'llm');
      assert.equal(row.trace_hash, alias('trace-1'));
      assert.equal(row.message_hash, alias('msg-1'));
      assert.equal(row.tokens_in, 1840);
      assert.equal(row.tokens_out, 108);
      assert.equal(row.cost_micros, 452);
      assert.equal(row.model_hash, alias('glm-5.3'));
      // Неверные значения отвергаются типизированно.
      assert.throws(() => store.record({sessionId: 's', kind: 'model', service: 'not-a-service'}), error => error.code === 'EVENT_ENUM_INVALID');
      assert.throws(() => store.record({sessionId: 's', kind: 'usage'}), error => error.code === 'EVENT_ENUM_INVALID');
      assert.throws(() => store.record({sessionId: 's', kind: 'model', service: 'llm', tokensIn: -5}), error => error.code === 'EVENT_TYPE_INVALID');
      assert.throws(() => store.record({sessionId: 's', kind: 'model', service: 'llm', traceHash: 'zz'}), error => error.code === 'EVENT_TYPE_INVALID');
    } finally { store.close(); }
  });
});

test('отчёт days не включает старые события в totals или сессионные счётчики', async () => {
  await withHome(async home => {
    const store = await openTelemetry({home});
    try {
      store.record({sessionId: 'old', kind: 'tool'});
      store.db.prepare("UPDATE events SET created_at = '2020-01-01T00:00:00.000Z'").run();
      store.record({sessionId: 'new', kind: 'tool'});
      const report = store.report({days: 1});
      assert.equal(report.totals.events, 1);
      assert.equal(report.sessions.some(s => s.sessionHash === alias('old')), false);
      assert.throws(() => store.report({days: -1}), error => error.code === 'REPORT_RANGE_INVALID');
    } finally { store.close(); }
  });
});
