// Этап 13 плана source-intake-memory-telemetry: анализ сохранённых наблюдений.
// Чистая функция работает по JSON-наблюдениям; CLI дополнительно читает
// локальную SQLite в read-only режиме, не включая сбор и не создавая store.
//
// Правила этапа 13, закреплённые здесь:
// - анализ обращается только к наблюдениям, не к содержимому задач (13.2);
// - счётчики, интервалы и факт загрузки skill — наблюдения, а не оценка
//   качества или compliance (13.8);
// - интервал между callback-ами — наблюдение, не чистое время инструмента;
//   это отражено в имени поля observed_intervals (12.4);
// - смешанная/непривязанная сессия только классифицируется (association),
//   вывод качества из неё делает evaluate.mjs невозможным (13.5).

import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

export const ANALYSIS_CONTRACT = 'slider-diagram-agent-telemetry-analysis-v1';
export const ASSOCIATIONS = ['VERIFIED_STAGE', 'UNBOUND', 'MIXED_SESSION', 'EMPTY'];

// Внешний JSON не получает доступа к содержимому задач. Неизвестные поля
// не проецируются в анализ; известные поля с содержимым отвергаются.
const FORBIDDEN_FIELDS = ['prompt', 'response', 'command', 'arguments', 'fileContent', 'stack', 'token', 'chat', 'description'];

export class AnalysisError extends Error {
  constructor(code, message) {
    super(message || code);
    this.name = 'AnalysisError';
    this.code = code;
  }
}

const sha256Hex = (value) => createHash('sha256').update(value).digest('hex');

// Псевдоним сессии. Алгоритм сознательно совпадает с alias() telemetry.mjs
// (sha256 от строки): нехешированный --session сопоставляется с session_hash
// store без импорта модуля основного исполнителя.
export function sessionAlias(value) {
  return sha256Hex(String(value ?? ''));
}

function resolveSessionHash(value) {
  if (typeof value !== 'string' || value.length === 0) return null;
  return /^[0-9a-f]{64}$/.test(value) ? value : sessionAlias(value);
}

