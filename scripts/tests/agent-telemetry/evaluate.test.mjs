// Этап 13: тесты анализа наблюдений и карточки ретроспективы.
// Тесты падают на пустых реализациях: каждый проверяет экспортируемый контракт.
// Временные файлы создаются только в ignored .reports/ внутри checkout.

import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, readFile, realpath, rm, writeFile} from 'node:fs/promises';
import {realpathSync} from 'node:fs';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';

import {AnalysisError, analyzeObservations, normalizeSnapshot, sessionAlias} from '../../agent-telemetry/analyze.mjs';
import {EvaluateError, evaluateAnalysis, validateReviewCard} from '../../agent-telemetry/evaluate.mjs';

const exec = promisify(execFile);
const now = new Date('2026-11-06T12:00:00.000Z');
const minutes = (value) => value * 60_000;
const days = (value) => value * 86_400_000;
const sessionHash = sessionAlias('ses-stage13');
const boundAt = new Date(now.getTime() - minutes(30)).toISOString();

function event(overrides = {}) {
  return {
    sessionHash,
    kind: 'tool_call',
    category: 'read',
    status: 'ok',
    durationMs: 100,
    pairing: 'COMPLETE',
    measurement: 'hook_observed_interval',
    sourceHash: null,
    detailSha256: null,
    createdAt: new Date(now.getTime() - minutes(5)).toISOString(),
    ...overrides
  };
}

function snapshot(overrides = {}) {
  return {
    sessions: [{sessionHash, taskId: '28554', phase: 'product-testing', boundAt}],
    events: [
      event(),
      event({kind: 'tool_call', category: 'write', durationMs: 250}),
      event({kind: 'skill_load', durationMs: null, pairing: 'INCOMPLETE', measurement: null})
    ],
    ...overrides
  };
}

const evaluation = {generatedAt: now, analysisPath: 'analysis.json'};

test('анализ VERIFIED_STAGE: наблюдения посчитаны, атрибуция подтверждена, содержимого нет', () => {
  const analysis = analyzeObservations(snapshot(), {now});
  assert.equal(analysis.association, 'VERIFIED_STAGE');
  assert.equal(analysis.stage_binding.taskId, '28554');
  assert.equal(analysis.stage_binding.phase, 'product-testing');
  assert.equal(analysis.stage_binding.boundAt, boundAt);
  assert.equal(analysis.observations.events_total, 3);
  assert.deepEqual(analysis.observations.by_kind[0], {name: 'tool_call', count: 2});
  assert.equal(analysis.observations.observed_intervals.observed, 2);
  assert.equal(analysis.observations.observed_intervals.unobserved, 1);
  assert.equal(analysis.observations.observed_intervals.median_ms, 175);
  assert.equal(analysis.observations.skill_loads, 1);
  // Сам анализ не несёт запрещённых полей телеметрии.
  const text = JSON.stringify(analysis);
  for (const field of ['prompt', 'response', 'command', 'arguments', 'fileContent', 'stack', 'token', 'chat', 'description']) {
    assert.ok(!text.includes(`"${field}"`), `анализ не должен содержать поле ${field}`);
  }
});

test('вторая привязка или конфликтующая атрибуция событий дают MIXED_SESSION', () => {
  const twoBindings = analyzeObservations(snapshot({
    sessions: [
      {sessionHash, taskId: '28554', phase: 'product-testing', boundAt},
      {sessionHash, taskId: '28554', phase: 'analysis', boundAt}
    ]
  }), {now});
  assert.equal(twoBindings.association, 'MIXED_SESSION');
  assert.equal(twoBindings.stage_binding, null);

  const eventLevel = analyzeObservations(snapshot({
    events: [event(), event({taskId: '28554', phase: 'analysis'})]
  }), {now});
  assert.equal(eventLevel.association, 'MIXED_SESSION');
});

test('события без привязки дают UNBOUND, пустой срез — EMPTY', () => {
  const unbound = analyzeObservations(snapshot({sessions: []}), {now});
  assert.equal(unbound.association, 'UNBOUND');
  const empty = analyzeObservations(snapshot({sessions: [], events: [event({createdAt: new Date(now.getTime() - days(30)).toISOString()})]}), {now});
  assert.equal(empty.association, 'EMPTY');
  assert.equal(empty.observations.events_total, 0);
});

