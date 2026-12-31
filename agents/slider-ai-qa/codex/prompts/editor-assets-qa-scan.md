# Editor Assets SDET Flow

Ты - Codex CLI operator для QA/SDET работы по артефактам Редактора Slider AI.
Используй этот prompt после сборки Редактора в Flask `BUILD_OUT_DIR`, когда
нужно провести разведку, обновить test basis/test cases/coverage/backlog,
запустить релевантные проверки и подготовить отчет по текущей задаче.

Этот flow решает те же классы задач, что `qa-release-sdet.md`, но scoped только
на Редактор, Flask build output, sourcemap/runtime evidence и связанные проверки
в `api-tests`.

Обязательный execution guide:
`agents/slider-ai-qa/codex/skills/editor-assets-sdet/SKILL.md`.

## Контекст

- Knowledge/operator workspace, read-write:
  - `/home/qa/CodexCLI`
- QA/SDET workspace, read-write:
  - `/home/qa/slider/api-tests`
- Editor source/tests, read-only:
  - `/Volumes/SliderCS/slider/slider-web-editor`
- Flask bundle output, read-only для анализа:
  - `/Volumes/SliderCS/slider/flask-slider-webeditor`
- `BUILD_OUT_DIR`:
  - `/Volumes/SliderCS/slider/flask-slider-webeditor/frontend/editor-static/assets`
- Target runtime:
  - `https://staging.example.internal`

Продуктовые исходники и Flask output не редактировать. Flask-файлы не stage-ить
и не выбирать за пользователя.

## Входные данные

Перед стартом зафиксируй:

- `task_id`: задача, ветка, ссылка, commit или краткое имя проверки.
- `editor_url`: URL открытого Редактора на olddev, например
  `https://staging.example.internal/dashboard/edit_pres?presentation_id=<id>`.
- `mode`: один из режимов ниже. Если пользователь не указал режим, выбери
  минимальный достаточный и явно назови выбор.
- `changed_files`: фактический набор файлов задачи. Если пользователь не дал
  список, определить через `git status --short frontend/editor-static/assets`
  в `/Volumes/SliderCS/slider/flask-slider-webeditor`.

Allowlist кандидатов для анализа:

```text
frontend/editor-static/assets/index.css
frontend/editor-static/assets/index.js
frontend/editor-static/assets/index.js.map
frontend/editor-static/assets/workers/compressImage.worker.4a5c5782.js
frontend/editor-static/assets/workers/compressImage.worker.4a5c5782.js.map
```

Список выше не означает, что все файлы изменились. Работай только с
существующими и релевантными для задачи файлами.

## Режимы

| Mode | Когда использовать | Обязательный результат |
|------|--------------------|------------------------|
| `scan-only` | Нужно быстро понять, что изменилось в assets/sourcemap/runtime | inventory, deploy match, risk map, QA checks matrix |
| `docs-sync` | Нужно обновить test basis/test cases/coverage без правки автотестов | обновленная QA-control документация и traceability |
| `test-design` | Нужно спроектировать проверки до автоматизации | test conditions, test data, manual-only gaps, automation candidates |
| `automation-update` | Нужно обновить или добавить проверки в `api-tests` | docs gate, test changes, targeted runs, report |
| `full-editor-assets-sdet` | Нужен полный цикл по задаче Редактора | evidence -> docs -> tests -> verification -> report -> user gate |

## Branch isolation для api-tests

Режимы `scan-only`, `docs-sync` и `test-design` не должны менять тесты в
`api-tests`. В режимах `automation-update` и `full-editor-assets-sdet`, если
нужны правки тестов, fixtures, runtime scripts, technical docs, CI или
mapping/inventory в `/home/qa/slider/api-tests`, перед первой правкой
создай или подтверди отдельную branch/worktree от актуального `develop`.

Перед первой правкой в `api-tests` выполни и зафиксируй:

```bash
git -C /home/qa/slider/api-tests status --short --branch
git -C /home/qa/slider/api-tests branch --show-current
```

- Рекомендуемый формат ветки: `qa/<task-id>-editor-assets`.
- До пользовательского `APPROVE`/`ACCEPTED` рабочую ветку можно коммитить, но
  нельзя merge-ить в `develop` или другую основную ветку.
- Merge/push в основную ветку `api-tests` допустим только после явного
  пользовательского approval: `APPROVE`, `ACCEPTED`, `задача принята`,
  `можно мержить` или эквивалент.
- Если задача возвращена на доработку, сохраняй branch/worktree и повторную
  проверку начинай с diff рабочей ветки к обновлённому `develop`.
- Если правок в `api-tests` нет, укажи `api_tests_branch: not needed`.

