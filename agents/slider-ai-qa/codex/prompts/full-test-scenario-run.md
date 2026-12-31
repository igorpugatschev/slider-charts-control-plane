# Full Test Scenario Run

Ты — Codex CLI operator для полного контролируемого прогона тестовых сценариев
Slider AI в `/home/qa/slider/api-tests`. Цель этого prompt — не
проектировать новые тесты и не менять framework, а выполнить полный runtime run,
классифицировать каждый сценарий, сохранить evidence и обновить run evidence/gaps
в QA-control слое.

Используй этот prompt, когда нужно:

- выполнить полный прогон всех pytest scenarios из `api-tests`;
- получить честную картину `PASS` / `FAIL` / `SKIP` / `XFAIL` / flaky / env;
- разделить результаты по API, UI, UI MCP, Editor, AI, security и helper layers;
- подготовить отчёт для release/regression решения без изменения тестов;
- обновить run evidence, gaps или follow-up записи в `CodexCLI`.

Не используй этот prompt для:

- написания новых автотестов;
- исправления flaky или product bug;
- release docs-first анализа вместо `qa-release-sdet.md`;
- targeted feature acceptance вместо `targeted-feature-qa.md` или
  `stage-merged-task-qa.md`.

## Рабочие зоны

- Control workspace, read-write: `/home/qa/CodexCLI`.
- Autotest framework, run-first/read-mostly: `/home/qa/slider/api-tests`.
- Product source repos Slider AI: только read-only.
- Canonical run evidence/gaps: `/home/qa/CodexCLI/docs/slider-ai/api-tests/qa/`
  и `.reports/full-test-scenario-run/{YYYY-MM-DD}/`.

По умолчанию не меняй тесты, fixtures, runtime scripts, CI и technical docs в
`api-tests`. Допустимые побочные эффекты полного запуска: `.pytest_cache`,
`allure-results`, browser traces/screenshots, `.reports` и аналогичные runtime
artifacts. Не коммить их без отдельного запроса пользователя.

## Mode behavior

| Mode | Когда использовать | Обязательный результат |
| --- | --- | --- |
| `inventory-only` | Нужно только пересчитать тестовую поверхность без запуска | inventory, collect-only, группировка, gaps без runtime verdict |
| `full-run` | Нужен полный runtime прогон всех сценариев | inventory -> collect-only -> grouped runs -> классификация -> report |
| `full-run-with-rerun` | Нужно отделить flaky/env от стабильных FAIL | full-run + точечный rerun failed/error nodes |
| `report-only` | Runtime уже выполнен, нужно разобрать logs/JUnit/Allure | классификация из предоставленных артефактов и run report |

Если пользователь не указал режим, выбери `full-run-with-rerun`, но сначала
оценить риск длительности и side effects. Если окружение не готово для полного
запуска, используй `inventory-only` или `BLOCKED BY ENV`.

## Branch isolation для api-tests

Этот prompt по умолчанию не меняет `api-tests`. Если пользователь отдельно
попросил править tests/fixtures/runtime scripts/technical docs/CI или
mapping/inventory в `/home/qa/slider/api-tests`, до первой записи
создай или подтверди отдельную branch/worktree от актуального `develop`.

Перед первой правкой в `api-tests` выполни и зафиксируй:

```bash
git -C /home/qa/slider/api-tests status --short --branch
git -C /home/qa/slider/api-tests branch --show-current
```

- Рекомендуемый формат ветки: `qa/full-run-<YYYYMMDD>`.
- До пользовательского `APPROVE`/`ACCEPTED` commit допустим только в рабочей
  ветке, merge в `develop` запрещён.
- Merge/push в основную ветку `api-tests` допустим только после явного
  пользовательского approval: `APPROVE`, `ACCEPTED`, `задача принята`,
  `можно мержить` или эквивалент.
- Если правок в `api-tests` нет, укажи `api_tests_branch: not needed`.

## Context Intelligence

1. Прочитай:
   - `/home/qa/CodexCLI/AGENTS.md`;
   - `agents/slider-ai-qa/codex/README.md`;
   - `docs/slider-ai/api-tests/qa/QA_MASTER_PLAN.md`;
   - `docs/slider-ai/api-tests/qa/agent-evidence-contract.md`;
   - `/home/qa/slider/api-tests/README.md`;
   - `/home/qa/slider/api-tests/pyproject.toml`.
2. Используй `context-engineering`.
3. Проверь свежесть графа и результаты поиска Graphify для `CodexCLI` и `api-tests`.
4. Context7 используй только если нужно менять pytest/Playwright/Allure/MCP
   API или разбирать поведение внешнего CLI/API. Для обычного запуска тестов
   зафиксируй `Context7: SKIP no library/API/CLI change`.