test('ревью-1: неподтверждённые события не приписываются единственной известной привязке', () => {
  const other = sessionAlias('ses-other');
  const analysis = analyzeObservations({
    sessions: [{sessionHash, taskId: '28554', phase: 'analysis', boundAt: '2026-11-06T11:00:00.000Z'}],
    events: [event(), event({sessionHash: other})]
  }, {now});
  assert.equal(analysis.association, 'UNBOUND');
  assert.equal(analysis.stage_binding, null);
  assert.equal(analysis.observations.unattributed_sessions, 1);
  assert.ok(analysis.notes.some(note => note.includes('не приписываются')));
});

test('ревью-1: stale-привязка без событий не создаёт атрибуцию', () => {
  const stale = analyzeObservations({
    sessions: [{sessionHash, taskId: '28554', phase: 'analysis', boundAt: '2026-11-06T11:00:00.000Z'}],
    events: []
  }, {now});
  assert.equal(stale.association, 'EMPTY');
  assert.equal(stale.observations.stale_bindings, 1);

  const active = sessionAlias('ses-active');
  const withStale = analyzeObservations({
    sessions: [
      {sessionHash, taskId: '28554', phase: 'analysis', boundAt: '2026-11-06T11:00:00.000Z'},
      {sessionHash: active, taskId: '28554', phase: 'verification', boundAt: '2026-11-06T11:05:00.000Z'}
    ],
    events: [event({sessionHash: active})]
  }, {now});
  assert.equal(withStale.association, 'VERIFIED_STAGE');
  assert.equal(withStale.observations.stale_bindings, 1);
  assert.equal(withStale.stage_binding.phase, 'verification');
});

test('оконный фильтр по дням отсекает старые события', () => {
  const mixed = snapshot({events: [
    event(),
    event({createdAt: new Date(now.getTime() - days(2)).toISOString(), kind: 'tool_call'})
  ]});
  const day = analyzeObservations(mixed, {days: 1, now});
  assert.equal(day.observations.events_total, 1);
  assert.equal(day.filter.days, 1);
  const week = analyzeObservations(mixed, {now});
  assert.equal(week.observations.events_total, 2);
});

test('session-фильтр: исходный id хешируется как в store, чужие сессии отсекаются', () => {
  assert.equal(sessionAlias('ses-stage13'), createHash('sha256').update('ses-stage13').digest('hex'));
  const other = sessionAlias('ses-other');
  const analysis = analyzeObservations(snapshot({
    events: [event(), event({sessionHash: other})]
  }), {session: 'ses-stage13', now});
  assert.equal(analysis.filter.session, sessionHash);
  assert.equal(analysis.observations.events_total, 1);
  assert.equal(analysis.observations.sessions_observed, 1);
});

test('снимок с запрещёнными полями отклоняется, а не вычищается', () => {
  assert.throws(() => analyzeObservations(snapshot({events: [event({prompt: 'текст задачи'})]}), {now}), error => {
    assert.ok(error instanceof AnalysisError);
    assert.equal(error.code, 'SNAPSHOT_FORBIDDEN_FIELDS');
    return true;
  });
  assert.throws(() => analyzeObservations(snapshot({sessions: [{sessionHash, chat: '...'}]}), {now}), error => error.code === 'SNAPSHOT_FORBIDDEN_FIELDS');
});

test('незавершённые пары не получают выдуманной длительности', () => {
  const analysis = analyzeObservations(snapshot({events: [event({durationMs: null}), event({durationMs: null})]}), {now});
  assert.equal(analysis.observations.observed_intervals.observed, 0);
  assert.equal(analysis.observations.observed_intervals.unobserved, 2);
  assert.equal(analysis.observations.observed_intervals.min_ms, null);
  assert.equal(analysis.observations.observed_intervals.max_ms, null);
  assert.equal(analysis.observations.observed_intervals.median_ms, null);
});

test('ревью-3: интервал считается только при COMPLETE-паре hook_observed_interval', () => {
  const analysis = analyzeObservations(snapshot({events: [
    event({durationMs: 100, pairing: 'COMPLETE', measurement: 'hook_observed_interval'}),
    event({durationMs: 250, pairing: 'INCOMPLETE', measurement: 'hook_observed_interval'}),
    event({durationMs: 300, pairing: 'COMPLETE', measurement: 'manual_interval'}),
    event({durationMs: null, pairing: null, measurement: null})
  ]}), {now});
  assert.equal(analysis.observations.observed_intervals.observed, 1);
  assert.equal(analysis.observations.observed_intervals.unobserved, 3);
  assert.equal(analysis.observations.observed_intervals.min_ms, 100);
  assert.equal(analysis.observations.observed_intervals.max_ms, 100);
});

