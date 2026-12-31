---
name: editor-assets-sdet
description: Editor assets SDET: анализ Flask build artifacts, sourcemap/runtime evidence, unit oracle mapping, docs/tests/report цикл для Slider AI Editor.
---

# Editor Assets SDET

## Назначение

`editor-assets-sdet` - execution guide для prompt-а
`prompts/editor-assets-qa-scan.md`. Skill превращает текущие артефакты Редактора
из Flask `BUILD_OUT_DIR` в SDET-ready результат:

```text
assets/source map/runtime evidence -> test basis -> test cases -> coverage
-> api-tests candidates/changes -> verification -> report
```

Это не developer review продуктового кода. Продуктовые source repos и Flask
output используются только как read-only evidence.

## Когда использовать

- После сборки Редактора в
  `/Volumes/SliderCS/slider/flask-slider-webeditor/frontend/editor-static/assets`.
- Когда изменились `index.css`, `index.js`, `index.js.map`, worker JS/map или
  похожие build artifacts Редактора.
- Когда нет стабильных UI-локаторов и нужно извлечь проверяемое поведение из
  sourcemap, runtime console, test-stand debug menu и unit-test oracle.
- Когда нужно обновить QA-control docs, test cases, coverage, automation
  backlog или `api-tests` проверки по задаче Редактора.

## Inputs

- `mode`: `scan-only`, `docs-sync`, `test-design`, `automation-update`,
  `full-editor-assets-sdet`.
- `task_id`: задача, ветка, commit или краткое имя проверки.
- `editor_url`: olddev URL открытого Редактора.
- `BUILD_OUT_DIR`: путь к Flask assets.
- `changed_files`: список файлов задачи или `AUTO`.

Если `changed_files=AUTO`, определить scope через:

```bash
git -C /Volumes/SliderCS/slider/flask-slider-webeditor status --short frontend/editor-static/assets
```

Не использовать `git add .` и не stage-ить Flask-файлы.

## Tools

### asset-scanner

Цель: понять, какие build artifacts существуют, изменились и совпадают ли с
runtime olddev.

Собрать для каждого relevant file:

- relative path;
- exists/missing;
- byte size;
- sha256;
- mtime;
- source map hints;
- runtime URL;
- olddev status/size/hash, если доступно.

Классификация:

- `MATCH`: local Flask output совпадает с olddev runtime;
- `DEPLOY DRIFT`: local и runtime отличаются;
- `LOCAL ONLY`: есть локально, но не проверен на olddev;
- `MISSING`: expected file отсутствует;
- `OUT OF SCOPE`: файл не относится к текущей задаче.

### sourcemap-reader

Цель: восстановить test basis из `*.map`.

Для `index.js.map` извлечь:

- map metadata: `version`, `file`, `sources`, `sourcesContent`;
- top source groups;
- stores: `DebugStore`, `GlobalStateStore`, `LoadSlidesStore`, `SlideStore`,
  `ItemStore`, `GlobalSettingsStore` и похожие state owners;
- components: Header, Editor, Debug, Side menus, AI, templates;
- services/API modules;
- utility flows: copy/paste, drag/drop, table, image/media, export/preview,
  fonts/storage;
- console messages and source files;
- selectors/test ids and test-stand debug pages.

Для worker map извлечь:

- `onmessage`/`postMessage` contract;
- input/output payload shape;
- error paths;
- supported/unsupported image cases;
- caller modules in Editor.

Каждую находку записывать с confidence:

```text
confirmed-source | confirmed-runtime | inferred-high | inferred-medium | inferred-low
```

### runtime-console-prober

Цель: проверить, что source-map hypotheses проявляются или не ломаются в live
olddev runtime.

Использовать только reviewed snippets из
`references/devtools-js-snippets.md` или одноразовые probes после review.

Собрать:

- page health;
- console errors/warnings;
- window errors/unhandled rejections;
- network/resource failures;
- DOM invariants;
- available `data-testid`;
- test-stand-only debug menu availability and tabs;
- storage/font sync signals;
- safe flow observations.

Output обязательно redacted. Raw storage, cookies, JWT, emails, Authorization
headers и приватные ids не сохранять.

### unit-oracle-mapper

Цель: использовать unit-тесты разработчиков Редактора как oracle, а не как
замену QA runtime checks.

В `/Volumes/SliderCS/slider/slider-web-editor` найти:

- direct tests by filename;
- tests in same folder;
- imports of source modules;
- test config excludes/skips;
- scripts for targeted unit runs.

Output:

```text
source/module | unit test oracle | expected behavior | QA check | confidence
```

### qa-docs-synchronizer

Цель: синхронизировать canonical QA-control слой.