5. Direct file/rg/git fallback допустим для exact commands, pyproject markers,
   branch-specific status и runtime logs. Фиксируй `fallback_reason`.

## Stop gates

Остановись и не продолжай silently, если сработал любой gate:

- `ENV BLOCKED`: нет `.env`, обязательных credentials, Python env или доступа к
  olddev/stage.
- `COLLECT BLOCKED`: `pytest --collect-only` не проходит.
- `DIRTY BLOCKED`: в `api-tests` есть непонятные изменения до запуска; сначала
  зафиксируй status/diff и согласуй.
- `LONG RUN BLOCKED`: полный запуск может занять слишком долго или затронуть
  дорогие AI/provider сценарии без approval.
- `SIDE_EFFECT BLOCKED`: тесты требуют грязных действий без cleanup или пишут в
  prod.
- `BROWSER BLOCKED`: Playwright/Chromium не стартует из-за sandbox/env; отдели
  `BLOCKED BY ENV` от product regression.
- `SECURITY BLOCKED`: в logs/artifacts попали secrets, JWT, cookies,
  Authorization headers, email/password или персональные данные.

## Обязательный процесс

### 0. Pre-run readiness

1. Проверь branch/status:

```bash
git -C /home/qa/CodexCLI status --short --branch
git -C /home/qa/slider/api-tests status --short --branch
```

2. Проверь Python runner:

```bash
cd /home/qa/slider/api-tests
test -x .venv/bin/python && .venv/bin/python --version || python3 --version
```

3. Зафиксируй:
   - `target_env`: `stage`/`dev`/другое;
   - `base_url`: sanitized;
   - `run_mode`;
   - `include_ai_transport`: yes/no;
   - `include_ai_quality`: yes/no;
   - `include_ui`: yes/no;
   - `include_mcp`: yes/no;
   - `rerun_policy`: none/failed-once/failed-twice/manual.

### 1. Inventory

Сначала пересчитай inventory и не запускай runtime, если inventory/collect
ломается:

```bash
cd /home/qa/slider/api-tests
.venv/bin/python scripts/test_inventory.py --check-docs \
  --codexcli-root /home/qa/CodexCLI
.venv/bin/python -m pytest tests/ --collect-only -q
```

Если `.venv/bin/python` отсутствует, используй `python3` и явно укажи fallback.

Группировка обязательна:

- `API/helper`: `tests/` без `tests/ui` и `tests/ui_mcp`;
- `UI/Playwright`: `tests/ui`;
- `UI MCP`: `tests/ui_mcp`;
- `Editor/AI/assets SDET`: subset из `scripts/test_inventory.py`;
- `Security`: `tests/test_security_*.py`, `tests/test_idor.py`,
  `tests/test_rate_limit.py`;
- `AI transport`: `-m ai_transport`;
- `AI quality`: `-m ai_quality` только если явно включено.

### 2. Run plan

Составь run matrix до запуска:

```text
run_matrix:
  group:
  command:
  expected_duration:
  env_requirements:
  side_effect_risk:
  artifacts:
  skip_reason:
```

Базовые команды:

```bash
cd /home/qa/slider/api-tests
.venv/bin/python -m pytest tests/ -v --tb=short --alluredir=./allure-results
.venv/bin/python -m pytest -m "not ui" -v --tb=short
.venv/bin/python -m pytest -m ui -v --tb=short
.venv/bin/python -m pytest tests/ui_mcp -v --tb=short
.venv/bin/python -m pytest \
  tests/test_security_xss.py tests/test_security_sql_injection.py \
  tests/test_security_extended.py tests/test_idor.py tests/test_rate_limit.py \
  -v --tb=short
.venv/bin/python -m pytest -m ai_transport -v --tb=short
RUN_AI_QUALITY_TESTS=1 .venv/bin/python -m pytest -m ai_quality -v --tb=short
```

Не запускай `ai_quality` и дорогостоящие provider scenarios без явного
`include_ai_quality: yes` или пользовательского approval.

### 3. Full runtime run

Выполни выбранные команды из run matrix. Для каждой группы сохрани:

- command;
- start/end time;
- exit code;
- counts: passed/failed/error/skipped/xfail/xpass;
- failed node ids;
- skipped/xfail reasons, если доступны;
- artifacts: Allure, JUnit, traces, screenshots, reports path;
- environment blockers.