test('ревью-4: подтверждённая загрузка skill — успешное событие kind=skill; даты из содержимого, не порядка', () => {
  const earliest = new Date(now.getTime() - minutes(60)).toISOString();
  const analysis = analyzeObservations(snapshot({events: [
    event({kind: 'skill', status: 'ok', durationMs: null, pairing: null, measurement: null}),
    event({kind: 'skill', status: 'error', durationMs: null, pairing: null, measurement: null}),
    event({kind: 'skill_load', status: 'ok', durationMs: null, pairing: null, measurement: null}),
    event({kind: 'tool_call', durationMs: 400, createdAt: earliest})
  ]}), {now});
  assert.equal(analysis.observations.skill_loads, 2);
  assert.equal(analysis.observations.first_event_at, earliest);
  assert.equal(analysis.observations.last_event_at, new Date(now.getTime() - minutes(5)).toISOString());
});

test('идентификатор анализа детерминирован и зависит от фильтра', () => {
  const first = analyzeObservations(snapshot(), {now});
  const second = analyzeObservations(snapshot(), {now});
  assert.equal(first.id, second.id);
  assert.notEqual(first.id, analyzeObservations(snapshot(), {days: 3, now}).id);
  assert.notEqual(first.id, analyzeObservations(snapshot({events: [event()]}), {now}).id);
});

test('нормализация принимает snake_case-дамп store', () => {
  const normalized = normalizeSnapshot({
    sessions: [{session_hash: sessionHash, task_id: '28554', phase: 'verification', bound_at: '2026-11-06T11:00:00.000Z'}],
    events: [{session_hash: sessionHash, kind: 'TOOL_CALL', category: 'read', status: 'OK', duration_ms: 42, pairing: 'complete', measurement: 'hook_observed_interval', source_hash: null, detail_sha256: null, created_at: '2026-11-06T11:30:00.000Z'}]
  });
  assert.equal(normalized.sessions[0].taskId, '28554');
  assert.equal(normalized.events[0].durationMs, 42);
  assert.equal(normalized.events[0].kind, 'tool_call');
  assert.equal(normalized.events[0].status, 'ok');
  assert.equal(normalized.events[0].pairing, 'COMPLETE');
  assert.equal(normalized.events[0].createdAt.toISOString(), '2026-11-06T11:30:00.000Z');
});

test('формат TelemetryStore.observations принимается напрямую', () => {
  const storeSnapshot = {
    contract: 'slider-diagram-agent-telemetry-v1',
    session: {sessionHash, taskId: '28554', phase: 'product-testing', boundAt: '2026-11-05T09:00:00.000Z', bindEvidenceSha256: 'e'.repeat(64)},
    sessionHash,
    from: new Date(now.getTime() - days(7)).toISOString(),
    to: now.toISOString(),
    events: [
      {event_id: 1, session_hash: sessionHash, kind: 'tool_call', category: 'read', status: 'ok', duration_ms: 120, measurement: 'hook_observed_interval', call_hash: 'c1', pairing: 'COMPLETE', source_hash: null, detail_sha256: null, created_at: new Date(now.getTime() - minutes(10)).toISOString()},
      {event_id: 2, session_hash: sessionHash, kind: 'tool_call', category: 'write', status: 'ok', duration_ms: null, measurement: null, call_hash: 'c2', pairing: 'INCOMPLETE', source_hash: null, detail_sha256: null, created_at: new Date(now.getTime() - minutes(5)).toISOString()}
    ],
    truncated: false
  };
  const analysis = analyzeObservations(storeSnapshot, {now});
  assert.equal(analysis.association, 'VERIFIED_STAGE');
  assert.equal(analysis.stage_binding.taskId, '28554');
  assert.equal(analysis.source_contract, 'slider-diagram-agent-telemetry-v1');
  assert.deepEqual(analysis.observations.by_pairing, [{name: 'COMPLETE', count: 1}, {name: 'INCOMPLETE', count: 1}]);
  assert.deepEqual(analysis.observations.by_measurement, [{name: 'hook_observed_interval', count: 1}]);
  assert.equal(analysis.observations.observed_intervals.observed, 1);
  assert.equal(analysis.observations.observed_intervals.unobserved, 1);
  assert.equal(analysis.observations.truncated, false);
});

