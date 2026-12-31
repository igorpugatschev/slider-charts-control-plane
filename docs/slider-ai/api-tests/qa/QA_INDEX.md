# QA-индекс и карта владельцев документации

> Обновлено: 2026-06-11
> Область: `/qa-release-sdet stage`, olddev `https://staging.example.internal`.

## Снимок доказательств

| Источник | Статус | Доказательство |
|----------|--------|----------------|
| Socraticode | Пройдено | Все 6 проиндексированных проектов в статусе green на 2026-05-25: `api-tests`, backend, editor, dashboard, landing, web_search |
| Runtime stage | Пройдено | Chrome CDP `127.0.0.1:9222` запущен; landing `GET /` вернул 200 и отрендерил H1 по снимку DevTools |
| API smoke | Пройдено | `tests/test_stage_actualization_flow.py`: 5 тестов пройдено |
| Каталог UI MCP | Пройдено | `tests/ui_mcp`: 6 пройдено |
| Карта покрытия | Обновлено | `scripts/build_impact_mapping.py`: 72 тестовых файла / 160 endpoint’ов |
| Заголовки безопасности | Риск | `scripts/security_headers_check.py https://staging.example.internal`: оценка B, обязательные заголовки отсутствуют |
| Figma-derived Editor pytest source | Обновлено | CodexCLI summary-owner создан; `api-tests/docs/ui/Figma_Editor_Test_Cases.md` оставлен как technical source; `test_ai_contracts.py` = 14 passed, `test_editor_stable_contracts.py` = 11 passed / 1 skipped, UI collect = 89 tests |
| Historical SDET baseline assets/content Редактора | Пройдено с gap | 2026-06-11: Flask `frontend/editor-static/assets` совпадает с olddev по SHA-256; `index.js.map` содержит `sourcesContent`; runtime Editor открыт на `presentation_id=3739`, fatal console errors не найдены; historical UI subset Редактора в `api-tests` дал 26 passed / 2 skipped вне sandbox; product unit-oracle 68/68 passed |

## Владение документацией

| Зона | Документ-владелец | Статус | Примечание |
|------|-------------------|--------|------------|
| Навигация по QA-документации | `docs/README.md`, `docs/slider-ai/api-tests/qa/QA_INDEX.md` | Обновлено | Этот файл является текущей картой владельцев QA-документации. |
| QA/SDET мастер-план | `docs/slider-ai/api-tests/qa/QA_MASTER_PLAN.md` | Новый | Короткое оглавление решений: область, слои, gates, окружения, CI, риски, политика качества. |
| Функциональное покрытие | `docs/slider-ai/api-tests/qa/QA_Functional_Checklist.md` | Обновлено | Источник для функционального чек-листа и статуса auto/manual. |
| Регрессионный gate | `docs/slider-ai/api-tests/qa/QA_Regression_Checklist.md` | Обновлено | Порядок release gate: `/qa-release-sdet`: документация -> TC -> автотесты -> регресс. |
| Тест-кейсы и тестовые данные | `docs/slider-ai/api-tests/qa/QA_Test_Cases_And_Data.md` | Обновлено | Добавлены сценарии stage 2026-05-25. |
| Трассируемость | `docs/slider-ai/api-tests/qa/TRACEABILITY_MATRIX.md` + существующий XLSX | Новый | Markdown-компаньон для связки доказательство -> тестовое условие -> покрытие. |
| Безопасность | `docs/slider-ai/api-tests/qa/SECURITY_TEST_CHECKLIST.md` | Новый | Чек-лист по мотивам OWASP WSTG и текущий gap по заголовкам. |
| Нефункциональные проверки | `docs/slider-ai/api-tests/qa/NON_FUNCTIONAL_TESTS.md` | Новый | Производительность, доступность, надёжность, наблюдаемость, устойчивость. |
| Бэклог автоматизации | `docs/slider-ai/api-tests/qa/AUTOMATION_BACKLOG.md` | Новый | Приоритизированная SDET-работа по текущим доказательствам. |
| Пробелы и вопросы | `docs/slider-ai/api-tests/qa/GAP_ANALYSIS.md` | Новый | Пробелы ручного контроля и вопросы к команде. |
| Ручной контроль упавшего регресса | `docs/slider-ai/api-tests/qa/MANUAL_CONTROL_CHECKS_2026-05-25.md` | Новый | Шаги ручного воспроизведения для 9 упавших регрессионных тестов. |
| Runtime UI automation | `docs/ui/UI_Automation_Plan.md` | Обновлено | Зафиксированы CDP 9222 и runtime-доказательство landing. |
| Figma-derived Editor coverage | `docs/slider-ai/api-tests/qa/FIGMA_EDITOR_SUMMARY.md` | Новый | CodexCLI владеет summary/backlog/plans; `api-tests/docs/ui/Figma_Editor_Test_Cases.md` хранит текущее pytest-состояние, а AI-проверки Slider AI остаются автотестами. |
| Покрытие архитектуры/PUML | `docs/analysis/diagrams_coverage_analysis.md` | Обновлено | Исправлено покрытие payment и pptx endpoint’ов. |
| Метод reverse engineering | `docs/reverse_engineering/*` | Обновлено | Добавлен слой доказательств stage 2026-05-25. |