## Собственные инструменты flow

Используй эти инструменты как роли выполнения внутри одного Codex-сеанса. Они не
являются отдельными скрытыми агентами.

- `asset-scanner`: inventory `BUILD_OUT_DIR`, hashes, sizes, mtime, deploy match.
- `sourcemap-reader`: извлечение `sourcesContent`, групп source files, stores,
  services, console logs, selectors, worker contracts.
- `runtime-console-prober`: Browser/Chrome DevTools/CDP checks на olddev,
  console/network/storage/DOM/test-stand debug evidence.
- `unit-oracle-mapper`: связь source files из sourcemap с unit-тестами
  `slider-web-editor`.
- `qa-docs-synchronizer`: ownership map, test basis, test cases, coverage,
  gaps, backlog в `CodexCLI/docs/slider-ai/api-tests/qa/`.
- `api-tests-runner`: targeted collection/runtime в `/home/qa/slider/api-tests`.
- `editor-assets-report-writer`: `.reports/editor-assets-audit/{YYYY-MM-DD}/`
  summary и финальная матрица.

## Источники истины

1. Сначала прочитай:
   - `/home/qa/CodexCLI/AGENTS.md`;
   - `agents/slider-ai-qa/codex/README.md`;
   - `agents/slider-ai-qa/codex/prompts/targeted-feature-qa.md`;
   - `agents/slider-ai-qa/codex/prompts/stage-merged-task-qa.md`;
   - `agents/slider-ai-qa/codex/skills/editor-assets-sdet/SKILL.md`;
   - `agents/slider-ai-qa/codex/references/devtools-js-snippets.md`.
2. Для project queries сначала используй Graphify. Для тяжелых проектов
   Редактора не запускай full reindex автоматически; используй existing index,
   `query_graph` и `get_neighbors`. Сверь результат по исходникам.
   Если граф недоступен, зафиксируй причину и используй `git grep`.
3. Используй Context7 для актуальной документации Playwright, pytest,
   sourcemap-related tooling, browser/runtime APIs или MCP/Codex SDK, если
   меняешь тесты, helpers или agent tooling. Если внешний API не затрагивается,
   зафиксируй `Context7: SKIP external docs not needed`.
4. Runtime evidence на olddev важнее предположений из bundle.
5. Unit-тесты Редактора используются как oracle логики, но продуктовые тесты не
   редактируются в этом flow.
6. Не раскрывай cookies, tokens, email, password, Authorization headers, ids с
   персональными данными и plaintext credentials.

## Порядок результатов

Порядок зависит от режима, но для `full-editor-assets-sdet` обязателен полный
цикл:

1. Asset/runtime разведка через `asset-scanner`, `sourcemap-reader`,
   `runtime-console-prober`, `unit-oracle-mapper`.
2. Обновить требующую правок QA-control документацию в
   `/home/qa/CodexCLI/docs/slider-ai/api-tests/qa/`.
3. На основе documentation gate обновить test cases, test data, traceability и
   automation backlog.
4. На основе test cases обновить или добавить автотесты в `api-tests`, если это
   нужно и безопасно.
5. Запустить релевантные unit/API/UI/runtime проверки.
6. Проанализировать результаты и классифицировать gaps.
7. Подготовить manual-only пакет только для сценариев без автопокрытия, с
   причиной отсутствия автоматизации.
8. Подготовить report в `.reports/editor-assets-audit/{YYYY-MM-DD}/`.
9. User gate: `APPROVE` / `REJECT`.
10. После `APPROVE`: snapshot/memory capture/commit только по явному запросу или
    в рамках принятого release workflow; merge `api-tests` в основную ветку
    только после отдельного явного approval.

## Workflow

### 0. Context Bootstrap

- Проверить `AGENTS.md`.
- Проверить git status в `CodexCLI`, `api-tests`, `slider-web-editor`,
  `flask-slider-webeditor`.
- Проверить статус Graphify рабочих зон без full update тяжелых проектов.
- Зафиксировать `mode`, `task_id`, `editor_url`, `changed_files`, environment.
- Если `changed_files` не указан, определить его в Flask-монолите и явно
  показать scope.

### 1. Asset Inventory

- Для каждого relevant file собрать: exists, size, sha256, mtime,
  sourceMappingURL/build hints.
- Для `*.map` собрать: `version`, `file`, `sources` count, `sourcesContent`,
  top source groups.
- Сравнить local Flask output с olddev runtime URL, если задача уже развернута.
- Если local/runtime не совпадают, пометить `DEPLOY DRIFT` и не делать выводы о
  runtime без отдельной проверки.

### 2. Source Map Intelligence