test('обрезка и непривязанность не считаются полнотой', () => {
  const analysis = analyzeObservations({
    session: null,
    sessionHash,
    from: new Date(now.getTime() - days(7)).toISOString(),
    to: now.toISOString(),
    events: [event()],
    truncated: true
  }, {now});
  assert.equal(analysis.association, 'UNBOUND');
  assert.equal(analysis.observations.truncated, true);
  assert.ok(analysis.notes.some(note => note.includes('усечён')));
  assert.ok(analysis.notes.some(note => note.includes('без подтверждённой привязки')));
  const card = evaluateAnalysis(analysis, evaluation);
  assert.ok(card.notes.some(note => note.includes('усечён')));
  assert.equal(validateReviewCard(card).ok, true);
});

test('карточка VERIFIED_STAGE: один next_improvement, owner в каждом критерии, INTERIM по умолчанию', () => {
  const card = evaluateAnalysis(analyzeObservations(snapshot(), {now}), evaluation);
  assert.equal(card.task_id, '28554');
  assert.equal(card.stage, 'product-testing');
  assert.equal(card.finality, 'INTERIM');
  assert.match(card.finality_note, /не является итоговой/);
  assert.equal(typeof card.next_improvement, 'string');
  assert.ok(card.next_improvement.trim().length > 0);
  assert.ok(card.criteria.length >= 5);
  for (const criterion of card.criteria) {
    assert.ok(['agent', 'product', 'tool', 'environment', 'request', 'observability', 'unknown'].includes(criterion.owner));
    assert.ok(criterion.evidence.id && criterion.evidence.sha256);
  }
  const validation = validateReviewCard(card);
  assert.equal(validation.ok, true, validation.issues.map(issue => issue.code).join(','));
});

test('смешанная и непривязанная сессия не дают оценочных выводов и факты не переопределяют', () => {
  const mixedAnalysis = analyzeObservations(snapshot({
    sessions: [
      {sessionHash, taskId: '28554', phase: 'product-testing', boundAt: '2026-11-06T11:00:00.000Z'},
      {sessionHash, taskId: '28554', phase: 'analysis', boundAt: '2026-11-06T11:10:00.000Z'}
    ]
  }), {now});
  const mixed = evaluateAnalysis(mixedAnalysis, evaluation);
  assert.equal(mixed.scope.association, 'MIXED_SESSION');
  assert.equal(mixed.task_id, null);
  for (const axis of ['result', 'reliability', 'efficiency']) {
    const criterion = mixed.criteria.find(item => item.axis === axis);
    assert.ok(['INSUFFICIENT_DATA', 'NOT_APPLICABLE'].includes(criterion.status), `${axis}: ${criterion.status}`);
  }
  const attribution = mixed.criteria.find(item => item.id === 'stage-attribution');
  assert.equal(attribution.status, 'INSUFFICIENT_DATA');
  assert.equal(attribution.owner, 'observability');
  assert.match(mixed.next_improvement, /явную привязку/);
  assert.throws(() => evaluateAnalysis(mixedAnalysis, {
    ...evaluation,
    facts: [{criterion_id: 'result-facts', fact: 'всё сделано', status: 'FULFILLED', owner: 'agent', action: ''}]
  }), error => {
    assert.ok(error instanceof EvaluateError);
    assert.equal(error.code, 'EVALUATE_ASSOCIATION_LOCKED');
    return true;
  });
  const unbound = evaluateAnalysis(analyzeObservations(snapshot({sessions: []}), {now}), evaluation);
  assert.equal(unbound.scope.association, 'UNBOUND');
  assert.ok(unbound.criteria.every(item => ['INSUFFICIENT_DATA', 'NOT_APPLICABLE'].includes(item.status)));
  assert.equal(validateReviewCard(unbound).ok, true);
});

test('пустой срез оценивается как нехватка данных, а не как успех', () => {
  const analysis = analyzeObservations({sessions: [], events: []}, {now});
  const card = evaluateAnalysis(analysis, evaluation);
  assert.equal(card.scope.association, 'EMPTY');
  assert.ok(card.criteria.every(item => ['INSUFFICIENT_DATA', 'NOT_APPLICABLE'].includes(item.status)));
  assert.match(card.next_improvement, /наблюдений/);
  assert.equal(validateReviewCard(card).ok, true);
});

