import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const requireValue = (condition, message) => {
  if (!condition) throw new Error(message);
};
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const basisId = state => hash({basis:state.basis,
  sources:state.sources?.map(({id,sha256,status}) => ({id,sha256,status})),
  requirements:state.requirements.map(({id,source,source_id,expected}) => ({id,source,source_id,expected}))});
export const requirementBasisId = (state, row) => state.schema_version === 1 ? basisId(state) :
  hash({basis:state.basis, requirement:{id:row.id,source:row.source,
    source_id:row.source_id,expected:row.expected},
    source:state.sources.find(source => source.id === row.source_id)});

const phases = ['INTAKING','INTAKE_READY','ORACLE_READY','FIRST_RUNTIME_EVIDENCE',
  'WAVE_COMPLETE','VERDICT_READY','DELIVERY_READY'];
const terminal = new Set(['PASS','FAIL','BLOCKED','EXCLUDED','KNOWN_FAILURE']);
export function readiness(state) {
  const current = basisId(state);
  const rows = state.requirements ?? [];
  const counts = Object.fromEntries(['PENDING','PASS','FAIL','BLOCKED','EXCLUDED','KNOWN_FAILURE']
    .map(status => [status,rows.filter(row => row.status === status).length]));
  const stale = rows.filter(row => row.evidence && row.basis_id !== requirementBasisId(state,row)).map(row => row.id);
  const staleRuns = (state.runs ?? []).filter(run => run.current && run.basis_id !== current).length;
  const missing = rows.filter(row => !terminal.has(row.status)).map(row => row.id);
  const sourceGaps = (state.sources ?? []).filter(source => source.status !== 'RESOLVED')
    .map(source => source.id);
  return {task_id:state.task_id, phase:state.phase ?? 'LEGACY', verdict:state.verdict,
    counts, stale, stale_runs:staleRuns, missing, source_gaps:sourceGaps,
    can_verdict:rows.length > 0 && !stale.length && !staleRuns && !missing.length && !sourceGaps.length &&
      state.runs?.some(run => run.current && run.basis_id === current) === true};
}

// Схема начального состояния; пустые поля не доказывают готовность продукта.
export function template() {
  return { schema_version: 2, task_id: '', mode: 'context-review', phase: 'INTAKING', sources: [],
    basis: { requirements: [], package_sha256: null, loaded_files: [],
      source_commits: [], source_package_relation: 'UNKNOWN', tests_revision: null },
    identity: { verified: false, evidence: null }, requirements: [], runs: [],
    cleanup: { status: 'not-run', evidence: null }, verdict: null };
}

export function canCloseProcess(owner, live, runId) {
  return Boolean(owner && live && owner.run_id === runId &&
    owner.started_by_runner === true && owner.preexisting === false &&
    Number.isInteger(owner.pid) && owner.pid > 0 && owner.pid === live.pid &&
    owner.start_time && owner.start_time === live.start_time);
}