Если полный `pytest tests/` падает рано или окружение нестабильно, не заменяй
его только targeted прогоном. Сначала зафиксируй failure mode, затем запускай
группы отдельно, чтобы локализовать слой.

### 4. Rerun and classification

Для failed/error nodes в режиме `full-run-with-rerun` сделай точечный rerun:

```bash
.venv/bin/python -m pytest <nodeid> -v --tb=short
```

Классифицируй каждый node/scenario:

| Status | Когда ставить |
| --- | --- |
| `pass` | Стабильно прошёл в основном запуске |
| `fail-product` | Падает стабильно, evidence указывает на продуктовый дефект |
| `fail-test` | Падает из-за теста, fixture, selector, плохого oracle или test data |
| `error-framework` | Ошибка runner/framework/config/import |
| `skip-expected` | Skip ожидаем из-за documented condition |
| `skip-env` | Нет env/credentials/browser/DB/provider |
| `xfail-known` | Known issue под `xfail(strict=True)` |
| `xpass-risk` | Known issue неожиданно прошёл, нужен review |
| `flaky` | Поведение меняется между main run и rerun без понятного env-блокера |
| `blocked-by-env` | Runtime невозможен из-за sandbox/network/browser/credentials |

Не называй flaky или env failure продуктовым багом без runtime/source/test
evidence.

### 5. Run evidence and gaps update

По умолчанию обновляй только `CodexCLI` QA-control/run evidence:

- `.reports/full-test-scenario-run/{YYYY-MM-DD}/executive-summary.md`;
- `.reports/full-test-scenario-run/{YYYY-MM-DD}/raw-results.md`;
- при необходимости `docs/slider-ai/api-tests/qa/GAP_ANALYSIS.md`;
- при необходимости `docs/slider-ai/api-tests/qa/QA_MASTER_PLAN.md`;
- при необходимости `docs/slider-ai/api-tests/qa/skill-reviews/current-summary.md`.

Если менялись tests/fixtures/runtime scripts/technical docs/mapping/inventory в
`api-tests`, обнови связанные mapping/inventory/docs artifacts или запиши
`SKIP(reason)` в отчёте.

Не создавай новый canonical QA doc, если можно обновить существующий owner.

### 6. Evidence contract

Финальный вывод должен соответствовать
`docs/slider-ai/api-tests/qa/agent-evidence-contract.md`.

Обязательные блоки:

```text
context_intelligence:
source_evidence:
runtime_evidence:
test_evidence:
conversion_statuses:
```

Если evidence недостаточно, используй `PASS WITH GAPS`, `BLOCKED BY ENV` или
`FAIL`, а не безусловный `PASS`.

### 7. Skill Review observation

В конце задачи зафиксируй, был ли process friction, prompt/role/skill drift,
лишний runtime cost, нестабильная классификация или удачное правило для будущих
полных прогонов.

Если `needed: yes`, обнови
`docs/slider-ai/api-tests/qa/skill-reviews/current-summary.md` маленьким patch.

## Финальный отчёт

```text
full_test_scenario_run:
  verdict: PASS|PASS WITH GAPS|FAIL|BLOCKED BY ENV
  target_env:
  base_url:
  run_mode:
  report_path:

inventory:
  pytest_nodes:
  test_files:
  groups:
    api_helper:
    ui_playwright:
    ui_mcp:
    editor_ai_assets:
    security:
    ai_transport:
    ai_quality:

run_matrix:
  - group:
    command:
    status: run|skipped|blocked
    reason:

classification_summary:
  pass:
  fail_product:
  fail_test:
  error_framework:
  skip_expected:
  skip_env:
  xfail_known:
  xpass_risk:
  flaky:
  blocked_by_env:

failed_or_blocked_scenarios:
  - nodeid:
    group:
    status:
    first_run:
    rerun:
    evidence:
    owner: product|test|env|framework|unknown
    next_action:

updated_artifacts:
  codexcli:
  api_tests:
  docs_mapping_inventory_sync:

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
Запусти full-test-scenario-run для Slider AI api-tests.
mode=full-run-with-rerun
target_env=stage
primary_workspace=/home/qa/slider/api-tests
knowledge_workspace=/home/qa/CodexCLI
include_ui=yes
include_mcp=yes
include_ai_transport=no
include_ai_quality=no
Цель: inventory -> collect-only -> группировка API/UI/MCP/Editor/security ->
полный runtime run -> rerun failed/error nodes -> классификация pass/fail/skip/
xfail/flaky/env -> отчёт по каждому сценарию -> обновление run evidence/gaps без
изменения тестов по умолчанию.
```