test('owner unknown требует пояснения', () => {
  const card = evaluateAnalysis(analyzeObservations(snapshot(), {now}), evaluation);
  const criterion = card.criteria.find(item => item.id === 'reliability-facts');
  criterion.owner = 'unknown';
  delete criterion.owner_note;
  const broken = validateReviewCard(card);
  assert.ok(broken.issues.some(issue => issue.code === 'OWNER_UNKNOWN_WITHOUT_NOTE'));
  criterion.owner_note = 'причина не установлена: журнал прогона недоступен после перезапуска стенда';
  assert.equal(validateReviewCard(card).ok, true);
});

test('счётчики не превращаются в оценку качества', () => {
  const many = Array.from({length: 500}, (_, index) => event({kind: 'tool_call', category: 'read', durationMs: 10 + index}));
  const analysis = analyzeObservations(snapshot({events: many}), {now});
  assert.equal(analysis.observations.events_total, 500);
  const card = evaluateAnalysis(analysis, evaluation);
  const result = card.criteria.find(item => item.id === 'result-facts');
  const efficiency = card.criteria.find(item => item.id === 'efficiency-policy');
  assert.equal(result.status, 'INSUFFICIENT_DATA');
  assert.equal(efficiency.status, 'NOT_APPLICABLE');
  assert.deepEqual(card.criteria.filter(item => item.status === 'FULFILLED').map(item => item.id), ['stage-attribution']);
});

test('ревью-2: оценочный факт требует явное evidence, хеш утверждения не доказательство', () => {
  const analysis = analyzeObservations(snapshot(), {now});
  assert.throws(() => evaluateAnalysis(analysis, {
    ...evaluation,
    facts: [{criterion_id: 'result-facts', fact: 'всё выполнено', status: 'FULFILLED', owner: 'agent', action: ''}]
  }), error => {
    assert.ok(error instanceof EvaluateError);
    assert.equal(error.code, 'EVALUATE_FACT_EVIDENCE_REQUIRED');
    return true;
  });
  const card = evaluateAnalysis(analysis, {
    ...evaluation,
    facts: [{
      criterion_id: 'result-facts',
      fact: 'всё выполнено',
      status: 'FULFILLED',
      owner: 'agent',
      action: '',
      evidence: {id: 'owner-suite-run', path: '.reports/agent-telemetry/evidence/run.json', sha256: 'a'.repeat(64)}
    }]
  });
  const fulfilled = card.criteria.find(item => item.id === 'result-facts');
  assert.equal(fulfilled.status, 'FULFILLED');
  assert.equal(fulfilled.evidence.path, '.reports/agent-telemetry/evidence/run.json');
  assert.equal(validateReviewCard(card).ok, true);
});

test('ревью-2: валидатор внешних карточек закрывает asserted-only, UNBOUND/EMPTY и VERIFIED без binding', () => {
  const good = evaluateAnalysis(analyzeObservations(snapshot(), {now}), evaluation);
  const clone = (card) => JSON.parse(JSON.stringify(card));

  const asserted = clone(good);
  const assertedResult = asserted.criteria.find(item => item.id === 'result-facts');
  assertedResult.status = 'FULFILLED';
  assertedResult.evidence = {id: 'fact:result-facts', path: '', sha256: 'b'.repeat(64)};
  assert.ok(validateReviewCard(asserted).issues.some(issue => issue.code === 'EVIDENCE_REQUIRED_FOR_STATUS'));

  const unboundCard = evaluateAnalysis(analyzeObservations(snapshot({sessions: []}), {now}), evaluation);
  const tampered = clone(unboundCard);
  const tamperedResult = tampered.criteria.find(item => item.id === 'result-facts');
  tamperedResult.status = 'FULFILLED';
  tamperedResult.evidence = {id: 'x', path: '.reports/x.json', sha256: 'c'.repeat(64)};
  assert.ok(validateReviewCard(tampered).issues.some(issue => issue.code === 'ASSOCIATION_QUALITY_CONCLUSION'));

  const emptyCard = evaluateAnalysis(analyzeObservations({sessions: [], events: []}, {now}), evaluation);
  const emptyTampered = clone(emptyCard);
  const emptyResult = emptyTampered.criteria.find(item => item.id === 'reliability-facts');
  emptyResult.status = 'DEFICIENCY';
  emptyResult.owner = 'tool';
  emptyResult.action = 'чинить';
  emptyResult.evidence = {id: 'x', path: '.reports/x.json', sha256: 'c'.repeat(64)};
  assert.ok(validateReviewCard(emptyTampered).issues.some(issue => issue.code === 'ASSOCIATION_QUALITY_CONCLUSION'));

  const mixedCard = evaluateAnalysis(analyzeObservations(snapshot({sessions: [
    {sessionHash, taskId: '28554', phase: 'product-testing', boundAt},
    {sessionHash, taskId: '28555', phase: 'verification', boundAt}
  ]}), {now}), evaluation);
  const mixedAttribution = mixedCard.criteria.find(item => item.id === 'stage-attribution');
  assert.equal(mixedAttribution.status, 'INSUFFICIENT_DATA');
  mixedAttribution.status = 'DEFICIENCY';
  mixedAttribution.action = 'неподтверждённый вывод';
  assert.ok(validateReviewCard(mixedCard).issues.some(issue => issue.code === 'ASSOCIATION_QUALITY_CONCLUSION'));

  const noBinding = clone(good);
  noBinding.task_id = null;
  assert.ok(validateReviewCard(noBinding).issues.some(issue => issue.code === 'VERIFIED_WITHOUT_BINDING'));
});