export function validate(state) {
  requireValue([1,2].includes(state?.schema_version) && state.task_id, 'Нужны версия схемы и задача');
  requireValue(['context-review', 'testing', 'retest'].includes(state.mode), 'Неизвестный режим');
  requireValue(Array.isArray(state.requirements) && Array.isArray(state.runs), 'Нужны списки требований и запусков');
  if (state.schema_version === 2) {
    requireValue(phases.includes(state.phase) && Array.isArray(state.sources), 'Нужны этап и источники');
    const sourceIds = new Set();
    for (const source of state.sources) {
      requireValue(source.id && !sourceIds.has(source.id) && source.kind && source.ref &&
        /^[a-f0-9]{64}$/i.test(source.sha256 ?? '') &&
        ['RESOLVED','BLOCKED','CHANGED'].includes(source.status), 'Некорректный источник');
      sourceIds.add(source.id);
    }
    if (phases.indexOf(state.phase) >= phases.indexOf('INTAKE_READY')) {
      requireValue(state.sources.length && state.sources.every(source => source.status === 'RESOLVED'),
        'Не завершён учёт источников');
    }
    if (phases.indexOf(state.phase) >= phases.indexOf('ORACLE_READY')) {
      requireValue(state.requirements.length && state.requirements.every(row => row.expected),
        'Не подтверждены ожидаемые результаты');
    }
    if (phases.indexOf(state.phase) >= phases.indexOf('FIRST_RUNTIME_EVIDENCE')) {
      requireValue(state.mode !== 'context-review' && state.runs.length > 0,
        'Нет первого подтверждения работы продукта');
    }
    if (phases.indexOf(state.phase) >= phases.indexOf('VERDICT_READY')) {
      requireValue(state.verdict && readiness(state).can_verdict, 'Итог не готов');
    }
    if (state.phase === 'DELIVERY_READY') requireValue(state.delivery?.evidence,
      'Нет подтверждения доставки');
  }
  const ids = new Set();
  for (const row of state.requirements) {
    requireValue(row.id && !ids.has(row.id), 'Пустое или повторное требование');
    ids.add(row.id);
    requireValue(row.source && row.expected, 'Требование без источника или ожидания');
    if (state.schema_version === 2) requireValue(state.sources.some(source => source.id === row.source_id),
      'Требование не связано с учтённым источником');
    requireValue(['PENDING','PASS','FAIL','BLOCKED','EXCLUDED','KNOWN_FAILURE'].includes(row.status), 'Неизвестный результат');
    if (row.status === 'EXCLUDED') requireValue(row.reason && row.evidence, 'Исключение требует обоснования');
    if (['PASS','FAIL','KNOWN_FAILURE'].includes(row.status)) {
      requireValue(row.evidence && row.basis_id === requirementBasisId(state,row), 'Результат без актуального подтверждения');
    }
    if (row.status === 'KNOWN_FAILURE') requireValue(row.bug && row.same_symptom === true &&
      row.in_fix_scope === false && row.worsened === false, 'Известный дефект не классифицирован');
  }
  if (state.mode === 'context-review') {
    requireValue(!state.runs.length && !state.verdict, 'Анализ контекста не даёт результата продукта');
    if (state.schema_version === 2) requireValue(phases.indexOf(state.phase) <= phases.indexOf('ORACLE_READY'),
      'Предварительный анализ не допускает runtime');
  }
  if (state.runs.length) {
    const preliminary = state.runs.every(run => run.preliminary === true && run.current === false);
    const installationConfirmed = state.identity?.verified || state.identity?.installation_confirmed;
    if (!preliminary) requireValue(installationConfirmed && state.identity.evidence, 'Не подтверждена установка плагина');
    requireValue(/^[a-f0-9]{64}$/i.test(state.basis.package_sha256 ?? '') &&
      (preliminary || state.identity?.installation_confirmed || state.basis.loaded_files?.length) &&
      state.basis.tests_revision, 'Неполное основание запуска');
    for (const run of state.runs) {
      requireValue(run.workers === 1 && run.evidence, 'GUI требует одного исполнителя и подтверждений');
      if (run.current) requireValue(run.basis_id === basisId(state), 'Запуск устарел');
    }
    for (const file of state.basis.loaded_files) requireValue(file.path &&
      /^[a-f0-9]{64}$/i.test(file.sha256 ?? ''), 'Некорректный хэш файла плагина');
  }
  if (state.verdict) {
    if (state.schema_version === 2) requireValue(phases.indexOf(state.phase) >= phases.indexOf('VERDICT_READY'),
      'Итог назначен до завершения этапов');
    requireValue(['PASS','FAIL','BLOCKED'].includes(state.verdict), 'Неизвестный итог');
    if (state.verdict === 'BLOCKED') requireValue(state.blocker, 'Не указана причина блокировки');
    else requireValue(state.runs.some(r => r.current) && state.requirements.length, 'Нет текущего запуска или требований');
    if (state.verdict === 'PASS') {
      requireValue((state.identity?.verified || state.identity?.installation_confirmed) &&
        state.identity.evidence, 'Для PASS нужно подтверждение установки');
      requireValue(state.requirements.every(r => ['PASS','EXCLUDED','KNOWN_FAILURE'].includes(r.status)), 'Остались обязательные непроверенные пункты');
      requireValue(state.cleanup?.status === 'clean' && state.cleanup.evidence, 'Очистка не подтверждена');
    }
    if (state.verdict === 'FAIL') requireValue(state.requirements.some(r => r.status === 'FAIL'), 'Нет подтверждённого дефекта');
  }
  return { valid: true, task_id: state.task_id, requirements: ids.size };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const state = process.argv[2] === '--template' ? null :
      JSON.parse(readFileSync(process.argv.at(-1), 'utf8'));
    if (state && process.argv.includes('--summary')) console.log(JSON.stringify(readiness(state), null, 2));
    else console.log(JSON.stringify(state ? validate(state) : template(), null, 2));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
