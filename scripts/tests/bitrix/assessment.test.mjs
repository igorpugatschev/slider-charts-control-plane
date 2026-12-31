import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {ASSESSMENT_CONTRACT, contextBasisId, createAssessment, validateAssessment} from '../../bitrix/assessment.mjs';
import {computeReadiness} from '../../bitrix/readiness.mjs';
import {parseArgs} from '../../bitrix-context.mjs';

const H = value => createHash('sha256').update(String(value)).digest('hex');

function manifest(sources) {
  return {
    schemaVersion: 2,
    contract: 'bitrix-source-intake-v2',
    rootTaskId: '1',
    portal: 'https://tracker.example.internal',
    status: 'COLLECTED',
    inventoryStatus: 'COLLECTED',
    requirementsReadiness: 'NOT_ASSESSED',
    runId: '11111111-2222-4333-8444-555555555555',
    generatedAt: '2026-11-06T00:00:00.000Z',
    sources
  };
}

function source(sourceId, {kind = 'BITRIX_MESSAGE', required = true, content = null, metadata = null} = {}) {
  return {
    sourceId,
    kind,
    required,
    provenance: {taskId: '1'},
    metadataSha256: H(metadata ?? `meta:${sourceId}`),
    contentSha256: content === null ? null : H(content),
    materialization: {status: 'DISCOVERED'}
  };
}

function review(sourceId, content, metadata, state = 'READ') {
  return {sourceId, state, metadataSha256: H(metadata ?? `meta:${sourceId}`), contentSha256: content === null ? null : H(content)};
}

function completeAssessment(sources) {
  return createAssessment({
    taskId: '1',
    manifestSources: sources,
    sourceReviews: sources.map(item => review(item.sourceId, `content:${item.sourceId}`)),
    requirements: [{requirementId: 'req-1', text: 'Диаграмма сохраняется без потери данных', sourceIds: [sources[0].sourceId], state: 'CONFIRMED'}],
    oracleDecisions: [{requirementId: 'req-1', decision: 'CONFIRMED', statement: 'после reopen модель совпадает'}]
  });
}

function manifestWithContent() {
  const sources = [source('bitrix:group16:task:1'), source('bitrix:group16:task:1:message:10')];
  const withContent = sources.map(item => ({...item, contentSha256: H(`content:${item.sourceId}`)}));
  return manifest(withContent);
}

test('contextBasisId не зависит от порядка источников и времени сбора', () => {
  const sources = [source('a'), source('b')];
  const first = createAssessment({taskId: '1', manifestSources: sources, sourceReviews: [review('a', 'x'), review('b', 'y')]});
  const second = createAssessment({taskId: '1', manifestSources: [...sources].reverse(), sourceReviews: [review('b', 'y'), review('a', 'x')]});
  assert.equal(first.contextBasisId, second.contextBasisId);
});

test('изменение текста требования меняет basis, а служебные поля — нет', () => {
  const sources = [source('a')];
  const base = createAssessment({
    taskId: '1', manifestSources: sources, sourceReviews: [review('a', 'x')],
    requirements: [{requirementId: 'req-1', text: 'А', sourceIds: ['a'], state: 'CONFIRMED'}]
  });
  const changed = createAssessment({
    taskId: '1', manifestSources: sources, sourceReviews: [review('a', 'x')],
    requirements: [{requirementId: 'req-1', text: 'Б', sourceIds: ['a'], state: 'CONFIRMED'}]
  });
  assert.notEqual(base.contextBasisId, changed.contextBasisId);

  const withNoise = {...base, generatedAt: '2027-01-01T00:00:00.000Z', localPath: '/tmp/whatever', telemetry: {session: 'abc'}, runtimePackageSha256: 'deadbeef'};
  assert.equal(contextBasisId(withNoise), base.contextBasisId);
});

test('дубликат обзора источника и отсутствие provenance требования отклоняются', () => {
  const assessment = createAssessment({
    taskId: '1', manifestSources: [source('a')],
    sourceReviews: [review('a', 'x'), review('a', 'y')],
    requirements: [{requirementId: 'req-1', text: 'А', sourceIds: [], state: 'CONFIRMED'}]
  });
  const result = validateAssessment(assessment, {manifest: manifest([source('a')])});
  assert.equal(result.valid, false);
  const codes = result.problems.map(problem => problem.code);
  assert.ok(codes.includes('SOURCE_REVIEW_DUPLICATED'));
  assert.ok(codes.includes('REQUIREMENT_WITHOUT_PROVENANCE'));
});

test('подтверждённое требование требует прочитанного источника', () => {
  const sources = [source('a')];
  const assessment = createAssessment({
    taskId: '1', manifestSources: sources,
    sourceReviews: [review('a', 'x', null, 'PARTIAL')],
    requirements: [{requirementId: 'req-1', text: 'А', sourceIds: ['a'], state: 'CONFIRMED'}]
  });
  const result = validateAssessment(assessment, {manifest: manifest(sources)});
  assert.ok(result.problems.some(problem => problem.code === 'REQUIREMENT_SOURCE_NOT_READ'));
});