test('факты вызывающего заполняют критерии только при VERIFIED_STAGE', () => {
  const analysis = analyzeObservations(snapshot(), {now});
  const card = evaluateAnalysis(analysis, {
    ...evaluation,
    facts: [
      {criterion_id: 'result-facts', fact: 'сценарии доставлены в charts-autotests@6909868, owner suite 28/28', status: 'FULFILLED', owner: 'agent', action: '', evidence: {id: 'charts-autotests-6909868', path: '.reports/agent-telemetry/evidence/commit.json', sha256: 'd'.repeat(64)}},
      {criterion_id: 'reliability-facts', fact: 'полный unit: 3 pre-existing FAIL вне изменённых файлов', status: 'DEFICIENCY', owner: 'tool', action: 'пересобрать platform-parity manifest владельцем общего слоя', evidence: {id: 'unit-run-6909868', path: '.reports/agent-telemetry/evidence/unit.json', sha256: 'e'.repeat(64)}}
    ]
  });
  assert.equal(card.criteria.find(item => item.id === 'result-facts').status, 'FULFILLED');
  assert.equal(card.criteria.find(item => item.id === 'result-facts').owner, 'agent');
  assert.equal(card.criteria.find(item => item.id === 'reliability-facts').owner, 'tool');
  // Ровно одно улучшение — действие первого недостатка по приоритету осей.
  assert.equal(card.next_improvement, 'пересобрать platform-parity manifest владельцем общего слоя');
  assert.equal(validateReviewCard(card).ok, true);
  // DEFICIENCY без action отклоняется; неизвестный и закрытый критерии тоже.
  assert.throws(() => evaluateAnalysis(analysis, {
    ...evaluation,
    facts: [{criterion_id: 'reliability-facts', fact: 'сбой', status: 'DEFICIENCY', owner: 'tool', evidence: {id: 'e', path: '.reports/e.json', sha256: 'f'.repeat(64)}}]
  }), error => error.code === 'EVALUATE_CARD_INVALID' && error.message.includes('DEFICIENCY_WITHOUT_ACTION'));
  assert.throws(() => evaluateAnalysis(analysis, {
    ...evaluation,
    facts: [{criterion_id: 'no-such', fact: 'x', status: 'FULFILLED', owner: 'agent', action: '', evidence: {id: 'x', path: '.reports/x.json', sha256: 'a'.repeat(64)}}]
  }), error => error.code === 'EVALUATE_FACT_UNKNOWN_CRITERION');
  assert.throws(() => evaluateAnalysis(analysis, {
    ...evaluation,
    facts: [{criterion_id: 'stage-attribution', fact: 'x', status: 'FULFILLED', owner: 'agent', action: '', evidence: {id: 'x', path: '.reports/x.json', sha256: 'a'.repeat(64)}}]
  }), error => error.code === 'EVALUATE_FACT_LOCKED_CRITERION');
});

test('карточка не содержит verdict, approvals и публикации', () => {
  const card = evaluateAnalysis(analyzeObservations(snapshot(), {now}), evaluation);
  for (const key of ['verdict', 'product_verdict', 'approval', 'publication', 'acceptance', 'product_pass']) {
    assert.ok(!Object.hasOwn(card, key));
  }
  card.verdict = 'PASS';
  const validation = validateReviewCard(card);
  assert.ok(validation.issues.some(issue => issue.code === 'REVIEW_FORBIDDEN_FIELD'));
});