// Детерминированная канонизация: ключи сортируются, undefined отбрасываются.
// generated_at в id не входит: идентичность снимка не зависит от времени.
function canonical(value) {
  if (value === undefined) return 'null';
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  const keys = Object.keys(value).filter(key => value[key] !== undefined).sort();
  return `{${keys.map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
}

const str = (value) => {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  return text.length > 0 ? text : null;
};

const num = (value) => (Number.isFinite(value) ? Math.round(value) : null);

function parseDate(value, where) {
  const date = new Date(String(value));
  if (value === undefined || value === null || String(value).trim() === '' || Number.isNaN(date.getTime())) {
    throw new AnalysisError('SNAPSHOT_INVALID_DATE', `${where}: created_at должен быть ISO-датой`);
  }
  return date;
}

function assertNoForbiddenFields(raw, where) {
  const bad = FORBIDDEN_FIELDS.filter(key => raw && typeof raw === 'object' && Object.hasOwn(raw, key));
  if (bad.length) throw new AnalysisError('SNAPSHOT_FORBIDDEN_FIELDS', `${where}: запрещённые поля ${bad.join(',')}`);
}

// Нормализация снимка. Поддержаны два формата:
// 1) {sessions: [], events: []} — явный снимок/дамп;
// 2) результат TelemetryStore.observations({sessionHash, days}):
//    {contract, session: {...}|null, sessionHash, from, to, events: [...], truncated}.
// Обрезка (truncated) и непривязанность (session=null) не считаются полнотой:
// они явно переносятся в анализ, а не интерпретируются как полный срез.
export function normalizeSnapshot(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new AnalysisError('SNAPSHOT_INVALID', 'снимок должен быть JSON-объектом');
  }
  let rawSessions;
  let rawEvents;
  let truncated = raw.truncated === true;
  let sourceContract = null;
  if (Array.isArray(raw.sessions)) {
    rawSessions = raw.sessions;
    rawEvents = Array.isArray(raw.events) ? raw.events : [];
  } else {
    assertNoForbiddenFields(raw.session, 'session');
    rawSessions = raw.session && typeof raw.session === 'object' ? [raw.session] : [];
    rawEvents = Array.isArray(raw.events) ? raw.events : [];
    sourceContract = str(raw.contract);
  }
  const sessions = rawSessions.map((item, index) => {
    assertNoForbiddenFields(item, `sessions[${index}]`);
    return {
      sessionHash: str(item.sessionHash ?? item.session_hash) ?? (item.sessionId ?? item.session_id ? sessionAlias(item.sessionId ?? item.session_id) : null),
      taskId: str(item.taskId ?? item.task_id),
      phase: str(item.phase),
      boundAt: str(item.boundAt ?? item.bound_at),
      bindEvidenceSha256: str(item.bindEvidenceSha256 ?? item.bind_evidence_sha256)
    };
  });
  const events = rawEvents.map((item, index) => {
    assertNoForbiddenFields(item, `events[${index}]`);
    const createdAt = parseDate(item.createdAt ?? item.created_at, `events[${index}]`);
    return {
      sessionHash: str(item.sessionHash ?? item.session_hash) ?? (item.sessionId ?? item.session_id ? sessionAlias(item.sessionId ?? item.session_id) : null),
      kind: str(item.kind)?.toLowerCase() ?? 'other',
      category: str(item.category ?? item.category_name)?.toLowerCase() ?? 'other',
      status: str(item.status)?.toLowerCase(),
      durationMs: num(item.durationMs ?? item.duration_ms),
      measurement: str(item.measurement),
      pairing: str(item.pairing)?.toUpperCase(),
      callHash: str(item.callHash ?? item.call_hash),
      eventId: str(item.eventId ?? item.event_id),
      sourceHash: str(item.sourceHash ?? item.source_hash),
      detailSha256: str(item.detailSha256 ?? item.detail_sha256),
      // v2: корреляция, сервисы, хэши входов, LLM-метрики.
      traceHash: str(item.traceHash ?? item.trace_hash),
      service: str(item.service),
      messageHash: str(item.messageHash ?? item.message_hash),
      agentHash: str(item.agentHash ?? item.agent_hash),
      argHash: str(item.argHash ?? item.arg_hash),
      shapeHash: str(item.shapeHash ?? item.shape_hash),
      tokensIn: num(item.tokensIn ?? item.tokens_in),
      tokensOut: num(item.tokensOut ?? item.tokens_out),
      costMicros: num(item.costMicros ?? item.cost_micros),
      modelHash: str(item.modelHash ?? item.model_hash),
      // Необязательная по-событийная явная атрибуция (будущие версии store).
      taskId: str(item.taskId ?? item.task_id),
      phase: str(item.phase),
      createdAt
    };
  });
  for (const [index, session] of sessions.entries()) {
    if (!session.sessionHash) throw new AnalysisError('SNAPSHOT_SESSION_HASH_MISSING', `sessions[${index}]: нужен sessionHash`);
  }
  for (const [index, event] of events.entries()) {
    if (!event.sessionHash) throw new AnalysisError('SNAPSHOT_SESSION_HASH_MISSING', `events[${index}]: нужен sessionHash/sessionId`);
  }
  return {sessions, events, truncated, sourceContract};
}

function tally(events, field, skipNull = false) {
  const counts = new Map();
  for (const event of events) {
    const key = event[field] ?? null;
    if (skipNull && key === null) continue;
    counts.set(key ?? 'other', (counts.get(key ?? 'other') ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({name, count}))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

function median(sorted) {
  if (sorted.length === 0) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

// Верхний ближайший ранг для хвостовых перцентилей (p95/p99).
function percentileUpper(sorted, q) {
  if (sorted.length === 0) return null;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1))];
}

// v2-метрики канона: три уровня наблюдений без оценки качества.
function v2Observations(events, bindings, eventsBySession) {
  // Дубли: повторы arg_hash (соль сессии уже не даёт меж-сессионных ложных дублей).
  const argCounts = new Map();
  const readArgCounts = new Map();
  for (const event of events) {
    if (!event.argHash) continue;
    argCounts.set(event.argHash, (argCounts.get(event.argHash) ?? 0) + 1);
    if (event.category === 'read') readArgCounts.set(event.argHash, (readArgCounts.get(event.argHash) ?? 0) + 1);
  }
  const duplicatesOf = counts => {
    const rows = [...counts.entries()].filter(([, count]) => count > 1)
      .map(([argHash, count]) => ({argHash, count})).sort((left, right) => right.count - left.count);
    return {count: rows.reduce((sum, row) => sum + row.count - 1, 0), byArgHash: rows.slice(0, 50)};
  };
  // Узкие места: только COMPLETE-пары с длительностью; ключ category:shape8 | model.
  const durationGroups = new Map();
  for (const event of events) {
    if (event.pairing !== 'COMPLETE' || event.durationMs === null) continue;
    const key = event.kind === 'model' ? 'model' : `${event.category}:${event.shapeHash ? event.shapeHash.slice(0, 8) : 'plain'}`;
    if (!durationGroups.has(key)) durationGroups.set(key, []);
    durationGroups.get(key).push(event.durationMs);
  }
  const bottlenecks = [...durationGroups.entries()].map(([key, list]) => {
    const sorted = [...list].sort((left, right) => left - right);
    return {key, n: sorted.length, p50: median(sorted), p95: percentileUpper(sorted, 0.95), p99: percentileUpper(sorted, 0.99), max: sorted[sorted.length - 1]};
  }).sort((left, right) => right.max - left.max).slice(0, 50);
  // Ошибки по category+shape (только группы с ошибками).
  const errorGroups = new Map();
  for (const event of events) {
    const key = `${event.category}:${event.shapeHash ? event.shapeHash.slice(0, 8) : 'plain'}`;
    if (!errorGroups.has(key)) errorGroups.set(key, {key, total: 0, errors: 0});
    const group = errorGroups.get(key);
    group.total += 1;
    if (event.status === 'error') group.errors += 1;
  }
  const errorRate = [...errorGroups.values()].filter(group => group.errors > 0)
    .map(group => ({...group, rate: group.errors / group.total})).sort((left, right) => right.errors - left.errors);
  // LLM-метрики: только kind=model; без событий — NOT_OBSERVED, не нули.
  const modelEvents = events.filter(event => event.kind === 'model');
  const usageTotals = modelEvents.length === 0 ? {status: 'NOT_OBSERVED'} : {
    status: 'OK', model_events: modelEvents.length,
    tokens_in: modelEvents.reduce((sum, event) => sum + (event.tokensIn ?? 0), 0),
    tokens_out: modelEvents.reduce((sum, event) => sum + (event.tokensOut ?? 0), 0),
    cost_micros: modelEvents.reduce((sum, event) => sum + (event.costMicros ?? 0), 0)
  };
  // Внешние сервисы проекта.
  const serviceGroups = new Map();
  for (const event of events) {
    if (!event.service) continue;
    if (!serviceGroups.has(event.service)) serviceGroups.set(event.service, {service: event.service, total: 0, errors: 0});
    const group = serviceGroups.get(event.service);
    group.total += 1;
    if (event.status === 'error') group.errors += 1;
  }
  const externalAccess = [...serviceGroups.values()].sort((left, right) => right.total - left.total);
  // Цепочки вызовов по trace_hash.
  const traceGroups = new Map();
  for (const event of events) {
    if (!event.traceHash) continue;
    traceGroups.set(event.traceHash, (traceGroups.get(event.traceHash) ?? 0) + 1);
  }
  const callChains = [...traceGroups.entries()].map(([traceHash, spans]) => ({traceHash, spans}))
    .sort((left, right) => right.spans - left.spans).slice(0, 50);
  // Агентские метрики: шаги на привязанную задачу (UNBOUND не усредняется).
  const stepsByTask = new Map();
  for (const binding of bindings) {
    if (!binding.taskId || !binding.phase || !eventsBySession.has(binding.sessionHash)) continue;
    const key = `${binding.taskId}::${binding.phase}`;
    if (!stepsByTask.has(key)) stepsByTask.set(key, {taskId: binding.taskId, phase: binding.phase, sessions: 0, steps: 0});
    const row = stepsByTask.get(key);
    row.sessions += 1;
    row.steps += eventsBySession.get(binding.sessionHash).length;
  }
  return {
    duplicates: duplicatesOf(argCounts),
    redundant_reads: duplicatesOf(readArgCounts),
    bottlenecks,
    error_rate: errorRate,
    usage_totals: usageTotals,
    external_access: externalAccess,
    call_chains: callChains,
    steps_per_task: [...stepsByTask.values()].sort((left, right) => right.steps - left.steps)
  };
}

// Чистая функция анализа над снимком наблюдений.
// options: { session — hash или исходный id, days — окно, now — точка отсчёта }.
export function analyzeObservations(snapshot, options = {}) {
  const normalized = normalizeSnapshot(snapshot);
  const days = options.days === undefined ? 7 : options.days;
  if (!Number.isFinite(days) || days <= 0 || days > 3650) {
    throw new AnalysisError('ANALYSIS_DAYS_INVALID', '--days должен быть числом от 1 до 3650');
  }
  const now = options.now === undefined ? new Date() : new Date(options.now);
  if (Number.isNaN(now.getTime())) throw new AnalysisError('ANALYSIS_NOW_INVALID', 'now должен быть датой');
  const selected = resolveSessionHash(options.session);

  const from = new Date(now.getTime() - days * 86_400_000);
  const events = normalized.events.filter(event =>
    event.createdAt.getTime() >= from.getTime()
    && event.createdAt.getTime() <= now.getTime()
    && (selected === null || event.sessionHash === selected));
  const bindings = selected === null
    ? normalized.sessions
    : normalized.sessions.filter(session => session.sessionHash === selected);

  // Атрибуция (13.5) считается только по фактически выбранным событиям.
  // Неподтверждённые события нельзя приписывать единственной известной
  // привязке: если у сессии с событиями нет ни привязки, ни по-событийной
  // атрибуции — атрибуция среза неполна и VERIFIED_STAGE невозможен.
  // Привязка без событий в срезе — stale: она не создаёт атрибуцию.
  const eventsBySession = new Map();
  for (const event of events) {
    if (!eventsBySession.has(event.sessionHash)) eventsBySession.set(event.sessionHash, []);
    eventsBySession.get(event.sessionHash).push(event);
  }
  const attribution = new Map();
  const unattributedSessions = new Set();
  // Все явные привязки сессий с событиями: несколько привязок одной сессии
  // дают несколько пар задача×фаза и не схлопываются в одну (fail-closed).
  const attributedByBinding = new Set();
  for (const binding of bindings) {
    if (binding.taskId && binding.phase && eventsBySession.has(binding.sessionHash)) {
      attribution.set(`${binding.taskId}::${binding.phase}`, {taskId: binding.taskId, phase: binding.phase, boundAt: binding.boundAt});
      attributedByBinding.add(binding.sessionHash);
    }
  }
  for (const [sessionHash, sessionEvents] of eventsBySession) {
    // По-событийная атрибуция собирается всегда: конфликт с явной привязкой
    // сессии даёт вторую пару и MIXED_SESSION, а не тихую победу привязки.
    const eventPairs = new Set();
    let fullyAttributed = true;
    for (const event of sessionEvents) {
      if (event.taskId && event.phase) eventPairs.add(`${event.taskId}::${event.phase}`);
      else fullyAttributed = false;
    }
    if (eventPairs.size > 0) {
      for (const pair of eventPairs) attribution.set(pair, {taskId: pair.split('::')[0], phase: pair.split('::')[1], boundAt: null});
    }
    // Частичная по-событийная атрибуция не покрывает сессию: события без
    // taskId/phase не приписываются соседним атрибутированным событиям и
    // известной привязке — атрибуция среза неполна (13.5).
    if (!attributedByBinding.has(sessionHash) && !fullyAttributed) {
      unattributedSessions.add(sessionHash);
    }
  }
  const staleBindings = bindings.filter(binding => !eventsBySession.has(binding.sessionHash)).length;
  let association;
  if (events.length === 0) association = 'EMPTY';
  else if (attribution.size > 1) association = 'MIXED_SESSION';
  else if (unattributedSessions.size > 0) association = 'UNBOUND';
  else association = 'VERIFIED_STAGE';
  const stageBinding = association === 'VERIFIED_STAGE' ? [...attribution.values()][0] : null;

  // Наблюдаемый интервал — только COMPLETE-пара hook-ов (этап 12): незавершённые
  // пары и иные измерения не получают статистики длительности.
  const isObservedInterval = (event) =>
    event.pairing === 'COMPLETE' && event.measurement === 'hook_observed_interval' && event.durationMs !== null;
  const observed = events.filter(isObservedInterval).map(event => event.durationMs).sort((a, b) => a - b);
  const observations = {
    events_total: events.length,
    sessions_observed: eventsBySession.size,
    by_kind: tally(events, 'kind'),
    by_category: tally(events, 'category'),
    by_status: tally(events, 'status'),
    // Семантика полей store (этап 12): pairing/measurement описывают, чем
    // является наблюдаемый интервал; без значения — просто не считаются.
    by_pairing: tally(events, 'pairing', true),
    by_measurement: tally(events, 'measurement', true),
    ...v2Observations(events, bindings, eventsBySession),
    // Незавершённые пары callback-ов не получают выдуманной длительности (12.4):
    // считаются отдельно как unobserved.
    observed_intervals: {
      observed: observed.length,
      unobserved: events.length - observed.length,
      min_ms: observed.length > 0 ? observed[0] : null,
      max_ms: observed.length > 0 ? observed[observed.length - 1] : null,
      median_ms: median(observed)
    },
    // Подтверждённая загрузка skill — успешное событие kind=skill (store) или
    // skill_load (ранний формат); неуспешная загрузка не считается (13.8).
    skill_loads: events.filter(event =>
      (event.kind === 'skill' || event.kind === 'skill_load') && event.status === 'ok').length,
    // Даты среза вычисляются по содержимому, а не по порядку записей.
    first_event_at: events.length > 0 ? new Date(Math.min(...events.map(event => event.createdAt.getTime()))).toISOString() : null,
    last_event_at: events.length > 0 ? new Date(Math.max(...events.map(event => event.createdAt.getTime()))).toISOString() : null,
    // Полнота атрибуции: сессии с событиями без привязки и привязки без событий.
    unattributed_sessions: unattributedSessions.size,
    stale_bindings: staleBindings,
    // Обрезка не полнота: счётчики усечённого среза не полные итоги.
    truncated: normalized.truncated
  };

  const identity = {
    contract: ANALYSIS_CONTRACT,
    filter: {session: selected, days},
    association,
    stage_binding: stageBinding,
    observations,
    source_contract: normalized.sourceContract
  };

  return {
    schema_version: 1,
    contract: ANALYSIS_CONTRACT,
    // Идентичность снимка: зависит от данных и фильтра, не от времени генерации.
    id: sha256Hex(canonical(identity)),
    generated_at: now.toISOString(),
    filter: {session: selected, days, from: from.toISOString(), to: now.toISOString()},
    source_contract: normalized.sourceContract,
    association,
    stage_binding: stageBinding,
    observations,
    metric_policy: {
      quality_forbidden: ['events_total', 'observed_intervals', 'skill_loads', 'files_read', 'tokens'],
      rule: 'этап 13.8: число вызовов, токены, длительность, число файлов и факт загрузки skill — наблюдения, а не метрика качества или compliance'
    },
    notes: [
      'Анализ построен только по сохранённым наблюдениям и не обращается к содержимому задач (этап 13.2).',
      'Отсутствие события не означает, что действие не выполнялось; наличие события не доказывает соблюдение правил (этап 12.1).'
    ].concat(
      normalized.truncated
        ? ['Срез усечён лимитом store (truncated=true): счётчики, интервалы и атрибуция вычислены по неполному срезу, выводы о полноте недопустимы.']
        : [],
      association === 'UNBOUND'
        ? ['Есть события без подтверждённой привязки к задаче/фазе, включая частичную по-событийную атрибуцию: наблюдения не являются полным описанием работы и не приписываются известной привязке (этап 13.5).']
        : [],
      staleBindings > 0
        ? [`Привязок без событий в срезе (stale): ${staleBindings}; в атрибуцию они не входят.`]
        : []
    )
  };
}

function usage() {
  return [
    'использование: node scripts/agent-telemetry/analyze.mjs --session <hash|id> [--home <dir>] [--days 1..30] [--out <new-file>]',
    'офлайн: --snapshot <file> [--session <hash|id>] [--days 1..30] [--out <new-file>]; --home и --snapshot несовместимы'
  ].join('\n');
}

export async function runCli(argv) {
  const args = [...argv];
  const read = (name) => {
    const index = args.indexOf(name);
    if (index === -1) return undefined;
    const value = args[index + 1];
    if (!value || value.startsWith('--')) throw new AnalysisError('ANALYSIS_ARGUMENT_INVALID');
    args.splice(index, 2);
    return value;
  };
  const snapshotPath = read('--snapshot');
  const home = read('--home');
  const session = read('--session');
  const daysRaw = read('--days');
  const out = read('--out');
  if (args.length > 0 || args.includes('--help') || args.includes('-h')) {
    process.stderr.write(`${usage()}\n`);
    return 2;
  }
  if (!snapshotPath && !session) {
    process.stderr.write(`ANALYSIS_SESSION_REQUIRED: ${usage()}\n`);
    return 2;
  }
  if (snapshotPath && home) throw new AnalysisError('ANALYSIS_ARGUMENT_INVALID');
  const days = daysRaw === undefined ? 7 : Number(daysRaw);
  if (!Number.isInteger(days) || days < 1 || days > 30) throw new AnalysisError('ANALYSIS_DAYS_INVALID');
  let snapshot, sourceStatus;
  if (snapshotPath) {
    try { snapshot = JSON.parse(await readFile(snapshotPath, 'utf8')); }
    catch { throw new AnalysisError('SNAPSHOT_INVALID_JSON'); }
    sourceStatus = 'SNAPSHOT';
  } else {
    const {openTelemetry} = await import('./telemetry.mjs');
    const store = await openTelemetry({home, create: false, readOnly: true, allowDisabled: true});
    try {
      snapshot = store ? store.observations({sessionHash: resolveSessionHash(session), days}) : {sessions: [], events: []};
      sourceStatus = store ? 'READ_ONLY' : 'NO_DATABASE';
    } finally { store?.close(); }
  }
  const analysis = {...analyzeObservations(snapshot, {session, days, now: snapshot.to}), source_status: sourceStatus};
  const json = JSON.stringify(analysis, null, 2) + '\n';
  if (out) {
    const target = path.resolve(out);
    await mkdir(path.dirname(target), {recursive: true});
    await writeFile(target, json, {encoding: 'utf8', mode: 0o600, flag: 'wx'});
    process.stdout.write(`${JSON.stringify({ok: true, out: target, id: analysis.id, association: analysis.association})}\n`);
  } else {
    process.stdout.write(json);
  }
  return 0;
}

const isMain = () => {
  try {
    return import.meta.url === pathToFileURL(process.argv[1] || '').href;
  } catch {
    return false;
  }
};

if (isMain()) {
  runCli(process.argv.slice(2))
    .then(code => {
      process.exitCode = code;
    })
    .catch(error => {
      process.stderr.write(`${error instanceof AnalysisError ? error.code : 'ANALYSIS_FAILED'}\n`);
      process.exitCode = 2;
    });
}
