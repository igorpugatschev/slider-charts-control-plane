import fs from 'node:fs';
import {createHash, randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {homedir} from 'node:os';
import path from 'node:path';
import {localHome, regularFile, protect, readConfig, TelemetryError} from './storage-policy.mjs';

export {TelemetryError};
export const TELEMETRY_CONTRACT = 'slider-diagram-agent-telemetry-v2';
export const TELEMETRY_EVENT_LIMIT_BYTES = 4096;
export const TELEMETRY_RETENTION_DAYS = 30;
export const TELEMETRY_DATABASE_LIMIT_BYTES = 100 * 1024 * 1024;
export const TELEMETRY_PHASES = Object.freeze([
  'context-review', 'product-testing', 'post-fix-regression', 'release-regression',
  'analysis', 'implementation', 'verification', 'publication-review'
]);
const HASH = /^[a-f0-9]{64}$/;
const EVENT_FIELDS = new Set(['sessionId', 'sessionHash', 'kind', 'category', 'status', 'durationMs', 'source', 'detail', 'callHash', 'pairing',
  'traceHash', 'service', 'messageHash', 'agentHash', 'argHash', 'shapeHash', 'tokensIn', 'tokensOut', 'costMicros', 'modelHash']);
const CATEGORIES = ['read', 'write', 'shell', 'search', 'web', 'skill', 'memory', 'other'];
const STATUSES = ['ok', 'error', 'cancelled', 'incomplete', 'not_observed'];
const KINDS = ['tool', 'skill', 'collector', 'model'];
export const TELEMETRY_SERVICES = Object.freeze(['bitrix', 'yandex-wiki', 'figma', 'llm', 'web']);
// Колонки v2: корреляция (trace/message/agent), хэши входов, LLM-метрики.
const V2_COLUMNS = ['trace_hash', 'service', 'message_hash', 'agent_hash', 'arg_hash', 'shape_hash', 'tokens_in', 'tokens_out', 'cost_micros', 'model_hash'];

const SCHEMA = `
CREATE TABLE IF NOT EXISTS sessions (
  session_hash TEXT PRIMARY KEY, task_id TEXT, phase TEXT, bound_at TEXT, bind_evidence_sha256 TEXT
);
CREATE TABLE IF NOT EXISTS events (
  event_id INTEGER PRIMARY KEY AUTOINCREMENT, session_hash TEXT NOT NULL,
  kind TEXT NOT NULL, category TEXT NOT NULL, status TEXT,
  duration_ms INTEGER, measurement TEXT, call_hash TEXT, pairing TEXT NOT NULL,
  source_hash TEXT, detail_sha256 TEXT, created_at TEXT NOT NULL,
  trace_hash TEXT, service TEXT, message_hash TEXT, agent_hash TEXT,
  arg_hash TEXT, shape_hash TEXT, tokens_in INTEGER, tokens_out INTEGER,
  cost_micros INTEGER, model_hash TEXT
);
CREATE TABLE IF NOT EXISTS context_versions (
  store_id TEXT PRIMARY KEY, format_version INTEGER NOT NULL, registered_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS slider_context_references (
  store_id TEXT NOT NULL, event_id TEXT NOT NULL, PRIMARY KEY (store_id, event_id)
);
CREATE TABLE IF NOT EXISTS collector_health (
  id INTEGER PRIMARY KEY CHECK (id = 1), state TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS review_annotations (
  annotation_id TEXT PRIMARY KEY, session_hash TEXT NOT NULL, review_sha256 TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS events_session_idx ON events(session_hash, created_at);
`;

export function telemetryHome(env = process.env) {
  return env.SLIDER_DIAGRAM_TELEMETRY_HOME ?? path.join(homedir(), '.local', 'state', 'slider-diagram-agent-telemetry');
}

// Псевдонимизация не является анонимизацией. Содержимое в базу не передаётся.
export function alias(value) { return createHash('sha256').update(String(value)).digest('hex'); }
export function forbiddenFields(payload) { return Object.keys(payload ?? {}).filter(key => !EVENT_FIELDS.has(key)); }
export function isEnabled(home = telemetryHome()) { return readConfig(home).enabled; }

export function setEnabled(enabled, home = telemetryHome()) {
  if (typeof enabled !== 'boolean') throw new TelemetryError('CONFIG_INVALID');
  const resolved = localHome(home, {create: true});
  readConfig(resolved);
  const config = {schema_version: 1, enabled};
  const file = path.join(resolved, 'config.json');
  const temporary = path.join(resolved, `.config-${randomUUID()}`);
  try {
    fs.writeFileSync(temporary, JSON.stringify(config, null, 2) + '\n', {flag: 'wx', mode: 0o600});
    fs.renameSync(temporary, file);
  } finally { if (fs.existsSync(temporary)) fs.unlinkSync(temporary); }
  protect(file);
  return config;
}

export function storageBytes(home) {
  return ['events.sqlite3', 'events.sqlite3-wal', 'events.sqlite3-shm'].reduce((sum, name) => sum + (regularFile(path.join(home, name))?.size ?? 0), 0);
}

export async function openTelemetry({home = telemetryHome(), create = true, readOnly = false, allowDisabled = false} = {}) {
  const config = readConfig(home);
  if (!config.enabled && !allowDisabled) return null;
  home = localHome(home);
  const database = path.join(home, 'events.sqlite3');
  for (const suffix of ['', '-wal', '-shm']) regularFile(database + suffix);
  if ((!create || readOnly) && !fs.existsSync(database)) return null;
  if (!readOnly) {
    localHome(home, {create: true});
    if (!fs.existsSync(database)) fs.closeSync(fs.openSync(database, 'ax', 0o600));
    protect(database);
  }
  if (storageBytes(home) >= TELEMETRY_DATABASE_LIMIT_BYTES) throw new TelemetryError('DATABASE_LIMIT');
  const db = new DatabaseSync(database, {readOnly});
  try {
    const version = Number(db.prepare('PRAGMA user_version').get().user_version);
    if (![0, 1, 2].includes(version) || (version === 0 && readOnly)) throw new TelemetryError('SCHEMA_UNSUPPORTED');
    if (!readOnly) {
      db.exec('PRAGMA busy_timeout = 50');
      db.exec('PRAGMA journal_mode = WAL');
      db.exec('PRAGMA synchronous = FULL');
      db.exec('PRAGMA wal_autocheckpoint = 32');
      db.exec('PRAGMA journal_size_limit = 1048576');
      db.exec('PRAGMA max_page_count = 12288');
      if (version === 1) {
        // In-place миграция v1 -> v2: только добавление nullable-колонок, одной транзакцией.
        const INTEGER_V2_COLUMNS = new Set(['tokens_in', 'tokens_out', 'cost_micros']);
        db.exec('BEGIN IMMEDIATE');
        try {
          for (const column of V2_COLUMNS) db.exec(`ALTER TABLE events ADD COLUMN ${column} ${INTEGER_V2_COLUMNS.has(column) ? 'INTEGER' : 'TEXT'}`);
          db.exec('PRAGMA user_version = 2');
          db.exec('COMMIT');
        } catch (error) { db.exec('ROLLBACK'); throw error; }
      }
      db.exec(SCHEMA);
      db.exec('PRAGMA user_version = 2');
      for (const suffix of ['', '-wal', '-shm']) protect(database + suffix);
    }
    return new TelemetryStore({home, db, readOnly});
  } catch (error) { db.close(); throw error; }
}

function sessionHashOf(event) {
  const hash = event.sessionHash ?? (typeof event.sessionId === 'string' && event.sessionId ? alias(event.sessionId) : null);
  if (!hash || !HASH.test(hash)) throw new TelemetryError('EVENT_SESSION_INVALID');
  return hash;
}

function range(days) {
  if (!Number.isInteger(days) || days < 1 || days > TELEMETRY_RETENTION_DAYS) throw new TelemetryError('REPORT_RANGE_INVALID');
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

export class TelemetryStore {
  constructor({home, db, readOnly = false}) { this.home = home; this.db = db; this.readOnly = readOnly; }

  #write(run) {
    if (this.readOnly) throw new TelemetryError('STORE_READ_ONLY');
    if (!isEnabled(this.home)) throw new TelemetryError('TELEMETRY_DISABLED');
    this.db.exec('BEGIN IMMEDIATE');
    try {
      // Резерв больше максимальной небольшой транзакции; pinned reader не наращивает WAL бесконечно.
      if (storageBytes(this.home) + 1024 * 1024 >= TELEMETRY_DATABASE_LIMIT_BYTES) throw new TelemetryError('DATABASE_LIMIT');
      const result = run();
      this.db.exec('COMMIT');
      return result;
    } catch (error) { this.db.exec('ROLLBACK'); throw error; }
  }

  record(event) {
    const bad = forbiddenFields(event);
    if (bad.length) throw new TelemetryError('EVENT_FORBIDDEN_FIELDS');
    if (Buffer.byteLength(JSON.stringify(event)) > TELEMETRY_EVENT_LIMIT_BYTES) throw new TelemetryError('EVENT_TOO_LARGE');
    if (['source', 'detail'].some(key => event[key] !== undefined && typeof event[key] !== 'string')) throw new TelemetryError('EVENT_TYPE_INVALID');
    const sessionHash = sessionHashOf(event);
    const kind = event.kind ?? 'tool';
    const category = event.category ?? 'other';
    const status = event.status ?? null;
    if (!KINDS.includes(kind) || !CATEGORIES.includes(category) || (status !== null && !STATUSES.includes(status))) throw new TelemetryError('EVENT_ENUM_INVALID');
    if (event.callHash != null && !HASH.test(event.callHash)) throw new TelemetryError('EVENT_CALL_INVALID');
    if (event.service != null && !TELEMETRY_SERVICES.includes(event.service)) throw new TelemetryError('EVENT_ENUM_INVALID');
    for (const key of ['traceHash', 'messageHash', 'agentHash', 'argHash', 'shapeHash', 'modelHash']) {
      if (event[key] != null && !HASH.test(event[key])) throw new TelemetryError('EVENT_TYPE_INVALID');
    }
    const integerField = value => value == null ? null : (Number.isInteger(value) && value >= 0 ? value : undefined);
    const tokensIn = integerField(event.tokensIn);
    const tokensOut = integerField(event.tokensOut);
    const costMicros = integerField(event.costMicros);
    if ([tokensIn, tokensOut, costMicros].includes(undefined)) throw new TelemetryError('EVENT_TYPE_INVALID');
    const complete = event.pairing === 'COMPLETE' && event.callHash && Number.isFinite(event.durationMs) && event.durationMs >= 0;
    const durationMs = complete ? Math.round(event.durationMs) : null;
    const sourceHash = typeof event.source === 'string' ? alias(event.source) : null;
    const detailSha256 = typeof event.detail === 'string' ? alias(event.detail) : null;
    return this.#write(() => {
      const result = this.db.prepare(`INSERT INTO events
        (session_hash, kind, category, status, duration_ms, measurement, call_hash, pairing, source_hash, detail_sha256, created_at,
         trace_hash, service, message_hash, agent_hash, arg_hash, shape_hash, tokens_in, tokens_out, cost_micros, model_hash)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        sessionHash, kind, category, status, durationMs, complete ? 'hook_observed_interval' : null,
        event.callHash ?? null, complete ? 'COMPLETE' : 'INCOMPLETE', sourceHash, detailSha256, new Date().toISOString(),
        event.traceHash ?? null, event.service ?? null, event.messageHash ?? null, event.agentHash ?? null,
        event.argHash ?? null, event.shapeHash ?? null, tokensIn, tokensOut, costMicros, event.modelHash ?? null
      );
      this.db.prepare("INSERT INTO collector_health (id, state, updated_at) VALUES (1, 'OK', ?) ON CONFLICT(id) DO UPDATE SET state = 'OK', updated_at = excluded.updated_at").run(new Date().toISOString());
      return {eventId: Number(result.lastInsertRowid), sessionHash, sourceHash, kind};
    });
  }

  bind({sessionHash, taskId, phase, evidenceRef}) {
    if (!sessionHash || !HASH.test(sessionHash)) throw new TelemetryError('BIND_SESSION_MISSING');
    if (!TELEMETRY_PHASES.includes(phase)) throw new TelemetryError('BIND_PHASE_UNKNOWN');
    if (typeof taskId !== 'string' || !/^\d+$/.test(taskId)) throw new TelemetryError('BIND_TASK_MISSING');
    if (typeof evidenceRef !== 'string' || !evidenceRef.trim() || evidenceRef.length > 2048) throw new TelemetryError('BIND_EVIDENCE_MISSING');
    return this.#write(() => {
      if (this.session(sessionHash)) throw new TelemetryError('BIND_ALREADY_DONE');
      const bindEvidenceSha256 = alias(evidenceRef);
      this.db.prepare('INSERT INTO sessions (session_hash, task_id, phase, bound_at, bind_evidence_sha256) VALUES (?, ?, ?, ?, ?)')
        .run(sessionHash, taskId, phase, new Date().toISOString(), bindEvidenceSha256);
      return {sessionHash, taskId, phase, bindEvidenceSha256};
    });
  }

  session(sessionHash) {
    const row = this.db.prepare('SELECT * FROM sessions WHERE session_hash = ?').get(sessionHash);
    return row ? {sessionHash: row.session_hash, taskId: row.task_id, phase: row.phase, boundAt: row.bound_at, bindEvidenceSha256: row.bind_evidence_sha256} : null;
  }

  report({days = 7} = {}) {
    const since = range(days);
    const byKind = this.db.prepare('SELECT kind, COUNT(*) AS count FROM events WHERE created_at >= ? GROUP BY kind ORDER BY kind').all(since);
    const rows = this.db.prepare(`SELECT e.session_hash, s.task_id, s.phase, COUNT(*) AS events
      FROM events AS e LEFT JOIN sessions AS s ON s.session_hash = e.session_hash
      WHERE e.created_at >= ? GROUP BY e.session_hash ORDER BY e.session_hash`).all(since);
    return {
      contract: TELEMETRY_CONTRACT, days, from: since, to: new Date().toISOString(),
      totals: {events: byKind.reduce((sum, row) => sum + Number(row.count), 0), byKind},
      sessions: rows.map(row => ({sessionHash: row.session_hash, taskId: row.task_id ?? null, phase: row.phase ?? null, events: Number(row.events), association: row.task_id ? 'VERIFIED_STAGE' : 'UNBOUND'}))
    };
  }

  observations({sessionHash, days = 7}) {
    if (!HASH.test(sessionHash)) throw new TelemetryError('EVENT_SESSION_INVALID');
    const from = range(days);
    const events = this.db.prepare('SELECT * FROM events WHERE session_hash = ? AND created_at >= ? ORDER BY event_id LIMIT 10001').all(sessionHash, from);
    return {contract: TELEMETRY_CONTRACT, session: this.session(sessionHash), sessionHash, from, to: new Date().toISOString(), events: events.slice(0, 10000), truncated: events.length > 10000};
  }

  registerReference({storeId, eventId}) {
    if (!/^[a-f0-9-]{36}$/.test(storeId ?? '') || !/^[a-f0-9-]{36}$/.test(eventId ?? '')) throw new TelemetryError('CONTEXT_REFERENCE_INVALID');
    return this.#write(() => {
      const result = this.db.prepare('INSERT OR IGNORE INTO slider_context_references (store_id, event_id) VALUES (?, ?)').run(storeId, eventId);
      this.db.prepare('INSERT OR IGNORE INTO context_versions (store_id, format_version, registered_at) VALUES (?, 1, ?)').run(storeId, new Date().toISOString());
      return {storeId, eventId, replayed: result.changes === 0};
    });
  }

  prune({apply = false} = {}) {
    const cutoff = range(TELEMETRY_RETENTION_DAYS);
    const eligible = Number(this.db.prepare('SELECT COUNT(*) AS n FROM events WHERE created_at < ?').get(cutoff).n);
    if (!apply) return {dryRun: true, eligible, removed: 0, retentionDays: TELEMETRY_RETENTION_DAYS};
    const result = this.#write(() => this.db.prepare('DELETE FROM events WHERE event_id IN (SELECT event_id FROM events WHERE created_at < ? LIMIT 200)').run(cutoff));
    return {dryRun: false, eligible, removed: Number(result.changes), remaining: Math.max(0, eligible - Number(result.changes)), retentionDays: TELEMETRY_RETENTION_DAYS};
  }

  maintain() {
    const result = this.prune({apply: true});
    const checkpoint = this.db.prepare('PRAGMA wal_checkpoint(PASSIVE)').get();
    return {...result, checkpoint};
  }

  health() {
    return {contract: TELEMETRY_CONTRACT, enabled: isEnabled(this.home), events: Number(this.db.prepare('SELECT COUNT(*) AS n FROM events').get().n), sessions: Number(this.db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n), references: Number(this.db.prepare('SELECT COUNT(*) AS n FROM slider_context_references').get().n), bytes: storageBytes(this.home), userVersion: Number(this.db.prepare('PRAGMA user_version').get().user_version), permissions: process.platform === 'win32' ? 'ACL_NOT_QUALIFIED' : 'POSIX_700_600'};
  }

  close() { this.db.close(); }
}