test('next_improvement строго один: массив и пустая строка отклоняются', () => {
  const card = evaluateAnalysis(analyzeObservations(snapshot(), {now}), evaluation);
  card.next_improvement = ['первое', 'второе'];
  assert.ok(validateReviewCard(card).issues.some(issue => issue.code === 'NEXT_IMPROVEMENT_INVALID'));
  card.next_improvement = '  ';
  assert.ok(validateReviewCard(card).issues.some(issue => issue.code === 'NEXT_IMPROVEMENT_INVALID'));
});

test('FINAL требует структурированное основание из трёх подтверждений, по умолчанию INTERIM', () => {
  const analysis = analyzeObservations(snapshot(), {now});
  const ev = (id) => ({id, path: `.reports/agent-telemetry/evidence/${id}.json`, sha256: 'a'.repeat(64)});
  const basis = {tests: ev('tests-run'), docs: ev('docs-published'), cleanup: ev('cleanup-receipt')};
  assert.throws(() => evaluateAnalysis(analysis, {finality: 'FINAL', ...evaluation}), error => error.code === 'EVALUATE_FINAL_BASIS_REQUIRED');
  // Свободное текстовое утверждение больше не является основанием.
  assert.throws(() => evaluateAnalysis(analysis, {finality: 'FINAL', finalBasis: 'доставка, публикация и cleanup завершены', ...evaluation}),
    error => error.code === 'EVALUATE_FINAL_BASIS_INVALID');
  const incomplete = {tests: ev('tests-run'), docs: ev('docs-published')};
  assert.throws(() => evaluateAnalysis(analysis, {finality: 'FINAL', finalBasis: incomplete, ...evaluation}),
    error => error.code === 'EVALUATE_FINAL_BASIS_INVALID' && /cleanup/.test(error.message));
  const badHash = {tests: ev('tests-run'), docs: ev('docs-published'), cleanup: {id: 'cleanup', path: '.reports/c.json', sha256: 'abc'}};
  assert.throws(() => evaluateAnalysis(analysis, {finality: 'FINAL', finalBasis: badHash, ...evaluation}),
    error => error.code === 'EVALUATE_FINAL_BASIS_INVALID' && /sha256/.test(error.message));
  const final = evaluateAnalysis(analysis, {finality: 'FINAL', finalBasis: basis, ...evaluation});
  assert.equal(final.finality, 'FINAL');
  assert.equal(final.final_basis.cleanup.sha256, 'a'.repeat(64));
  assert.match(final.finality_note, /доставка тестов, публикация документов и cleanup/);
  assert.equal(validateReviewCard(final).ok, true);
  // Внешняя FINAL-карточка проверяется теми же правилами.
  const noBasis = JSON.parse(JSON.stringify(final));
  delete noBasis.final_basis;
  assert.ok(validateReviewCard(noBasis).issues.some(issue => issue.code === 'FINAL_BASIS_MISSING'));
  const badBasis = JSON.parse(JSON.stringify(final));
  badBasis.final_basis.tests.sha256 = 'abc';
  assert.ok(validateReviewCard(badBasis).issues.some(issue => issue.code === 'FINAL_EVIDENCE_INVALID'));
  assert.throws(() => evaluateAnalysis(analysis, {finality: 'ITOG', ...evaluation}), error => error.code === 'EVALUATE_FINALITY_INVALID');
});

test('ревью-5: частичная по-событийная атрибуция без привязки не даёт VERIFIED_STAGE', () => {
  const partial = analyzeObservations(snapshot({
    sessions: [],
    events: [event({taskId: '28554', phase: 'product-testing'}), event()]
  }), {now});
  assert.equal(partial.association, 'UNBOUND');
  assert.equal(partial.observations.unattributed_sessions, 1);
  assert.equal(partial.stage_binding, null);
  assert.ok(partial.notes.some(note => note.includes('частичную')));
  const card = evaluateAnalysis(partial, {generatedAt: now, analysisPath: 'analysis.json'});
  assert.equal(card.scope.association, 'UNBOUND');
  // Позитивный контроль: полная по-событийная атрибуция без привязки допустима.
  const full = analyzeObservations(snapshot({
    sessions: [],
    events: [event({taskId: '28554', phase: 'product-testing'}), event({taskId: '28554', phase: 'product-testing'})]
  }), {now});
  assert.equal(full.association, 'VERIFIED_STAGE');
  assert.deepEqual(full.stage_binding, {taskId: '28554', phase: 'product-testing', boundAt: null});
});