Перед записью проверить ownership:

- `docs/slider-ai/api-tests/qa/QA_Test_Cases_And_Data.md`;
- `docs/slider-ai/api-tests/qa/QA_Functional_Checklist.md`;
- `docs/slider-ai/api-tests/qa/QA_Regression_Checklist.md`;
- `docs/slider-ai/api-tests/qa/QA_INDEX.md`;
- `docs/slider-ai/api-tests/qa/AUTOMATION_BACKLOG.md`;
- `docs/slider-ai/api-tests/qa/GAP_ANALYSIS.md`;
- `docs/slider-ai/api-tests/qa/TRACEABILITY_MATRIX.md`;
- `docs/slider-ai/api-tests/qa/traceability/*`.

Обновлять владельца информации на месте. Новый документ создавать только если
существующие документы не подходят, и указать причину.

Каждая новая/обновленная проверка должна иметь:

- evidence source;
- preconditions;
- steps or API/UI action;
- expected result;
- test data;
- priority/risk;
- automation status;
- current coverage or gap.

### api-tests-runner

Цель: конвертировать проверяемые сценарии в `api-tests`, если режим и evidence
это требуют.

Перед изменением:

- docs gate пройден;
- expected result зафиксирован;
- side effects безопасны или есть cleanup;
- выбран уровень проверки: API, UI, MCP/DevTools, helper script, manual-only.

Минимальная verification:

```bash
git -C /home/qa/slider/api-tests diff --check
.venv/bin/python -m pytest <target> --collect-only -q
.venv/bin/python -m pytest <target> -q
```

Если pytest target неизвестен, сначала использовать collect-only по ближайшему
каталогу или `SKIP(reason)`.

### editor-assets-report-writer

Цель: оставить компактный report для QA решения.

Default path:

```text
.reports/editor-assets-audit/{YYYY-MM-DD}/executive-summary.md
```

Report sections:

1. Scope/mode.
2. Asset inventory and deploy match.
3. Source map intelligence.
4. Runtime findings.
5. Unit-test oracle.
6. Docs/test cases/coverage updates.
7. Test runs.
8. Manual-only gaps.
9. Automation backlog.
10. Risks/questions.
11. APPROVE/REJECT recommendation.

## Mode Behavior

### scan-only

Run:

- `asset-scanner`;
- `sourcemap-reader`;
- `runtime-console-prober`;
- `unit-oracle-mapper` summary;
- `editor-assets-report-writer`.

Do not modify docs/tests unless user explicitly asks.

### docs-sync

Run scan first, then:

- `qa-docs-synchronizer`;
- docs verification;
- report.

Do not modify `api-tests` tests.

### test-design

Run scan and docs ownership, then produce:

- test basis;
- test cases;
- test data;
- manual-only gaps;
- automation backlog.

No test implementation unless user switches to `automation-update`.

### automation-update

Run docs gate, then:

- update/add focused `api-tests` checks;
- targeted collection/runtime;
- report.

### full-editor-assets-sdet

Run all tools in order:

```text
asset-scanner -> sourcemap-reader -> runtime-console-prober
-> unit-oracle-mapper -> qa-docs-synchronizer -> api-tests-runner
-> editor-assets-report-writer
```

## Classification

Каждую проверку классифицировать:

- `automated-now`;
- `manual-now`;
- `console-probe`;
- `unit-oracle`;
- `candidate`;
- `blocked`;
- `noise`.

Release status:

- `PASS`;
- `PASS WITH GAPS`;
- `BLOCKED BY ENV`;
- `PRODUCT DECISION`;
- `FAIL`.

## Safety Rules

- Product repos read-only.
- No `git add .`.
- No Flask staging/commit unless user explicitly asks and selects files.
- No destructive git commands.
- No full Graphify reindex for heavy repos without explicit decision.
- No raw secrets in outputs.
- No unknown external scripts in DevTools.
- No product bug claim from source-map-only evidence without runtime/unit-test
  confirmation.

## Verification Checklist

- [ ] Mode выбран и соответствует задаче.
- [ ] `changed_files` зафиксирован или `AUTO` объяснен.
- [ ] Asset inventory собран.
- [ ] Deploy match/drift классифицирован.
- [ ] Source-map findings имеют evidence/confidence.
- [ ] Runtime findings sanitized.
- [ ] Unit-test oracle mapped or `SKIP(reason)`.
- [ ] Docs ownership checked before docs changes.
- [ ] Test cases/coverage/backlog updated when mode requires.
- [ ] `api-tests` changed only after docs gate.
- [ ] Targeted tests run or `SKIP(reason)`.
- [ ] Report path указан.