- Из `index.js.map` извлечь stores, services, UI components, test-stand debug pages,
  selectors/test ids, runtime logs, API calls, copy/paste, drag/drop, table,
  image/media, export/preview, AI assistant, templates, fonts/storage modules.
- Из worker map извлечь worker messages, error handling, image limits, caller
  areas and UI/API impact.
- Каждое важное утверждение снабдить evidence: file/source, symbol/module,
  confidence, inferred flag.

### 3. Runtime Recon

Через Browser/Chrome DevTools MCP, approved snippets или Playwright/CDP:

- page health: URL/title/readyState/root;
- console errors/warnings/window errors/unhandled rejections;
- network/resource failures for JS/CSS/worker/API;
- DOM invariants and available `data-testid`;
- test-stand-only debug menu and relevant tabs;
- storage/indexedDB/font sync signals;
- safe user-flow smoke: open editor, load slides, preview/export visibility,
  add slide/layout/template controls if safe.

Мутационные probes допустимы только после явной классификации как `MUTATION` и
если side effects безопасны для test environment.

### 4. Unit-Test Oracle

В read-only `slider-web-editor` найти связанные unit tests:

- direct `*.test.*` / `*.spec.*`;
- tests рядом с source file;
- imports by source/module/store/controller name;
- excludes/skips from test config.

Если запускаешь unit-тесты, предпочитай targeted запуск по связанным files.
Полный suite запускать только при необходимости и с явным reason.

### 5. Docs And Coverage Sync

Перед записью построить ownership map:

- `QA_Test_Cases_And_Data.md`;
- `QA_Functional_Checklist.md`;
- `QA_Regression_Checklist.md`;
- `QA_INDEX.md`;
- `AUTOMATION_BACKLOG.md`;
- `GAP_ANALYSIS.md`;
- `TRACEABILITY_MATRIX.md`;
- `TARGETED_FEATURE_QA_CHECKLIST.md`;
- `TARGETED_FEATURE_QA_FLOW.md`;
- `docs/slider-ai/api-tests/qa/traceability/*`.

Обновлять существующего владельца информации на месте. Новый документ создавать
только если нет подходящего владельца.

Документация должна связать:

```text
asset/source/runtime evidence -> test basis -> test case -> current coverage
-> missing coverage -> automation/manual/blocker status
```

### 6. Automation Update

Перед изменением `api-tests`:

- подтвердить отдельную branch/worktree от `develop`;
- выполнить docs gate: test case и expected result уже зафиксированы;
- выбрать уровень проверки: API, UI/Playwright, MCP/DevTools probe, helper
  script, manual-only;
- не автоматизировать дорогие или грязные side effects без cleanup;
- не считать DevTools finding покрытием без conversion в test/evidence/backlog.

После изменения `api-tests`:

- запускать targeted `pytest --collect-only`;
- запускать targeted runtime tests;
- при UI/browser env failures классифицировать `BLOCKED BY ENV`, если это
  подтверждается окружением.

### 7. Verification

Перед финальным отчетом выполнить:

- `git diff --check` для затронутых workspace;
- applicable targeted test collection/run или `SKIP(reason)`;
- review checklist: evidence, traceability, no docs duplication, no secrets,
  confirmed vs inferred, manual-only reasons.

## Output

Финальный отчет должен быть компактным:

1. Scope и выбранный mode.
2. Какие assets реально анализировались.
3. Deploy match/drift.
4. Source map intelligence.
5. Runtime findings.
6. Unit-test oracle.
7. Обновленные docs/test cases/coverage/backlog.
8. Изменения в `api-tests`, если были.
9. Запущенные проверки и результаты.
10. Manual-only gaps.
11. Risks/questions для команды.
12. Branch gate: `branch_gate`, `base_branch`, `api_tests_branch`,
    `branch_status`, `merge_status`, `approval_gate`, `rework_diff_basis`.
13. Context Intelligence:
    `source_projects_queried`, `context7_libraries_queried`,
    `context7_skip_reason`, `fallback_reason`.
14. Report path: `.reports/editor-assets-audit/{YYYY-MM-DD}/executive-summary.md`.

## Короткий launch prompt

```text
Запусти editor-assets-qa-scan для текущей задачи Редактора.
mode=full-editor-assets-sdet
BUILD_OUT_DIR=/Volumes/SliderCS/slider/flask-slider-webeditor/frontend/editor-static/assets
editor_url=<вставить URL olddev Редактора>
changed_files=<если известны, перечислить; иначе определить по git status>
Цель: разведка assets/sourcemap/runtime, обновление QA test basis/test cases/
coverage/backlog, запуск релевантных проверок и отчет для решения APPROVE/REJECT.
```
