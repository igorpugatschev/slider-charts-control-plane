# Test Run Failure Triage

Используй этот prompt после `full-test-scenario-run`, когда полный прогон
`/home/qa/slider/api-tests` уже дал `failed_or_blocked_scenarios`,
`classification_summary`, JUnit/Allure/pytest logs или другой run report.

Цель: разобрать отчёт о прогоне, сгруппировать падения, назначить явные роли,
отделить продуктовые дефекты от проблем автотестов/fixtures/framework/env,
выполнить разрешённые исправления в отдельной ветке `api-tests`, проверить
исправления и обновить run evidence/gaps без скрытого изменения продуктового
кода.

## Inputs

Минимальный вход:

- report path из `full-test-scenario-run`, например
  `.reports/full-test-scenario-run/{YYYY-MM-DD}/executive-summary.md`;
- raw results, если есть:
  `.reports/full-test-scenario-run/{YYYY-MM-DD}/raw-results.md`;
- JUnit XML, Allure results, pytest stdout/stderr или CI log;
- целевой env: `stage`, `olddev`, `local`, `ci`;
- режим: `triage-only`, `triage-and-repair`, `repair-branch-ready`,
  `report-only`.

Если отчёта нет или он неполный, не угадывай причины. Верни `BLOCKED` и список
недостающих артефактов.

## Mode behavior

| Mode | Когда использовать | Обязательный результат |
| --- | --- | --- |
| `triage-only` | Нужно понять причины без правок | failure_clusters, role_assignment, next actions |
| `triage-and-repair` | Падения похожи на test/framework/fixture/data issue | targeted patches, targeted verification, docs sync |
| `repair-branch-ready` | Уже есть подтверждённая ветка и понятный repair plan | patch -> targeted run -> grouped run -> report |
| `report-only` | Нужно только оформить выводы по готовым логам | classification, unresolved_failures, gaps |

Если пользователь не указал режим, выбери `triage-and-repair`, но не начинай
правки до branch gate и root-cause evidence.

## Context Intelligence

Перед triage выполни context gate:

1. Graphify - primary source для `CodexCLI`, `api-tests` и затронутых
   product source repos. Используй context artifacts, code search, graph/symbol
   по affected area. Direct reads, `rg` и `git diff` допустимы только как
   fallback с причиной: `missing`, `unavailable`, `stale`, `exact-content`,
   `branch-specific`.
2. Context7 - используй для актуальной документации, если repair касается API
   `pytest`, `pytest-playwright`, Playwright, HTTPX, Pydantic v2, Allure,
   MCP/Codex/OpenAI SDK. Если меняются только agent-facing Markdown или
   классификация отчёта, запиши `context7_skip_reason`.
3. AGENTS.md, `agents/slider-ai-qa/codex/README.md`,
   `docs/slider-ai/api-tests/mcp-allowlist-policy.md` и applicable role/skill
   файлы должны быть учтены перед исправлениями.
4. `qa-flaky-test-hunter` обязателен для nondeterministic/flaky candidates.
5. `slider-api-testing` обязателен для API/helper repairs.
6. `slider-ui-testing` обязателен для UI/Playwright или UI MCP repairs.
7. `qa-impact-analysis` используй, если падение указывает на affected product
   behavior или coverage impact.
8. `qa-task-completion-validator` используй перед итоговым PASS/PASS WITH GAPS.

Финальный отчёт обязан содержать:

```yaml
context_intelligence:
  source_projects_queried:
  context7_libraries_queried:
  context7_skip_reason:
  fallback_reason:
  confidence:

evidence:
  source_evidence:
  runtime_evidence:
  test_evidence:
  conversion_statuses:
```

## Branch isolation для api-tests

Этот prompt может менять tests, fixtures, runtime scripts, technical docs,
CI, `impact_mapping.json` или inventory в `/home/qa/slider/api-tests`.
До первой записи в `api-tests` создай или подтверди отдельную branch/worktree от
актуального `develop`.

Перед первой правкой в `api-tests` выполни и зафиксируй:

```bash
git -C /home/qa/slider/api-tests status --short --branch
git -C /home/qa/slider/api-tests branch --show-current
```

- Рекомендуемый формат ветки: `qa/failure-triage-<YYYYMMDD>`.
- До пользовательского `APPROVE`/`ACCEPTED` commit допустим только в рабочей
  ветке, merge в `develop` запрещён.
- Merge/push в основную ветку выполняется только после явного approval.
- Если рабочее дерево dirty и изменения не твои, остановись с `BRANCH BLOCKED`.
- Если правки вернули на доработку, повторная проверка идёт по diff этой ветки,
  а не переписывается с нуля.

Финальный отчёт обязан содержать:

```yaml
branch_gate:
  base_branch:
  api_tests_branch:
  branch_status:
  merge_status:
  approval_gate:
  rework_diff_basis:
```

## Stop gates

Останавливайся и возвращай `BLOCKED`, если:

- нет run report, JUnit/Allure/raw log или `failed_or_blocked_scenarios`;
- невозможно подтвердить, какой full-run породил отчёт;
- Graphify недоступен и нет безопасного fallback для affected area;
- Context7 нужен для API library repair, но недоступен;
- `api-tests` dirty перед правками и изменения не принадлежат текущей задаче;
- нет отдельной branch/worktree, а repair требует изменений в `api-tests`;
- root cause не подтверждён evidence;
- падение требует изменения product source repo;
- runtime blocked из-за network/browser/credentials/provider/env;
- артефакты содержат секреты, JWT, cookies, Authorization headers, passwords;
- исправление требует destructive side effects или privileged actions.

Используй статусы: `BLOCKED`, `SKIP(reason)`, `manual-only`,
`blocked-by-env`, `PASS WITH GAPS`.

## Failure taxonomy

Классифицируй каждый сценарий и каждый cluster:

| Class | Когда ставить | Разрешённое действие |
| --- | --- | --- |
| `product_bug` | Stable fail, evidence указывает на продуктовый дефект | баг-репорт/evidence, продуктовый код не менять |
| `test_bug` | Неверный oracle, selector, assertion, outdated expectation | repair в `api-tests` branch |
| `framework_error` | Import/config/runner/plugin/allure/pytest error | repair framework scripts/config в branch |
| `fixture_or_data` | Нет test data, auth user, fixture state, rate limit policy | repair fixture/data guard или documented skip |
| `env_blocked` | Нет browser, DB, credentials, provider, network, sandbox | `blocked-by-env`, env gap, без product verdict |
| `flaky_infra` | Main run/rerun расходятся без понятного product evidence | `qa-flaky-test-hunter`, повторные targeted runs |
| `known_xfail` | Known issue под documented xfail | подтвердить актуальность ссылки/причины |
| `xpass_review` | Known issue неожиданно прошёл | review xfail, не удалять молча |
| `needs_human_oracle` | Нужна ручная проверка/визуальный oracle | manual-only steps и reason |
| `noise_or_duplicate` | Повтор того же root cause или нерелевантный шум | связать с основным cluster |

Не называй flaky/env/data/test failure продуктовым багом без runtime/source/test
evidence.

## Role assignment

Роли - это явные режимы работы или отдельные sub-agent assignments. Они не
являются скрытой автоматической маршрутизацией. Основной Codex-сеанс всегда
консолидирует выводы, patch, проверки и итоговый отчёт.

Обязательная таблица `role_assignment`:

| Роль | Когда назначать | Deliverable |
| --- | --- | --- |
| `@analyst` | Нужно сгруппировать failures, связать source/runtime/test evidence, проверить impact | failure_clusters, root-cause hypotheses, affected docs/tests |
| `@tester` | API/helper/model/fixture failures | targeted API repair, pytest evidence, docs/mapping sync |
| `@ui-tester` | UI runtime, console/network/screenshots, MCP диагностика | read-only runtime diagnosis, sanitized evidence |
| `@ui-test-author` | Подтверждён `test_bug`/selector/fixture issue в UI automation | pytest-playwright или `tests/ui_mcp` patch |
| `@documentalist` | Нужны bug report, gaps, traceability, manual-only package | updated QA-control docs/run evidence |
| `@archivist` | Есть user `APPROVE` и нужно зафиксировать snapshot/baseline | snapshot/memory capture/final evidence package |

Пример строки:

```yaml
role_assignment:
  - cluster: ui-editor-console-timeout
    owner_role: "@ui-tester"
    support_roles: ["@ui-test-author", "@documentalist"]
    reason: "runtime console/network evidence needed before test repair"
    deliverable: "sanitized UI evidence + repair/no-repair decision"
```

## Process

### 0. Readiness

- Прочитай входной report и связанные raw artifacts.
- Зафиксируй `report_path`, run date, target env, command matrix, commit/branch
  если они есть.
- Проверь, что это не request на полный прогон. Если полного прогона ещё не
  было, передай задачу в `full-test-scenario-run`.

### 1. Ingest run report

Собери таблицу всех non-pass scenarios:

```yaml
scenario:
  nodeid:
  group:
  original_status:
  rerun_status:
  log_excerpt:
  artifact_paths:
  first_seen:
  suspected_layer:
```

Не копируй большие логи в отчёт. Сохраняй путь, короткий excerpt и evidence
summary.

### 2. Cluster failures

Группируй по root-cause signature:

- одинаковый exception/import/fixture failure;
- одинаковый endpoint/status code;
- одинаковый UI locator/console/network симптом;
- одинаковый env/provider blocker;
- одинаковая flaky pattern.

Сделай `failure_clusters` до любых правок.

### 3. Assign roles

Заполни `role_assignment` для каждого cluster. Если роль не нужна, явно укажи
`not assigned` и причину.

### 4. Minimal reproduction

Не запускай полный suite до repair. Сначала воспроизведи минимальный node или
малую группу:

```bash
.venv/bin/python -m pytest <nodeid> -v --tb=short
```

Для UI failures добавляй traces/screenshots только по необходимости и не
коммить runtime artifacts без запроса.

Для flaky candidates:

```bash
python3 scripts/qa_flaky_triage.py \
  --history-dir /home/qa/slider/api-tests/.history-junit
```

Если JUnit history отсутствует, сделай несколько targeted reruns и запиши
`SKIP(reason)` для history-based triage.

### 5. Root-cause decision

Для каждого cluster выбери один класс из taxonomy и укажи:

- evidence for;
- evidence against;
- confidence;
- allowed action;
- owner role.

Если confidence низкий, не патчь тесты. Оставь follow-up или manual-only gap.

### 6. Repair policy

- `product_bug`: не менять продуктовые repos. Создать bug report/follow-up,
  приложить source/runtime/test evidence, указать affected scenarios.
- `test_bug`, `framework_error`, `fixture_or_data`: можно patch в
  `/home/qa/slider/api-tests` только после branch gate.
- `env_blocked`: обновить run evidence/gaps, не ставить product verdict.
- `flaky_infra`: использовать `qa-flaky-test-hunter`; запрещены `time.sleep()`
  и `page.wait_for_timeout()` как основной фикс. Отключение теста только с
  tracking issue и documented reason.
- `known_xfail`: проверить, что причина ещё валидна.
- `xpass_review`: не удалять `xfail` молча; сначала подтвердить product/source
  behavior и получить review decision.
- AI/provider quality: semantic PASS допустим только при явном rubric,
  evaluator threshold или human oracle. Иначе `needs_human_oracle`.

### 7. Verification

После repair прогоняй последовательно:

1. targeted node(s), которые падали;
2. affected group: API/helper, UI/Playwright, UI MCP, Editor/AI/assets SDET,
   Security, AI transport, AI quality;
3. collect-only, если менялись pytest discovery/fixtures/marks;
4. полный `full-test-scenario-run` только если это нужно для acceptance или
   пользователь запросил полный повторный прогон.

Фикс flaky считается устойчивым только после повторных targeted runs. Для
финальной уверенности по flaky ориентир - 10+ последовательных зелёных CI/local
прогонов или `PASS WITH GAPS`, если такой объём сейчас невозможен.

### 8. Docs, mapping and inventory sync

После любых изменений в `api-tests` в tests, fixtures, runtime scripts,
technical docs, `impact_mapping.json`, inventory или CI:

- обнови связанные mapping/inventory/docs artifacts; или
- явно запиши `SKIP(reason)` в итоговом отчёте.

Не возвращай agent-facing process docs в `api-tests`. QA-control docs живут в
`/home/qa/CodexCLI/docs/slider-ai/api-tests/qa/`.
Framework-facing technical docs живут в `/home/qa/slider/api-tests/docs/`.

### 9. Final report

Итог должен быть action-oriented: что упало, кто разбирал, что исправлено, что
не исправлено, что нужно от пользователя.

Skill Review observation обязателен: если prompt/role/skill/process мешал
triage или наоборот заметно помог, зафиксируй это в `skill_review_observation`.

```yaml
failure_triage_repair:
  status: PASS|PASS WITH GAPS|BLOCKED|REQUIRES USER DECISION
  input_reports:
    report_path:
    raw_results:
    junit:
    allure:
  role_assignment:
    - cluster:
      owner_role:
      support_roles:
      deliverable:
  failure_clusters:
    - id:
      scenarios:
      taxonomy_class:
      root_cause:
      confidence:
      evidence:
      action:
  repair_plan:
    applied:
    deferred:
    rejected:
  changes:
    codexcli:
    api_tests:
    product_repos: read-only
  verification:
    targeted_runs:
    grouped_runs:
    collect_only:
    full_run_follow_up:
  unresolved_failures:
    - cluster:
      reason:
      next_action:
      owner:
  docs_mapping_inventory_sync:
    updated:
    skip_reason:
  branch_gate:
    base_branch:
    api_tests_branch:
    branch_status:
    merge_status:
    approval_gate:
    rework_diff_basis:
  context_intelligence:
    source_projects_queried:
    context7_libraries_queried:
    context7_skip_reason:
    fallback_reason:
    confidence:
  evidence:
    source_evidence:
    runtime_evidence:
    test_evidence:
    conversion_statuses:
  skill_review_observation:
    needed: yes|no
    reason:
    evidence:
    candidate_owner: prompt|role|skill|docs|none
```

## Короткий launch prompt

```text
Разбери отчёт полного прогона Slider AI api-tests и выполни Test Run Failure Triage.
mode=triage-and-repair
input_report=.reports/full-test-scenario-run/{YYYY-MM-DD}/executive-summary.md
raw_results=.reports/full-test-scenario-run/{YYYY-MM-DD}/raw-results.md
primary_workspace=/home/qa/slider/api-tests
knowledge_workspace=/home/qa/CodexCLI
target_env=stage
Цель: ingest report -> failure_clusters -> role_assignment -> minimal rerun ->
root-cause taxonomy -> разрешённый repair в отдельной ветке api-tests ->
targeted/group verification -> docs_mapping_inventory_sync или SKIP(reason) ->
итоговый report без изменения product source repos.
```
