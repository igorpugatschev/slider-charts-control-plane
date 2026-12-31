# Мастер-план QA — api-tests

> Обновлено: 2026-06-19.
> Область: Slider AI `api-tests`, готовность olddev/stage к релизу, SDET-покрытие
> Редактора/AI и управляющая QA-документация.

## Назначение

Этот документ — короткое оглавление решений QA/SDET слоя. Детальные тест-кейсы,
чек-листы и backlog живут в соседних документах; здесь фиксируется, как ими
пользоваться при планировании, релизном gate и расширении автотестов.

## Область покрытия

Входит:

- Контракты Backend/API, security, auth, dashboard, templates, PPTX, export,
  sharing, slides, team, payments, fonts, analytics и support.
- UI smoke/contract проверки Playwright для публичных страниц, дашборда и Редактора.
- SDET-слой Редактора: аудит Flask assets, доказательства по sourcemap/runtime,
  smoke создания контента, CSS/XPath/testid контракты, debug-проверки тестового стенда.
- AI-слой: UI-контракты дашборда/Редактора, реальный транспортный smoke, трассируемость
  decode prompt и отдельная стратегия оценки качества.
- Управляющая QA-документация, релизные доказательства, gaps и backlog автоматизации.

Не входит:

- Правки исходников продукта в репозиториях Slider AI.
- Ручной выбор и commit Flask build-файлов.
- Блокирующий gate семантического качества AI до утверждения rubric, datasets,
  evaluator и thresholds.

## Слои тестирования

| Слой | Назначение | Основные артефакты |
|------|------------|--------------------|
| API contract | Стабильное поведение backend, auth, validation, CRUD, security | `tests/test_*.py`, Pydantic models, `QA_Functional_Checklist.md` |
| Characterization | Фиксация текущего поведения stage и известных дефектов | `tests/test_characterization.py`, `xfail strict` тесты, `GAP_ANALYSIS.md` |
| UI smoke/contract | Доступность пользовательских страниц, отсутствие 5xx и критичных console errors | `tests/ui/*`, `UI_Automation_Guide.md` |
| Editor SDET | Критичное поведение Редактора при слабых локаторах | `test_editor_content_creation.py`, `test_editor_stable_contracts.py`, `editor_assets_audit.py` |
| AI transport | Реальный запрос отправлен, backend/provider ответил, UI остался работоспособным | `test_ai_contracts.py`, `test_editor_dashboard_ai_layer.py` |
| AI quality | Семантическое качество структур, слайдов, текста, изображений и перевода | `AI_Quality_Evaluation_Strategy.md`; будущий `tests/ai_quality/` |
| Release docs | Доказательства, трассируемость, риски, backlog и ручной контроль | `QA_INDEX.md`, `TRACEABILITY_MATRIX.md`, `AUTOMATION_BACKLOG.md` |

## Gates

| Gate | Блокирует | Команда / источник |
|------|----------|-------------------|
| Local pre-commit | Да | secrets check + pytest collect-only hook |
| CI push | Да, только для `main` | `.gitlab-ci.yml`: `lint`, `auto-test-p0` |
| CI MR | Да для P0 gate | `.gitlab-ci.yml`: правила merge request |
| Targeted SDET | Зависит от задачи | Запустить релевантный pytest subset и обновить docs до заявления о покрытии |
| Full regression | Контролируемый ручной/локальный запуск | `full-test-scenario-run.md`: `pytest tests/`, grouped runtime, классификация падений в `GAP_ANALYSIS.md` |
| AI quality | Пока не блокирует | Включать только после утверждения rubric/evaluator thresholds |

## Окружения

| Окружение | Использование |
|-----------|---------------|
| olddev / stage | Основная runtime-цель для API/UI/Editor/AI проверок |
| Локальный `api-tests` | Реализация тестов, документация и helper scripts |
| `CodexCLI` | Каноничные QA-control docs, prompts, skills и release workflow |
| Product repos | Только read-only evidence, если пользователь явно не меняет scope |

## AI-agent QA/SDET operating model

`CodexCLI` используется как control plane ИИ-агентов для `api-tests`.
Agent layer развивается по `ai-agent-qa-sdet-roadmap.md`: от context-aware
assistant к controlled feedback-loop agent. Product source repos остаются
read-only source feed. Release verdict и рискованные действия требуют human
gate. Agent findings считаются полезными только после conversion в
automated/manual-only/blocked/rejected status.

Постоянная память agent layer поддерживается через
`.context-artifacts.json` в `CodexCLI`, а pilot-запуски фиксируются в
`qa/agent-pilots/`. Перед изменением prompts/roles/skills/QA-control docs
запускается `./scripts/check-agent-layer.sh`.

## Текущие метрики

<!-- test-inventory:table:start -->
| Метрика | Значение |
|---------|----------|
| Pytest collected nodes | 1443 |
| Test files | 91 |
| Test functions before parametrization | 683 |
| API/helper test functions | 595 |
| Playwright UI test functions | 82 |
| UI MCP test functions | 6 |
| Playwright UI collected nodes | 105 |
| UI MCP collected nodes | 6 |
| API/helper collected nodes | 1332 |
| Editor/AI/assets SDET subset | 43 collected nodes |
| Inventory source | `scripts/test_inventory.py` (2026-06-22) |
<!-- test-inventory:table:end -->

## Политика рисков

- Успешный pytest доказывает только проверяемое утверждение, а не полное бизнес-качество.
- `skip` означает недоступность окружения, данных или функции; это не покрытие.
- `xfail strict` означает, что известное поведение продукта отслеживается и не должно
  незаметно превратиться в ложный pass.
- Доказательства из sourcemap должны подтверждаться runtime/unit/API evidence до
  заявления о product bug.
- Успешный AI transport не равен успешной оценке качества AI.

## Владение документацией

| Вопрос | Источник истины |
|--------|-----------------|
| Что существует и кто владеет? | `QA_INDEX.md` |
| Что нужно тестировать? | `QA_Functional_Checklist.md`, `QA_Test_Cases_And_Data.md` |
| Что блокирует релиз? | `QA_Regression_Checklist.md`, `GAP_ANALYSIS.md` |
| Что связывает требования с тестами? | `TRACEABILITY_MATRIX.md` |
| Что автоматизировать дальше? | `AUTOMATION_BACKLOG.md` |
| Как писать и запускать тесты? | `api-tests/docs/dev_guide/*`, `api-tests/README.md` |

## Следующие SDET-приоритеты

1. Добавить strict read-back oracle для объектов, созданных в Редакторе.
2. Расширить AI transport smoke для сценариев image, slide и translation.
3. Реализовать AI quality capture envelope и первый rubric dataset.
4. Обновлять architecture diagrams при существенном изменении `pytest --collect-only`
   или статуса покрытия.
5. Заменять CSS/class эвристики на стабильные `data-testid` там, где frontend
   может это поддержать.