## Что изменено в этом аудите

- Добавлены QA-индекс, матрица трассируемости, чек-лист безопасности, нефункциональные проверки, бэклог автоматизации и анализ пробелов, потому что в старой документации не было единого владельца для этих сквозных SDET-представлений.
- Обновлена генерация `impact_mapping.json`: тесты `test_payments_*` теперь относятся к P0/payment, а endpoint’ы `/pptx_to_web/api/*` индексируются.
- Подтверждён runtime-доступ через Chrome CDP и зафиксирован smoke landing.
- Зафиксирован пробел по заголовкам безопасности на olddev.
- Создан пакет ручного контроля для 9 упавших тестов полного регресса.
- Добавлен baseline `editor-assets-qa-scan` для текущего stable `stage`:
  deploy match по `index.css`, `index.js`, `index.js.map`,
  `compressImage.worker.4a5c5782.js`, worker sourcemap; доказательства
  sourcemap/runtime связаны с Editor UI smoke, copy/paste/table, debug menu тестового стенда и unit-oracle
  Редактора.
- Добавлен UI subset создания контента без AI:
  `tests/ui/test_editor_content_creation.py` создаёт disposable-презентации,
  проверяет доступность меню `text/media/shape/table/chart/3d`, создание
  текста/таблицы/диаграммы/фигуры и локальную загрузку изображения без fatal
  console/5xx.
- Добавлен subset стабильных CSS/XPath контрактов:
  `tests/ui/test_editor_stable_contracts.py` проверяет `#editorLayer/#board`,
  `[data-modal-type]`, `[data-testid]`, XPath `menu_item`, grids
  таблиц/фигур, `chart-button`, 3D tabs и toolbar.
- AI в Редакторе и на дашборде вынесен в отдельный слой:
  `tests/ui/test_ai_contracts.py` фиксирует UI-контракты, а
  `tests/ui/test_editor_dashboard_ai_layer.py` выполняет реальные transport
  smoke для Dashboard/Editor без оценки качества результата. Семантическое
  качество AI не входит в основной Editor UI gate и остаётся отдельным
  `RUN_AI_QUALITY_TESTS=1` слоем.

## Требует подтверждения

| Тема | Вопрос |
|------|--------|
| Заголовки безопасности | Должен ли olddev требовать CSP/HSTS/XFO/XCTO/Referrer-Policy/Permissions-Policy до release gate, или это требование только для prod? |
| OAuth callbacks | Есть ли стабильные тестовые OAuth-провайдеры, или QA должен строить только моки? |
| Payment callbacks | Доступна ли Tinkoff sandbox для автоматизации IPN/callback проверок? |
| Авторизованные сценарии редактора | Какие стабильные presentation/template ID можно изменять UI-тестами на olddev? |
| Editor strict UI локаторы | Нужно ли добавить stable `data-testid` для editor root, slide pane, canvas/board, properties panel, upload/dropzone и worker image-compression path, чтобы закрыть strict UI gates без CSS/class эвристик? |