test('решение об исключении источника требует причины', () => {
  const sources = [source('a'), source('w', {kind: 'WIKI_PAGE', required: false})];
  const assessment = createAssessment({
    taskId: '1', manifestSources: sources,
    sourceReviews: [review('a', 'x'), review('w', 'y', null, 'EXCLUDED')],
    scopeDecisions: [{sourceId: 'w', decision: 'EXCLUDED'}]
  });
  const result = validateAssessment(assessment, {manifest: manifest(sources)});
  assert.ok(result.problems.some(problem => problem.code === 'SCOPE_EXCLUSION_WITHOUT_REASON'));
});

test('подмена basis обнаруживается', () => {
  const sources = [source('a')];
  const assessment = createAssessment({taskId: '1', manifestSources: sources, sourceReviews: [review('a', 'x')]});
  const tampered = {...assessment, contextBasisId: 'f'.repeat(64)};
  const result = validateAssessment(tampered, {manifest: manifest(sources)});
  assert.ok(result.problems.some(problem => problem.code === 'CONTEXT_BASIS_MISMATCH'));
});

test('манифест v1 не получает readiness', () => {
  const readiness = computeReadiness({manifest: {schemaVersion: 1, sources: []}, assessment: null});
  assert.equal(readiness.state, 'NOT_ASSESSED');
  assert.deepEqual(readiness.reasons.map(reason => reason.code), ['MANIFEST_V1_NO_READINESS']);
});

test('без assessment readiness остаётся NOT_ASSESSED', () => {
  const readiness = computeReadiness({manifest: manifestWithContent(), assessment: null});
  assert.equal(readiness.state, 'NOT_ASSESSED');
  assert.equal(readiness.denominator.required, 2);
});

test('полный набор решений даёт READY', () => {
  const incoming = manifestWithContent();
  const assessment = completeAssessment(incoming.sources);
  const readiness = computeReadiness({manifest: incoming, assessment});
  assert.equal(readiness.state, 'READY', JSON.stringify(readiness.reasons));
  assert.equal(readiness.contextBasisId, assessment.contextBasisId);
});

test('пропущенный обзор обязательного источника даёт INCOMPLETE', () => {
  const incoming = manifestWithContent();
  const assessment = completeAssessment(incoming.sources);
  assessment.sourceReviews = assessment.sourceReviews.filter(item => item.sourceId !== 'bitrix:group16:task:1:message:10');
  assessment.contextBasisId = contextBasisId(assessment);
  const readiness = computeReadiness({manifest: incoming, assessment});
  assert.equal(readiness.state, 'INCOMPLETE');
  assert.ok(readiness.reasons.some(reason => reason.code === 'REQUIRED_SOURCE_UNREVIEWED'));
});

test('устаревший обзор источника не считается чтением', () => {
  const incoming = manifestWithContent();
  const assessment = completeAssessment(incoming.sources);
  assessment.sourceReviews[0].contentSha256 = H('старое содержимое');
  assessment.contextBasisId = contextBasisId(assessment);
  const readiness = computeReadiness({manifest: incoming, assessment});
  assert.equal(readiness.state, 'INCOMPLETE');
  assert.ok(readiness.reasons.some(reason => reason.code === 'SOURCE_REVIEW_STALE'));
});

test('ORACLE_REQUIRED не даёт READY, а CONFLICT выделяется отдельным состоянием', () => {
  const incoming = manifestWithContent();
  const pending = completeAssessment(incoming.sources);
  pending.oracleDecisions = [{requirementId: 'req-1', decision: 'ORACLE_REQUIRED'}];
  pending.contextBasisId = contextBasisId(pending);
  assert.equal(computeReadiness({manifest: incoming, assessment: pending}).state, 'INCOMPLETE');

  const conflicting = completeAssessment(incoming.sources);
  conflicting.oracleDecisions = [{requirementId: 'req-1', decision: 'CONFLICT'}];
  conflicting.contextBasisId = contextBasisId(conflicting);
  assert.equal(computeReadiness({manifest: incoming, assessment: conflicting}).state, 'CONFLICT');
});

test('исключённый обязательный источник с причиной не блокирует READY', () => {
  const incoming = manifestWithContent();
  const assessment = completeAssessment(incoming.sources);
  assessment.sourceReviews = assessment.sourceReviews.map(item => item.sourceId === 'bitrix:group16:task:1:message:10' ? {...item, state: 'EXCLUDED'} : item);
  assessment.scopeDecisions = [{sourceId: 'bitrix:group16:task:1:message:10', decision: 'EXCLUDED', reason: 'сообщение без требований'}];
  assessment.contextBasisId = contextBasisId(assessment);
  const readiness = computeReadiness({manifest: incoming, assessment});
  assert.equal(readiness.state, 'READY', JSON.stringify(readiness.reasons));
});

test('контракт assessment зафиксирован', () => {
  assert.equal(ASSESSMENT_CONTRACT, 'bitrix-source-assessment-v1');
});

test('CLI принимает readiness только с --assessment', () => {
  const parsed = parseArgs(['readiness', 'manifest.json', '--assessment', 'assessment.json']);
  assert.equal(parsed.action, 'readiness');
  assert.equal(parsed.options['--assessment'], 'assessment.json');
  assert.throws(() => parseArgs(['readiness', 'manifest.json']), /INVALID_ARGS/);
  assert.throws(() => parseArgs(['delta', 'manifest.json', '--previous', 'p.json', '--assessment', 'a.json']), /INVALID_ARGS/);
  assert.throws(() => parseArgs(['get', 'manifest.json', '--assessment', 'a.json']), /INVALID_ARGS/);
});
