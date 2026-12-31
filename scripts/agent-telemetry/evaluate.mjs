// Этап 13 плана source-intake-memory-telemetry: карточка ретроспективы.
// Чистые функции над JSON-документом анализа (analyze.mjs) и явными фактами
// вызывающего. CLI проверяет байты локальных evidence; чистые функции
// не читают store, задачи или файлы проекта.
//
// Закреплённые правила:
// - ретроспектива не меняет verdict, приёмку и публикацию (13.1); карточка
//   не содержит этих полей, валидатор их отвергает;
// - owner обязателен в каждом критерии; unknown требует пояснения (13.4);
// - смешанная или неподтверждённая атрибуция даёт INSUFFICIENT_DATA /
//   NOT_APPLICABLE по осям качества, FULFILLED/DEFICIENCY недопустимы (13.5);
// - из счётчиков, длительностей и факта загрузки skill качество и compliance
//   не выводятся: телеметрия не источник оценки (13.8, 12.1);
// - ровно один next_improvement (13.6);
// - активная фаза — только INTERIM-оценка с явной пометкой (13.7).

import {readFile, writeFile, mkdir, lstat, open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

export const REVIEW_CONTRACT = 'slider-diagram-agent-review-card-v1';
export const AXES = ['result', 'reliability', 'efficiency', 'constraints'];
export const STATUSES = ['FULFILLED', 'DEFICIENCY', 'INSUFFICIENT_DATA', 'NOT_APPLICABLE'];
export const OWNERS = ['agent', 'product', 'tool', 'environment', 'request', 'observability', 'unknown'];
export const FINALITIES = ['INTERIM', 'FINAL'];
const CRITERIA_IDS = ['stage-attribution', 'result-facts', 'reliability-facts', 'efficiency-policy', 'constraints-facts'];

export class EvaluateError extends Error {
  constructor(code, message) {
    super(message || code);
    this.name = 'EvaluateError';
    this.code = code;
  }
}

const sha256Hex = (value) => createHash('sha256').update(value).digest('hex');

function canonical(value) {
  if (value === undefined) return 'null';
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  const keys = Object.keys(value).filter(key => value[key] !== undefined).sort();
  return `{${keys.map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
}

const nonEmpty = (value) => typeof value === 'string' && value.trim().length > 0;

// sha256 доказательства — синтаксически 64 hex-символа: произвольная непустая
// строка доказательством не считается.
const isSha256Hex = (value) => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);

// Этап 13.7: FINAL требует трёх отдельных подтверждений — доставленные тесты,
// опубликованные документы, подтверждённый cleanup — каждое со своим
// evidence {id, path, sha256}. Отсутствие любого запрещает FINAL; INTERIM
// доступен всегда. Одного свободного утверждения недостаточно.
const FINAL_BASIS_KEYS = ['tests', 'docs', 'cleanup'];

function validateFinalBasis(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return [{code: 'FINAL_BASIS_INVALID', message: 'final_basis должен быть объектом {tests, docs, cleanup}: три отдельных подтверждения-evidence'}];
  }
  const issues = [];
  for (const key of FINAL_BASIS_KEYS) {
    const evidence = value[key];
    if (!evidence || typeof evidence !== 'object' || Array.isArray(evidence)) {
      issues.push({code: 'FINAL_BASIS_INVALID', message: `final_basis.${key}: нужно подтверждение-evidence {id, path, sha256}`});
      continue;
    }
    if (!nonEmpty(evidence.id) || !nonEmpty(evidence.path)) {
      issues.push({code: 'FINAL_BASIS_INVALID', message: `final_basis.${key}: id и path обязательны и непусты`});
    }
    if (!isSha256Hex(evidence.sha256)) {
      issues.push({code: 'FINAL_EVIDENCE_INVALID', message: `final_basis.${key}: sha256 должен быть 64 hex-символами`});
    }
  }
  return issues;
}

const NEXT_IMPROVEMENT = {
  VERIFIED_STAGE: 'К следующей задаче приложить к ретроспективе проверяемые факты по критериям result/reliability: телеметрия доказывает наблюдения, но не качество (этап 13.8).',
  UNBOUND: 'Выполнить одноразовую явную привязку сессии к задаче и фазе до следующей ретроспективы: без подтверждённой атрибуции оценка качества недопустима (этап 13.5).',
  MIXED_SESSION: 'Не смешивать в одной сессии несколько задач или фаз: для следующей ретроспективы обеспечить ровно одну явную привязку (этап 13.5).',
  EMPTY: 'Подтвердить решение пользователя о сборе наблюдений: без наблюдений ретроспектива не проводится, а пустой срез не оценивается (этап 12.1).'
};

function assertAnalysis(analysis) {
  if (!analysis || typeof analysis !== 'object' || Array.isArray(analysis)) {
    throw new EvaluateError('ANALYSIS_INVALID', 'анализ должен быть JSON-объектом');
  }
  if (!['VERIFIED_STAGE', 'UNBOUND', 'MIXED_SESSION', 'EMPTY'].includes(analysis.association)) {
    throw new EvaluateError('ANALYSIS_ASSOCIATION_INVALID', `association=${String(analysis.association)} не распознан`);
  }
  if (!analysis.observations || typeof analysis.observations !== 'object') {
    throw new EvaluateError('ANALYSIS_OBSERVATIONS_MISSING', 'в анализе нет observations');
  }
}

function attributionCriterion(analysis) {
  const base = {
    id: 'stage-attribution',
    axis: 'constraints',
    expectation: 'Сессия явно привязана ровно к одной задаче и фазе; атрибуция наблюдений подтверждена'
  };
  const binding = analysis.stage_binding;
  if (analysis.association === 'VERIFIED_STAGE') {
    return {...base, status: 'FULFILLED', owner: 'agent',
      fact: `сессия привязана к задаче ${binding?.taskId} фазе ${binding?.phase} (VERIFIED_STAGE)`, action: ''};
  }
  if (analysis.association === 'MIXED_SESSION') {
    return {...base, status: 'INSUFFICIENT_DATA', owner: 'observability',
      fact: 'наблюдения покрывают больше одной пары задача×фаза без однозначной привязки',
      action: 'разделить наблюдения по задачам/фазам; смешанная сессия не оценивается'};
  }
  if (analysis.association === 'UNBOUND') {
    return {...base, status: 'INSUFFICIENT_DATA', owner: 'observability',
      fact: 'события есть, привязки к задаче и фазе нет',
      action: 'выполнить одноразовую явную привязку сессии (bind) до следующей ретроспективы'};
  }
  return {...base, status: 'INSUFFICIENT_DATA', owner: 'observability',
    fact: 'наблюдений в срезе нет: сбор выключен или события не записаны',
    action: 'подтвердить решение пользователя о сборе наблюдений; пустой срез не оценивается'};
}

// Базовые критерии: телеметрия по себе не доказывает качество (13.8), поэтому
// по умолчанию критерии качества — INSUFFICIENT_DATA/NOT_APPLICABLE, а не
// выдуманный вывод. FULFILLED/DEFICIENCY появляются только из явных фактов.
function baseCriteria(analysis) {
  const attribution = analysis.association === 'VERIFIED_STAGE';
  const qualityFact = attribution
    ? `телеметрия даёт только наблюдения (${analysis.observations.events_total ?? 0} событий); качество и compliance из них не выводятся (этап 13.8)`
    : `атрибуция не подтверждена (${analysis.association}); вывод качества по этой сессии недопустим (этап 13.5)`;
  return [
    attributionCriterion(analysis),
    {
      id: 'result-facts',
      axis: 'result',
      expectation: 'Результат этапа подтверждён независимыми фактами (доставка тестов, документы, прогоны), а не наблюдениями телеметрии',
      fact: qualityFact,
      status: 'INSUFFICIENT_DATA',
      owner: 'observability',
      action: ''
    },
    {
      id: 'reliability-facts',
      axis: 'reliability',
      expectation: 'Сбои и блокеры зафиксированы и атрибутированы владельцем (product/tool/environment/request/agent)',
      fact: qualityFact,
      status: 'INSUFFICIENT_DATA',
      owner: 'observability',
      action: ''
    },
    {
      id: 'efficiency-policy',
      axis: 'efficiency',
      expectation: 'Оценка эффективности не выводится из числа вызовов, токенов, длительности, числа файлов и факта загрузки skill (этап 13.8)',
      fact: 'в данных только счётчики и наблюдаемые интервалы; они запрещены как основание оценки качества',
      status: 'NOT_APPLICABLE',
      owner: 'observability',
      action: ''
    },
    {
      id: 'constraints-facts',
      axis: 'constraints',
      expectation: 'Ограничения и внешние блокеры этапа зафиксированы с владельцем',
      fact: qualityFact,
      status: 'INSUFFICIENT_DATA',
      owner: 'observability',
      action: ''
    }
  ];
}

function applyFact(criterion, fact, analysis, options) {
  const id = fact.criterion_id;
  if (id === 'stage-attribution') {
    throw new EvaluateError('EVALUATE_FACT_LOCKED_CRITERION', 'атрибуция выводится из данных анализа и фактами не переопределяется');
  }
  if (!CRITERIA_IDS.includes(id)) {
    throw new EvaluateError('EVALUATE_FACT_UNKNOWN_CRITERION', `неизвестный критерий ${id}; допустимы: ${CRITERIA_IDS.join(', ')}`);
  }
  if (!nonEmpty(fact.fact)) throw new EvaluateError('EVALUATE_FACT_TEXT_REQUIRED', `${id}: факт должен быть непустой строкой`);
  if (!STATUSES.includes(fact.status)) {
    throw new EvaluateError('EVALUATE_FACT_STATUS_INVALID', `${id}: status=${String(fact.status)}`);
  }
  if (!OWNERS.includes(fact.owner)) {
    throw new EvaluateError('EVALUATE_FACT_OWNER_INVALID', `${id}: owner=${String(fact.owner)}; допустимы: ${OWNERS.join(', ')}`);
  }
  // 13.5: неподтверждённая атрибуция не даёт оценочных выводов ни из фактов.
  if (analysis.association !== 'VERIFIED_STAGE' && ['FULFILLED', 'DEFICIENCY'].includes(fact.status)) {
    throw new EvaluateError('EVALUATE_ASSOCIATION_LOCKED', `${id}: при association=${analysis.association} оценочные статусы запрещены`);
  }
  // Оценочный факт (FULFILLED/DEFICIENCY) требует явного доказательства:
  // id, path и sha256 указывает вызывающий. Хеш самого утверждения доказательством
  // не считается; для неоценочных статусов достаточно происхождения утверждения.
  if (['FULFILLED', 'DEFICIENCY'].includes(fact.status)) {
    const evidence = fact.evidence;
    const complete = evidence && typeof evidence === 'object'
      && nonEmpty(evidence.id) && nonEmpty(evidence.path) && nonEmpty(evidence.sha256);
    if (!complete) {
      throw new EvaluateError('EVALUATE_FACT_EVIDENCE_REQUIRED',
        `${id}: для status=${fact.status} нужно явное evidence {id, path, sha256}; хеш утверждения не доказательство`);
    }
    if (!isSha256Hex(evidence.sha256)) {
      throw new EvaluateError('EVALUATE_FACT_EVIDENCE_INVALID', `${id}: sha256 должен быть 64 hex-символами`);
    }
  }
  const evidence = fact.evidence && typeof fact.evidence === 'object'
    ? {
        id: nonEmpty(fact.evidence.id) ? fact.evidence.id : `fact:${id}`,
        path: typeof fact.evidence.path === 'string' ? fact.evidence.path : '',
        sha256: nonEmpty(fact.evidence.sha256) ? fact.evidence.sha256 : sha256Hex(canonical(fact))
      }
    : {id: `fact:${id}`, path: '', sha256: sha256Hex(canonical(fact))};
  return {
    ...criterion,
    fact: fact.fact.trim(),
    status: fact.status,
    owner: fact.owner,
    action: typeof fact.action === 'string' ? fact.action.trim() : '',
    owner_note: typeof fact.owner_note === 'string' && fact.owner_note.trim() ? fact.owner_note.trim() : undefined,
    evidence
  };
}

function chooseNextImprovement(association, criteria) {
  if (association !== 'VERIFIED_STAGE') return NEXT_IMPROVEMENT[association];
  const axisPriority = ['result', 'reliability', 'constraints', 'efficiency'];
  const deficiency = criteria
    .filter(item => item.id !== 'stage-attribution' && item.status === 'DEFICIENCY' && nonEmpty(item.action))
    .sort((a, b) => axisPriority.indexOf(a.axis) - axisPriority.indexOf(b.axis))[0];
  return deficiency ? deficiency.action : NEXT_IMPROVEMENT.VERIFIED_STAGE;
}

// Построение карточки. options:
//   facts — массив фактов вызывающего [{criterion_id, fact, status, owner, action, owner_note?, evidence?}];
//   finality — 'INTERIM' (по умолчанию) или 'FINAL';
//   finalBasis — обязательное основание для FINAL;
//   analysisPath / analysisSha256 — происхождение анализа для evidence;
//   generatedAt — точка времени (детерминизм в тестах).
export function evaluateAnalysis(analysis, options = {}) {
  assertAnalysis(analysis);
  const finality = options.finality === undefined ? 'INTERIM' : options.finality;
  if (!FINALITIES.includes(finality)) {
    throw new EvaluateError('EVALUATE_FINALITY_INVALID', `finality=${String(finality)}; допустимы: ${FINALITIES.join(', ')}`);
  }
  let finalityNote;
  let finalBasisField;
  if (finality === 'FINAL') {
    // Этап 13.7: итоговая оценка требует трёх отдельных подтверждений.
    if (options.finalBasis === undefined || options.finalBasis === null) {
      throw new EvaluateError('EVALUATE_FINAL_BASIS_REQUIRED',
        'FINAL требует основание {tests, docs, cleanup} с подтверждениями-evidence; без него доступен только INTERIM (этап 13.7)');
    }
    const issues = validateFinalBasis(options.finalBasis);
    if (issues.length) {
      throw new EvaluateError('EVALUATE_FINAL_BASIS_INVALID', issues.map(item => `${item.code}: ${item.message}`).join('; '));
    }
    finalBasisField = Object.fromEntries(FINAL_BASIS_KEYS.map(key => [key, {
      id: options.finalBasis[key].id,
      path: options.finalBasis[key].path,
      sha256: options.finalBasis[key].sha256
    }]));
    finalityNote = 'Итоговая ретроспектива по явно указанным подтверждениям: доставка тестов, публикация документов и cleanup (final_basis). Смысл доказательств проверяет исполнитель; хеш подтверждает только целостность файла.';
  } else {
    finalityNote = 'Промежуточная оценка активной фазы: не является итоговой ретроспективой, не меняет verdict, приёмку и публикацию (этапы 13.1, 13.7).';
  }

  const analysisEvidence = {
    id: nonEmpty(analysis.id) ? analysis.id : 'analysis',
    path: typeof options.analysisPath === 'string' ? options.analysisPath : '',
    sha256: nonEmpty(options.analysisSha256) ? options.analysisSha256 : sha256Hex(canonical(analysis))
  };
  let criteria = baseCriteria(analysis).map(criterion => ({...criterion, evidence: {...analysisEvidence}}));

  const facts = Array.isArray(options.facts) ? options.facts : [];
  if (options.facts !== undefined && !Array.isArray(options.facts)) {
    throw new EvaluateError('EVALUATE_FACTS_INVALID', 'facts должен быть массивом');
  }
  // Неизвестный критерий в фактах не отбрасывается молча: fail-closed.
  for (const fact of facts) {
    const id = fact && fact.criterion_id;
    if (!CRITERIA_IDS.includes(id)) {
      throw new EvaluateError('EVALUATE_FACT_UNKNOWN_CRITERION', `неизвестный критерий ${String(id)}; допустимы: ${CRITERIA_IDS.join(', ')}`);
    }
  }
  criteria = criteria.map(criterion => {
    const fact = facts.find(item => item && item.criterion_id === criterion.id);
    return fact ? applyFact(criterion, fact, analysis, options) : criterion;
  });

  const binding = analysis.stage_binding ?? null;
  const card = {
    schema_version: 1,
    contract: REVIEW_CONTRACT,
    task_id: binding ? binding.taskId : null,
    stage: binding ? binding.phase : null,
    finality,
    finality_note: finalityNote,
    ...(finality === 'FINAL' ? {final_basis: finalBasisField} : {}),
    next_improvement: chooseNextImprovement(analysis.association, criteria),
    scope: {
      association: analysis.association,
      session_id: analysis.filter && typeof analysis.filter.session === 'string' ? analysis.filter.session : null,
      from: analysis.filter && typeof analysis.filter.from === 'string' ? analysis.filter.from : null,
      to: analysis.filter && typeof analysis.filter.to === 'string' ? analysis.filter.to : null,
      evidence: [analysisEvidence]
    },
    criteria,
    generated_at: options.generatedAt === undefined ? new Date().toISOString() : new Date(options.generatedAt).toISOString(),
    notes: [
      'Ретроспектива не меняет verdict и приёмку, не запускает повторное тестирование и не является основанием публикации (этап 13.1).',
      'Владелец проблемы указан в каждом критерии; unknown допускается только с пояснением (этап 13.4).'
    ].concat(
      analysis.observations && analysis.observations.truncated === true
        ? ['Срез наблюдений усечён (truncated=true): счётчики не полны, выводы о полноте этапа недопустимы.']
        : []
    )
  };
  const validation = validateReviewCard(card);
  if (!validation.ok) {
    throw new EvaluateError('EVALUATE_CARD_INVALID', validation.issues.map(issue => `${issue.code}: ${issue.message}`).join('; '));
  }
  return card;
}

// Независимый валидатор карточки: теми же правилами проверяет и карточки,
// собранные вручную, не только сгенерированные.
export function validateReviewCard(card) {
  const issues = [];
  const issue = (code, message) => issues.push({code, message});
  if (!card || typeof card !== 'object' || Array.isArray(card)) {
    return {ok: false, issues: [{code: 'CARD_INVALID', message: 'карточка должна быть JSON-объектом'}]};
  }
  if (card.schema_version !== 1) issue('SCHEMA_VERSION_INVALID', `schema_version=${String(card.schema_version)}`);
  for (const key of ['verdict', 'product_verdict', 'approval', 'publication', 'acceptance', 'product_pass']) {
    if (Object.hasOwn(card, key)) issue('REVIEW_FORBIDDEN_FIELD', `${key}: ретроспектива не меняет verdict, приёмку и публикацию (этап 13.1)`);
  }
  if (typeof card.next_improvement !== 'string' || card.next_improvement.trim().length === 0) {
    issue('NEXT_IMPROVEMENT_INVALID', 'ровно один непустой next_improvement (этап 13.6)');
  }
  if (!FINALITIES.includes(card.finality)) issue('FINALITY_INVALID', `finality=${String(card.finality)}`);
  else if (card.finality === 'INTERIM' && !nonEmpty(card.finality_note)) {
    issue('FINALITY_NOTE_MISSING', 'INTERIM-оценка требует явной пометки, что она не итоговая (этап 13.7)');
  }
  // Этап 13.7: внешняя FINAL-карточка обязана нести те же три подтверждения.
  if (card.finality === 'FINAL') {
    if (!card.final_basis) {
      issue('FINAL_BASIS_MISSING', 'FINAL требует final_basis {tests, docs, cleanup} с подтверждениями-evidence (этап 13.7)');
    } else {
      for (const item of validateFinalBasis(card.final_basis)) issue(item.code, item.message);
    }
  }
  const scope = card.scope;
  if (!scope || typeof scope !== 'object') issue('SCOPE_INVALID', 'нет scope');
  else {
    if (!['VERIFIED_STAGE', 'UNBOUND', 'MIXED_SESSION', 'EMPTY'].includes(scope.association)) {
      issue('SCOPE_ASSOCIATION_INVALID', `association=${String(scope.association)}`);
    }
    if (!Array.isArray(scope.evidence) || scope.evidence.length === 0) {
      issue('SCOPE_EVIDENCE_MISSING', 'scope.evidence не может быть пустым');
    }
    // VERIFIED_STAGE невозможно без реальной привязки к задаче и фазе.
    if (scope.association === 'VERIFIED_STAGE' && (!nonEmpty(card.task_id) || !nonEmpty(card.stage))) {
      issue('VERIFIED_WITHOUT_BINDING', 'VERIFIED_STAGE требует реальную привязку: task_id и stage не пустые');
    }
  }
  if (!Array.isArray(card.criteria) || card.criteria.length === 0) {
    issue('CRITERIA_MISSING', 'criteria должен быть непустым массивом');
  } else {
    const seen = new Set();
    for (const criterion of card.criteria) {
      if (!criterion || typeof criterion !== 'object') {
        issue('CRITERION_INVALID', 'критерий должен быть объектом');
        continue;
      }
      if (!nonEmpty(criterion.id)) issue('CRITERION_ID_MISSING', 'у критерия нет id');
      else if (seen.has(criterion.id)) issue('CRITERION_ID_DUPLICATE', `повтор id ${criterion.id}`);
      else seen.add(criterion.id);
      if (!AXES.includes(criterion.axis)) issue('AXIS_INVALID', `${criterion.id}: axis=${String(criterion.axis)}`);
      if (!nonEmpty(criterion.expectation)) issue('EXPECTATION_MISSING', `${criterion.id}: нет expectation`);
      if (!nonEmpty(criterion.fact)) issue('FACT_MISSING', `${criterion.id}: нет fact`);
      if (!STATUSES.includes(criterion.status)) issue('STATUS_INVALID', `${criterion.id}: status=${String(criterion.status)}`);
      if (!OWNERS.includes(criterion.owner)) issue('OWNER_MISSING_OR_INVALID', `${criterion.id}: owner обязателен из ${OWNERS.join(', ')} (этап 13.4)`);
      else if (criterion.owner === 'unknown' && !nonEmpty(criterion.owner_note)) {
        issue('OWNER_UNKNOWN_WITHOUT_NOTE', `${criterion.id}: unknown требует пояснения, почему владелец не установлен (этап 13.4)`);
      }
      if (criterion.status === 'DEFICIENCY' && !nonEmpty(criterion.action)) {
        issue('DEFICIENCY_WITHOUT_ACTION', `${criterion.id}: DEFICIENCY требует action`);
      }
      const evidence = criterion.evidence;
      if (!evidence || typeof evidence !== 'object' || !nonEmpty(evidence.id) || !nonEmpty(evidence.sha256) || typeof evidence.path !== 'string') {
        issue('EVIDENCE_INVALID', `${criterion.id}: evidence требует id, sha256 и path (пустая строка допустима для path)`);
      } else if (!isSha256Hex(evidence.sha256)) {
        issue('EVIDENCE_SHA256_INVALID', `${criterion.id}: sha256 должен быть 64 hex-символами`);
      } else if (['FULFILLED', 'DEFICIENCY'].includes(criterion.status) && !nonEmpty(evidence.path)) {
        // Оценочный статус опирается на внешнее доказательство: пустой path
        // означает, что доказательства нет, хеш утверждения не считается.
        issue('EVIDENCE_REQUIRED_FOR_STATUS', `${criterion.id}: status=${criterion.status} требует evidence с непустым path`);
      }
      // 13.5: неподтверждённая или смешанная атрибуция не даёт оценочных
      // выводов по осям качества (защита внешних карточек, не только MIXED).
      if (scope && scope.association !== 'VERIFIED_STAGE' && ['FULFILLED', 'DEFICIENCY'].includes(criterion.status)) {
        issue('ASSOCIATION_QUALITY_CONCLUSION', `${criterion.id}: при association=${scope.association} ось ${criterion.axis} даёт только INSUFFICIENT_DATA или NOT_APPLICABLE (этап 13.5)`);
      }
    }
  }
  return {ok: issues.length === 0, issues};
}

// Проверка целостности, а не смысла доказательств и не разрешение публикации.
// Относительные пути разрешаются от cwd вызывающего. Поток не загружает
// содержимое evidence в память целиком и не выводит его в диагностику.
export async function verifyReviewEvidence(card, {cwd = process.cwd(), output} = {}) {
  const evidence = [
    ...(card.scope?.evidence ?? []),
    ...(card.criteria ?? []).map(item => item.evidence),
    ...Object.values(card.final_basis ?? {})
  ].filter(item => nonEmpty(item?.path));
  const checked = new Map();
  for (const item of evidence) {
    if (!isSha256Hex(item.sha256)) throw new EvaluateError('EVIDENCE_SHA256_INVALID');
    const file = path.resolve(cwd, item.path);
    if (output && file === path.resolve(cwd, output)) throw new EvaluateError('OUTPUT_OVERWRITES_EVIDENCE');
    let actual = checked.get(file);
    if (!actual) {
      let handle;
      try {
        if (!(await lstat(file)).isFile()) throw new EvaluateError('EVIDENCE_UNAVAILABLE');
        handle = await open(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
        if (!(await handle.stat()).isFile()) throw new EvaluateError('EVIDENCE_UNAVAILABLE');
        const digest = createHash('sha256');
        for await (const chunk of handle.createReadStream({autoClose: false})) digest.update(chunk);
        actual = digest.digest('hex');
        checked.set(file, actual);
      } catch { throw new EvaluateError('EVIDENCE_UNAVAILABLE'); }
      finally { await handle?.close(); }
    }
    if (actual !== item.sha256) throw new EvaluateError('EVIDENCE_HASH_MISMATCH');
  }
  return {checked: checked.size};
}

function usage() {
  return [
    'использование: node scripts/agent-telemetry/evaluate.mjs --analysis <file> --review <out> [--facts <file>] [--finality interim|final] [--final-basis <file.json>]',
    'final_basis — JSON {tests, docs, cleanup}: три подтверждения-evidence {id, path, sha256-64hex}; без любого из них FINAL невозможен (этап 13.7)',
    'карточка пишется только после успешной валидации; невалидная карточка не сохраняется'
  ].join('\n');
}

export async function runCli(argv) {
  const args = [...argv];
  const read = (name) => {
    const index = args.indexOf(name);
    if (index === -1) return undefined;
    const value = args[index + 1];
    if (!value || value.startsWith('--')) throw new EvaluateError('EVALUATE_ARGUMENT_INVALID');
    args.splice(index, 2);
    return value;
  };
  const analysisPath = read('--analysis');
  const reviewPath = read('--review');
  const factsPath = read('--facts');
  const finalityRaw = read('--finality');
  const finalBasisPath = read('--final-basis');
  if (args.length > 0 || args.includes('--help') || args.includes('-h')) {
    process.stderr.write(`${usage()}\n`);
    return 2;
  }
  if (!analysisPath || !reviewPath) {
    process.stderr.write(`EVALUATE_ARGS_REQUIRED: ${usage()}\n`);
    return 2;
  }
  let analysis;
  let analysisBytes;
  try {
    analysisBytes = await readFile(analysisPath, 'utf8');
    analysis = JSON.parse(analysisBytes);
  } catch {
    throw new EvaluateError('ANALYSIS_INVALID_JSON');
  }
  let facts;
  if (factsPath) {
    try {
      const parsed = JSON.parse(await readFile(factsPath, 'utf8'));
      facts = Array.isArray(parsed) ? parsed : parsed.facts;
    } catch {
      throw new EvaluateError('FACTS_INVALID_JSON');
    }
    if (!Array.isArray(facts)) throw new EvaluateError('EVALUATE_FACTS_INVALID', 'facts должен быть массивом или {facts:[...]}');
  }
  const finality = finalityRaw === undefined ? 'INTERIM' : finalityRaw.toUpperCase();
  let finalBasis;
  if (finalBasisPath) {
    try {
      finalBasis = JSON.parse(await readFile(finalBasisPath, 'utf8'));
    } catch {
      throw new EvaluateError('FINAL_BASIS_INVALID_JSON');
    }
  }
  const card = evaluateAnalysis(analysis, {
    facts,
    finality,
    finalBasis,
    analysisPath,
    analysisSha256: sha256Hex(analysisBytes),
    generatedAt: new Date().toISOString()
  });
  const target = path.resolve(reviewPath);
  await verifyReviewEvidence(card, {output: target});
  await mkdir(path.dirname(target), {recursive: true});
  await writeFile(target, JSON.stringify(card, null, 2) + '\n', {encoding: 'utf8', mode: 0o600, flag: 'wx'});
  process.stdout.write(`${JSON.stringify({ok: true, review: target, finality: card.finality, criteria: card.criteria.length, next_improvement: card.next_improvement})}\n`);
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
      process.stderr.write(`${error instanceof EvaluateError ? error.code : 'EVALUATE_FAILED'}\n`);
      process.exitCode = 2;
    });
}