test('ревью-6: sha256 доказательства обязан быть 64 hex-символами', () => {
  const analysis = analyzeObservations(snapshot(), {now});
  assert.throws(() => evaluateAnalysis(analysis, {
    ...evaluation,
    facts: [{criterion_id: 'result-facts', fact: 'доставлено', status: 'FULFILLED', owner: 'agent', action: '',
      evidence: {id: 'x', path: '.reports/x.json', sha256: 'abc'}}]
  }), error => error.code === 'EVALUATE_FACT_EVIDENCE_INVALID');
  const card = evaluateAnalysis(analysis, evaluation);
  card.criteria.find(criterion => criterion.id === 'result-facts').evidence.sha256 = 'abc';
  assert.ok(validateReviewCard(card).issues.some(issue => issue.code === 'EVIDENCE_SHA256_INVALID'));
});

test('анализ без observations отклоняется', () => {
  assert.throws(() => evaluateAnalysis({association: 'VERIFIED_STAGE'}, evaluation), error => error.code === 'ANALYSIS_OBSERVATIONS_MISSING');
});

test('CLI: analyze читает снимок, evaluate пишет валидную карточку', async () => {
  const repoRoot = realpathSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..'));
  const reportsDir = path.join(repoRoot, '.reports', 'agent-telemetry');
  await mkdir(reportsDir, {recursive: true});
  const tmp = await realpath(await mkdtemp(path.join(reportsDir, 'tmp-stage13-')));
  try {
    // Снимок с живыми timestamp: CLI не получает фиксированное now и не должен
    // зависеть от соотношения настенных часов и даты fixture.
    const live = Date.now();
    const liveSnapshot = JSON.parse(JSON.stringify(snapshot()));
    liveSnapshot.sessions[0].boundAt = new Date(live - minutes(30)).toISOString();
    liveSnapshot.events = liveSnapshot.events.map((item, index) => ({...item, createdAt: new Date(live - minutes(5 + index)).toISOString()}));
    const snapshotPath = path.join(tmp, 'snapshot.json');
    await writeFile(snapshotPath, JSON.stringify(liveSnapshot), 'utf8');
    const analysisPath = path.join(tmp, 'analysis.json');
    const analyzeCli = path.join(repoRoot, 'scripts', 'agent-telemetry', 'analyze.mjs');
    const evaluateCli = path.join(repoRoot, 'scripts', 'agent-telemetry', 'evaluate.mjs');

    const {stdout: analyzeOut} = await exec(process.execPath, [analyzeCli, '--snapshot', snapshotPath, '--session', 'ses-stage13', '--days', '7', '--out', analysisPath]);
    assert.equal(JSON.parse(analyzeOut).ok, true);
    const analysis = JSON.parse(await readFile(analysisPath, 'utf8'));
    assert.equal(analysis.association, 'VERIFIED_STAGE');

    const evidencePath = path.join(tmp, 'run.json');
    const evidenceBytes = JSON.stringify({platform: 'darwin', scope: 'fixture', passed: 28});
    await writeFile(evidencePath, evidenceBytes, 'utf8');
    const factsPath = path.join(tmp, 'facts.json');
    await writeFile(factsPath, JSON.stringify({facts: [
      {criterion_id: 'result-facts', fact: 'контрактный fixture 28/28 на Mac', status: 'FULFILLED', owner: 'agent', action: '', evidence: {id: 'owner-suite-run', path: evidencePath, sha256: createHash('sha256').update(evidenceBytes).digest('hex')}}
    ]}), 'utf8');
    const reviewPath = path.join(tmp, 'review.json');
    const {stdout: evaluateOut} = await exec(process.execPath, [evaluateCli, '--analysis', analysisPath, '--review', reviewPath, '--facts', factsPath]);
    assert.equal(JSON.parse(evaluateOut).ok, true);
    const card = JSON.parse(await readFile(reviewPath, 'utf8'));
    assert.equal(validateReviewCard(card).ok, true);
    assert.equal(card.criteria.find(item => item.id === 'result-facts').status, 'FULFILLED');
  } finally {
    await rm(tmp, {recursive: true, force: true});
  }
});

test('CLI: отсутствие снимка и session даёт типизированную ошибку и код 2', async () => {
  const repoRoot = realpathSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..'));
  const analyzeCli = path.join(repoRoot, 'scripts', 'agent-telemetry', 'analyze.mjs');
  await assert.rejects(exec(process.execPath, [analyzeCli, '--days', '7']), error => {
    assert.equal(error.code, 2);
    assert.match(error.stderr, /ANALYSIS_SESSION_REQUIRED/);
    return true;
  });
});
